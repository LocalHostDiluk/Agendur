import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { apiError } from "@/lib/utils/api-error";
import { getLoyaltyDiscountPercent, getLoyaltyReward, getNextLoyaltyMilestone, LOYALTY_CYCLE_MAX } from "@/lib/utils/loyalty-rules";
import type { FidelidadResumen, FidelidadTarjeta } from "@/lib/types";

const CARD_SELECT =
  "id, negocio_id, cliente_id, token, visitas_ciclo, total_visitas_acumuladas, ultima_visita_at, created_at, updated_at";

type ClienteJoin = { nombre: string; apellido: string | null };
type TarjetaRow = FidelidadTarjeta & { cliente: ClienteJoin | ClienteJoin[] | null };

function newToken(): string {
  return randomBytes(24).toString("base64url");
}

function toResumen(row: TarjetaRow): FidelidadResumen {
  const cliente = Array.isArray(row.cliente) ? row.cliente[0] : row.cliente;
  const visitas = Number(row.visitas_ciclo ?? 0);
  const reward = getLoyaltyReward(visitas);
  const { cliente: _cliente, ...tarjeta } = row;
  void _cliente;
  return {
    tarjeta,
    cliente_nombre: cliente?.nombre ?? "",
    cliente_apellido: cliente?.apellido ?? null,
    descuento_porcentaje: reward.discountPercent,
    recompensa_label: reward.label,
    siguiente_meta: getNextLoyaltyMilestone(visitas),
  };
}

export async function listarFidelidadNegocio(access: NegocioAccess): Promise<{ tarjetas: FidelidadResumen[]; clientes: Array<{ id: string; nombre: string; apellido: string | null }> }> {
  const admin = createAdminClient();
  const [{ data, error }, clientesRes] = await Promise.all([
    admin
      .from("fidelidad_tarjetas")
      .select(`${CARD_SELECT}, cliente:clientes!inner(nombre, apellido)`)
      .eq("negocio_id", access.negocioId)
      .order("updated_at", { ascending: false }),
    admin
      .from("clientes")
      .select("id, nombre, apellido")
      .eq("negocio_id", access.negocioId)
      .order("nombre", { ascending: true })
      .limit(200),
  ]);
  if (error) throw error;
  if (clientesRes.error) throw clientesRes.error;
  return {
    tarjetas: ((data ?? []) as unknown as TarjetaRow[]).map(toResumen),
    clientes: (clientesRes.data ?? []) as Array<{ id: string; nombre: string; apellido: string | null }>,
  };
}

export async function asegurarTarjetaFidelidad(access: NegocioAccess, clienteId: string) {
  const admin = createAdminClient();
  const { data: cliente, error: cErr } = await admin
    .from("clientes").select("id").eq("id", clienteId).eq("negocio_id", access.negocioId).maybeSingle();
  if (cErr) throw cErr;
  if (!cliente) return apiError("Cliente no encontrado en este negocio.", undefined, { status: 404, code: "CLIENT_NOT_FOUND" });

  const { data: existing, error: findErr } = await admin
    .from("fidelidad_tarjetas").select(CARD_SELECT)
    .eq("negocio_id", access.negocioId).eq("cliente_id", clienteId).maybeSingle();
  if (findErr) throw findErr;
  if (existing) return { tarjeta: existing as FidelidadTarjeta, created: false };

  const { data: created, error } = await admin
    .from("fidelidad_tarjetas")
    .insert({ negocio_id: access.negocioId, cliente_id: clienteId, token: newToken(), visitas_ciclo: 0, total_visitas_acumuladas: 0 })
    .select(CARD_SELECT).single();
  if (error || !created) throw error ?? new Error("No se pudo crear la tarjeta.");
  return { tarjeta: created as FidelidadTarjeta, created: true };
}

export async function validarVisitaFidelidad(
  access: NegocioAccess,
  input: { token?: string; citaId?: string },
) {
  const token = input.token?.trim();
  const citaId = input.citaId?.trim() || null;
  if (!token) return apiError("Token de tarjeta requerido.", undefined, { status: 400, code: "MISSING_TOKEN" });

  const admin = createAdminClient();
  const { data: tarjeta, error } = await admin
    .from("fidelidad_tarjetas").select(CARD_SELECT)
    .eq("negocio_id", access.negocioId).eq("token", token).maybeSingle();
  if (error) throw error;
  if (!tarjeta) return apiError("Tarjeta de fidelidad no encontrada.", undefined, { status: 404, code: "CARD_NOT_FOUND" });

  if (citaId) {
    const { data: move } = await admin.from("fidelidad_movimientos").select("id")
      .eq("tarjeta_id", (tarjeta as FidelidadTarjeta).id).eq("cita_id", citaId).maybeSingle();
    if (move) return { tarjeta: tarjeta as FidelidadTarjeta, alreadyCounted: true };
  }

  const current = Number((tarjeta as FidelidadTarjeta).visitas_ciclo ?? 0);
  const wasFreeReward = current >= LOYALTY_CYCLE_MAX;
  const next = wasFreeReward ? 1 : Math.min(LOYALTY_CYCLE_MAX, current + 1);
  const tipo = wasFreeReward ? "reinicio" : "visita";
  const discount = getLoyaltyDiscountPercent(next);

  const { data: updated, error: upErr } = await admin
    .from("fidelidad_tarjetas")
    .update({
      visitas_ciclo: next,
      total_visitas_acumuladas: Number((tarjeta as FidelidadTarjeta).total_visitas_acumuladas ?? 0) + 1,
      ultima_visita_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", (tarjeta as FidelidadTarjeta).id).eq("negocio_id", access.negocioId)
    .select(CARD_SELECT).single();
  if (upErr || !updated) throw upErr ?? new Error("No se pudo actualizar la tarjeta.");

  const { error: movErr } = await admin.from("fidelidad_movimientos").insert({
    negocio_id: access.negocioId,
    tarjeta_id: (tarjeta as FidelidadTarjeta).id,
    cita_id: citaId,
    tipo,
    visitas_resultantes: next,
    descuento_porcentaje: discount,
    creado_por: access.user.id,
  });
  if (movErr && movErr.code !== "23505") throw movErr;

  return { tarjeta: updated as FidelidadTarjeta, alreadyCounted: false };
}

export async function consultarFidelidadPublica(slug: string, token: string) {
  const admin = createAdminClient();
  const { data: negocio, error: nErr } = await admin
    .from("negocios").select("id, nombre_comercial, slug")
    .eq("slug", slug).is("desactivado_at", null).maybeSingle();
  if (nErr) throw nErr;
  if (!negocio) return apiError("Negocio no encontrado.", undefined, { status: 404, code: "NOT_FOUND" });

  const { data, error } = await admin
    .from("fidelidad_tarjetas")
    .select("id, visitas_ciclo, total_visitas_acumuladas, ultima_visita_at, cliente:clientes(nombre, apellido)")
    .eq("negocio_id", negocio.id).eq("token", token).maybeSingle();
  if (error) throw error;
  if (!data) return apiError("Tarjeta no encontrada.", undefined, { status: 404, code: "CARD_NOT_FOUND" });

  const row = data as unknown as {
    visitas_ciclo: number; total_visitas_acumuladas: number; ultima_visita_at: string | null;
    cliente: ClienteJoin | ClienteJoin[] | null;
  };
  const cliente = Array.isArray(row.cliente) ? row.cliente[0] : row.cliente;
  const visitas = Number(row.visitas_ciclo ?? 0);
  const reward = getLoyaltyReward(visitas);
  return {
    fidelidad: {
      negocio: { nombre: negocio.nombre_comercial as string, slug: negocio.slug as string },
      cliente_nombre: cliente?.nombre ?? "",
      cliente_apellido: cliente?.apellido ?? null,
      visitas_ciclo: visitas,
      total_visitas_acumuladas: Number(row.total_visitas_acumuladas ?? 0),
      ultima_visita_at: row.ultima_visita_at,
      descuento_porcentaje: reward.discountPercent,
      recompensa_label: reward.label,
      siguiente_meta: getNextLoyaltyMilestone(visitas),
      meta_maxima: LOYALTY_CYCLE_MAX,
    },
  };
}
