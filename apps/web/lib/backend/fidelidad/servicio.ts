import { randomBytes } from "crypto";
import type { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { apiError } from "@/lib/utils/api-error";
import {
  getLoyaltyDiscountPercent,
  getLoyaltyReward,
  getNextLoyaltyMilestone,
  LOYALTY_CYCLE_MAX,
} from "@/lib/utils/loyalty-rules";
import type { FidelidadResumen, FidelidadTarjeta } from "@/lib/types";

const CARD_SELECT_BASE =
  "id, negocio_id, cliente_id, token, visitas_ciclo, total_visitas_acumuladas, ultima_visita_at, created_at, updated_at";
const CARD_SELECT = `${CARD_SELECT_BASE}, codigo`;

type ClienteMini = { id: string; nombre: string; apellido: string | null };

const FIDELITY_MIGRATION_MESSAGE =
  "Fidelidad no disponible: falta aplicar la migración de base de datos (fidelidad_tarjetas/fidelidad_movimientos) en el proyecto Supabase usado por este entorno.";

function newToken(): string {
  return randomBytes(24).toString("base64url");
}

function newCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let out = "AG-";
  for (let i = 0; i < 8; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function isMissingFidelitySchema(error: unknown): boolean {
  const e = error as { code?: string; message?: string; details?: string; hint?: string } | null;
  const code = e?.code ?? "";
  const text = `${e?.message ?? ""} ${e?.details ?? ""} ${e?.hint ?? ""}`;
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    (/fidelidad_(tarjetas|movimientos)/i.test(text) &&
      /does not exist|schema cache|relation|could not find/i.test(text))
  );
}

function fidelitySchemaError() {
  return apiError(FIDELITY_MIGRATION_MESSAGE, FIDELITY_MIGRATION_MESSAGE, {
    status: 503,
    code: "FIDELITY_NOT_MIGRATED",
    capture: false,
  });
}

function toResumen(tarjeta: FidelidadTarjeta, cliente: ClienteMini | undefined): FidelidadResumen {
  const visitas = Number(tarjeta.visitas_ciclo ?? 0);
  const reward = getLoyaltyReward(visitas);
  return {
    tarjeta,
    cliente_nombre: cliente?.nombre ?? "",
    cliente_apellido: cliente?.apellido ?? null,
    descuento_porcentaje: reward.discountPercent,
    recompensa_label: reward.label,
    siguiente_meta: getNextLoyaltyMilestone(visitas),
  };
}

async function selectCardMaybe(admin: ReturnType<typeof createAdminClient>, negocioId: string, field: "token" | "id" | "cliente_id" | "codigo", value: string) {
  const res = await admin.from("fidelidad_tarjetas").select(CARD_SELECT).eq("negocio_id", negocioId).eq(field, value).maybeSingle();
  if (res.error && /codigo|column/i.test(`${res.error.message ?? ""} ${res.error.details ?? ""}`)) {
    const fallback = await admin.from("fidelidad_tarjetas").select(CARD_SELECT_BASE).eq("negocio_id", negocioId).eq(field, value).maybeSingle();
    if (fallback.error) throw fallback.error;
    return (fallback.data as unknown as FidelidadTarjeta | null) ?? null;
  }
  if (res.error) throw res.error;
  return (res.data as unknown as FidelidadTarjeta | null) ?? null;
}

async function findCardByTokenOrCode(admin: ReturnType<typeof createAdminClient>, negocioId: string, tokenOrCode: string) {
  const value = tokenOrCode.trim();
  const byToken = await selectCardMaybe(admin, negocioId, "token", value);
  if (byToken) return byToken;

  // codigo column may not exist yet in older migration; try safely
  try {
    return await selectCardMaybe(admin, negocioId, "codigo", value.toUpperCase());
  } catch (error) {
    const e = error as { message?: string; code?: string; details?: string };
    const msg = `${e.message ?? ""} ${e.code ?? ""} ${e.details ?? ""}`;
    if (/codigo|column/i.test(msg)) return null;
    throw error;
  }
}

export async function listarFidelidadNegocio(
  access: NegocioAccess,
): Promise<{ tarjetas: FidelidadResumen[]; clientes: ClienteMini[] } | NextResponse> {
  const admin = createAdminClient();
  try {
    let tarjetasRes = await admin
      .from("fidelidad_tarjetas")
      .select(CARD_SELECT)
      .eq("negocio_id", access.negocioId)
      .order("updated_at", { ascending: false });
    if (tarjetasRes.error && /codigo|column/i.test(`${tarjetasRes.error.message ?? ""} ${tarjetasRes.error.details ?? ""}`)) {
      const fallback = await admin
        .from("fidelidad_tarjetas")
        .select(CARD_SELECT_BASE)
        .eq("negocio_id", access.negocioId)
        .order("updated_at", { ascending: false });
      tarjetasRes = fallback as unknown as typeof tarjetasRes;
    }
    const clientesRes = await admin
      .from("clientes")
      .select("id, nombre, apellido")
      .eq("negocio_id", access.negocioId)
      .order("nombre", { ascending: true })
      .limit(200);
    if (tarjetasRes.error) throw tarjetasRes.error;
    if (clientesRes.error) throw clientesRes.error;

    const clientes = (clientesRes.data ?? []) as ClienteMini[];
    const clienteMap = new Map(clientes.map((c) => [c.id, c]));
    const tarjetas = ((tarjetasRes.data ?? []) as unknown as FidelidadTarjeta[]).map((t) =>
      toResumen(t, clienteMap.get(t.cliente_id)),
    );
    return { tarjetas, clientes };
  } catch (error) {
    if (isMissingFidelitySchema(error)) return fidelitySchemaError();
    throw error;
  }
}

export async function asegurarTarjetaFidelidad(access: NegocioAccess, clienteId: string) {
  const admin = createAdminClient();
  try {
    const { data: cliente, error: cErr } = await admin
      .from("clientes")
      .select("id")
      .eq("id", clienteId)
      .eq("negocio_id", access.negocioId)
      .maybeSingle();
    if (cErr) throw cErr;
    if (!cliente) {
      return apiError("Cliente no encontrado en este negocio.", undefined, {
        status: 404,
        code: "CLIENT_NOT_FOUND",
      });
    }

    const existing = await selectCardMaybe(admin, access.negocioId, "cliente_id", clienteId);
    if (existing) return { tarjeta: existing, created: false };

    const insertPayload: Record<string, unknown> = {
      negocio_id: access.negocioId,
      cliente_id: clienteId,
      token: newToken(),
      codigo: newCode(),
      visitas_ciclo: 0,
      total_visitas_acumuladas: 0,
    };

    let createdRes = await admin
      .from("fidelidad_tarjetas")
      .insert(insertPayload)
      .select(CARD_SELECT)
      .single();

    // compatibility if codigo column not migrated yet
    if (createdRes.error && /codigo|column/i.test(`${createdRes.error.message ?? ""} ${createdRes.error.code ?? ""}`)) {
      const { codigo: _codigo, ...withoutCode } = insertPayload;
      void _codigo;
      const fallback = await admin.from("fidelidad_tarjetas").insert(withoutCode).select(CARD_SELECT_BASE).single();
      createdRes = fallback as unknown as typeof createdRes;
    }

    if (createdRes.error || !createdRes.data) throw createdRes.error ?? new Error("No se pudo crear la tarjeta.");
    return { tarjeta: createdRes.data as FidelidadTarjeta, created: true };
  } catch (error) {
    if (isMissingFidelitySchema(error)) return fidelitySchemaError();
    throw error;
  }
}

export async function regenerarCodigoFidelidad(access: NegocioAccess, tarjetaId: string) {
  const admin = createAdminClient();
  try {
    const tarjeta = await selectCardMaybe(admin, access.negocioId, "id", tarjetaId);
    if (!tarjeta) return apiError("Tarjeta no encontrada.", undefined, { status: 404, code: "CARD_NOT_FOUND" });

    const { data: updated, error } = await admin
      .from("fidelidad_tarjetas")
      .update({ codigo: newCode(), updated_at: new Date().toISOString() })
      .eq("id", tarjetaId)
      .eq("negocio_id", access.negocioId)
      .select(CARD_SELECT)
      .single();
    if (error || !updated) {
      if (error && /codigo|column/i.test(`${error.message ?? ""} ${error.code ?? ""}`)) {
        return apiError(
          "La columna de código no existe aún. Aplica la migración 20261206130000_fidelity_card_code.sql.",
          undefined,
          { status: 503, code: "FIDELITY_CODE_NOT_MIGRATED", capture: false },
        );
      }
      throw error ?? new Error("No se pudo regenerar el código.");
    }
    return { tarjeta: updated as FidelidadTarjeta };
  } catch (error) {
    if (isMissingFidelitySchema(error)) return fidelitySchemaError();
    throw error;
  }
}

export async function validarVisitaFidelidad(
  access: NegocioAccess,
  input: { token?: string; codigo?: string; citaId?: string },
) {
  const tokenOrCode = (input.token ?? input.codigo ?? "").trim();
  const citaId = input.citaId?.trim() || null;
  if (!tokenOrCode) {
    return apiError("Token o código de tarjeta requerido.", undefined, { status: 400, code: "MISSING_TOKEN" });
  }

  const admin = createAdminClient();
  try {
    const tarjeta = await findCardByTokenOrCode(admin, access.negocioId, tokenOrCode);
    if (!tarjeta) return apiError("Tarjeta de fidelidad no encontrada.", undefined, { status: 404, code: "CARD_NOT_FOUND" });

    if (citaId) {
      const { data: cita, error: citaErr } = await admin
        .from("citas")
        .select("id, estado")
        .eq("id", citaId)
        .eq("negocio_id", access.negocioId)
        .maybeSingle();
      if (citaErr) throw citaErr;
      if (!cita) return apiError("Cita no encontrada en este negocio.", undefined, { status: 404, code: "APPOINTMENT_NOT_FOUND" });
      if ((cita as { estado: string }).estado === "cancelled") {
        return apiError("No se puede validar una cita cancelada.", undefined, { status: 409, code: "APPOINTMENT_NOT_ELIGIBLE" });
      }
      // MVP: allow completed/confirmed/pending as explicit owner validation; paid state is tracked by completion in this product.
      const { data: move } = await admin
        .from("fidelidad_movimientos")
        .select("id")
        .eq("tarjeta_id", tarjeta.id)
        .eq("cita_id", citaId)
        .maybeSingle();
      if (move) return { tarjeta, alreadyCounted: true };
    }

    const current = Number(tarjeta.visitas_ciclo ?? 0);
    const wasFreeReward = current >= LOYALTY_CYCLE_MAX;
    const next = wasFreeReward ? 1 : Math.min(LOYALTY_CYCLE_MAX, current + 1);
    const tipo = wasFreeReward ? "reinicio" : "visita";
    const discount = getLoyaltyDiscountPercent(next);

    let updatedRes = await admin
      .from("fidelidad_tarjetas")
      .update({
        visitas_ciclo: next,
        total_visitas_acumuladas: Number(tarjeta.total_visitas_acumuladas ?? 0) + 1,
        ultima_visita_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", tarjeta.id)
      .eq("negocio_id", access.negocioId)
      .select(CARD_SELECT)
      .single();
    if (updatedRes.error && /codigo|column/i.test(`${updatedRes.error.message ?? ""} ${updatedRes.error.details ?? ""}`)) {
      const fallback = await admin
        .from("fidelidad_tarjetas")
        .update({
          visitas_ciclo: next,
          total_visitas_acumuladas: Number(tarjeta.total_visitas_acumuladas ?? 0) + 1,
          ultima_visita_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", tarjeta.id)
        .eq("negocio_id", access.negocioId)
        .select(CARD_SELECT_BASE)
        .single();
      updatedRes = fallback as unknown as typeof updatedRes;
    }
    const { data: updated, error: upErr } = updatedRes;
    if (upErr || !updated) throw upErr ?? new Error("No se pudo actualizar la tarjeta.");

    const { error: movErr } = await admin.from("fidelidad_movimientos").insert({
      negocio_id: access.negocioId,
      tarjeta_id: tarjeta.id,
      cita_id: citaId,
      tipo,
      visitas_resultantes: next,
      descuento_porcentaje: discount,
      creado_por: access.user.id,
    });
    if (movErr && movErr.code !== "23505") throw movErr;

    return { tarjeta: updated as FidelidadTarjeta, alreadyCounted: false };
  } catch (error) {
    if (isMissingFidelitySchema(error)) return fidelitySchemaError();
    throw error;
  }
}

export async function consultarFidelidadPublica(slug: string, tokenOrCode: string) {
  const admin = createAdminClient();
  try {
    const { data: negocio, error: nErr } = await admin
      .from("negocios")
      .select("id, nombre_comercial, slug")
      .eq("slug", slug)
      .is("desactivado_at", null)
      .maybeSingle();
    if (nErr) throw nErr;
    if (!negocio) return apiError("Negocio no encontrado.", undefined, { status: 404, code: "NOT_FOUND" });

    const tarjeta = await findCardByTokenOrCode(admin, negocio.id as string, tokenOrCode);
    if (!tarjeta) return apiError("Tarjeta no encontrada.", undefined, { status: 404, code: "CARD_NOT_FOUND" });

    const { data: cliente } = await admin
      .from("clientes")
      .select("nombre, apellido")
      .eq("id", tarjeta.cliente_id)
      .maybeSingle();

    const visitas = Number(tarjeta.visitas_ciclo ?? 0);
    const reward = getLoyaltyReward(visitas);
    return {
      fidelidad: {
        negocio: { nombre: negocio.nombre_comercial as string, slug: negocio.slug as string },
        cliente_nombre: (cliente as { nombre?: string } | null)?.nombre ?? "",
        cliente_apellido: (cliente as { apellido?: string | null } | null)?.apellido ?? null,
        codigo: (tarjeta as FidelidadTarjeta & { codigo?: string | null }).codigo ?? null,
        visitas_ciclo: visitas,
        total_visitas_acumuladas: Number(tarjeta.total_visitas_acumuladas ?? 0),
        ultima_visita_at: tarjeta.ultima_visita_at,
        descuento_porcentaje: reward.discountPercent,
        recompensa_label: reward.label,
        siguiente_meta: getNextLoyaltyMilestone(visitas),
        meta_maxima: LOYALTY_CYCLE_MAX,
      },
    };
  } catch (error) {
    if (isMissingFidelitySchema(error)) return fidelitySchemaError();
    throw error;
  }
}
