import { cache } from "react";
import { adminClient } from "@/lib/supabase/admin";
import { isSubscriptionActive } from "@/lib/payments/guards";
import { getBusinessToday } from "@/lib/utils/business-date";
import type { Suscripcion } from "@/lib/types";

const NEGOCIO_SELECT_V6 =
  "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, zona_horaria, portal_color_acento, porcentaje_anticipo_default, anticipo_habilitado, minutos_pago_anticipo, politica_reembolso, stripe_account_id, stripe_charges_enabled, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion, anticipacion_maxima_dias";

const NEGOCIO_SELECT_LEGACY =
  "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, zona_horaria, porcentaje_anticipo_default, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion";

async function cargarProfesionalesCatalogo(sucursalIds: string[], servicioIds: string[]) {
  if (sucursalIds.length === 0) return [];

  const [profRes, relsRes] = await Promise.all([
    adminClient
      .from("profesionales")
      .select("id, sucursal_id, nombre, apellido, avatar_url")
      .in("sucursal_id", sucursalIds)
      .eq("activo", true),
    servicioIds.length > 0
      ? adminClient
          .from("profesional_servicios")
          .select("profesional_id, servicio_id")
          .in("servicio_id", servicioIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (profRes.error) throw profRes.error;
  if (relsRes.error) throw relsRes.error;

  const relMap: Record<string, string[]> = {};
  for (const r of relsRes.data || []) {
    if (!relMap[r.profesional_id]) relMap[r.profesional_id] = [];
    relMap[r.profesional_id].push(r.servicio_id);
  }

  return (profRes.data || []).map((p) => ({
    ...p,
    serviciosIds: relMap[p.id] || [],
  }));
}

async function cargarResumenHorariosSedes(sucursalIds: string[], todayStr: string) {
  if (sucursalIds.length === 0) {
    return {
      diasLaborablesPorSucursal: {} as Record<string, number[]>,
      fechasCerradasPorSucursal: {} as Record<string, string[]>,
    };
  }

  const horariosTable = adminClient.from("horarios_sucursal");
  const excTable = adminClient.from("excepciones_horario_sucursal");
  if (typeof horariosTable.select !== "function" || typeof excTable.select !== "function") {
    return { diasLaborablesPorSucursal: {}, fechasCerradasPorSucursal: {} };
  }

  const horariosQuery = horariosTable.select("sucursal_id, dia_semana, es_laborable");
  const excQuery = excTable.select("sucursal_id, fecha, cerrado");
  if (typeof horariosQuery.in !== "function" || typeof excQuery.in !== "function") {
    return { diasLaborablesPorSucursal: {}, fechasCerradasPorSucursal: {} };
  }

  const excFiltered = typeof excQuery.in("sucursal_id", sucursalIds).gte === "function"
    ? excTable.select("sucursal_id, fecha, cerrado").in("sucursal_id", sucursalIds).gte("fecha", todayStr)
    : excTable.select("sucursal_id, fecha, cerrado").in("sucursal_id", sucursalIds);

  const [horariosRes, excRes] = await Promise.all([
    horariosTable.select("sucursal_id, dia_semana, es_laborable").in("sucursal_id", sucursalIds),
    excFiltered,
  ]);

  const diasLaborablesPorSucursal: Record<string, number[]> = {};
  for (const row of (horariosRes.data || []) as Array<{ sucursal_id: string; dia_semana: number; es_laborable: boolean }>) {
    if (!diasLaborablesPorSucursal[row.sucursal_id]) diasLaborablesPorSucursal[row.sucursal_id] = [];
    if (row.es_laborable) diasLaborablesPorSucursal[row.sucursal_id].push(row.dia_semana);
  }

  const porSedeFecha = new Map<string, { hasOpenBlock: boolean; hasClosedRow: boolean }>();
  for (const row of (excRes.data || []) as Array<{ sucursal_id: string; fecha: string; cerrado: boolean }>) {
    const key = `${row.sucursal_id}::${row.fecha}`;
    const prev = porSedeFecha.get(key) ?? { hasOpenBlock: false, hasClosedRow: false };
    if (row.cerrado) prev.hasClosedRow = true;
    else prev.hasOpenBlock = true;
    porSedeFecha.set(key, prev);
  }

  const fechasCerradasPorSucursal: Record<string, string[]> = {};
  for (const [key, state] of porSedeFecha.entries()) {
    if (state.hasClosedRow && !state.hasOpenBlock) {
      const [sucId, fecha] = key.split("::");
      if (!fechasCerradasPorSucursal[sucId]) fechasCerradasPorSucursal[sucId] = [];
      fechasCerradasPorSucursal[sucId].push(fecha);
    }
  }

  return { diasLaborablesPorSucursal, fechasCerradasPorSucursal };
}

async function consultarVigenciaReservas(negocioId: string): Promise<boolean> {
  const subTable = adminClient.from("suscripciones");
  if (typeof subTable.select !== "function") return true;
  const query = subTable.select("*");
  if (typeof query.eq !== "function") return true;
  const eqQuery = query.eq("negocio_id", negocioId);
  if (typeof eqQuery.maybeSingle !== "function") return true;
  const { data: sub, error } = await eqQuery.maybeSingle();
  if (error || !sub) return error ? true : false;
  return isSubscriptionActive(sub as Suscripcion);
}

export async function consultarCatalogoNegocio(slug: string) {
  const negQuery = await adminClient
    .from("negocios")
    .select(NEGOCIO_SELECT_V6)
    .eq("slug", slug)
    .is("desactivado_at", null)
    .maybeSingle();

  let negocio = negQuery.data as Record<string, unknown> | null;
  let negError = negQuery.error;

  if (negError && (negError as { code?: string }).code === "42703") {
    const fallback = await adminClient
      .from("negocios")
      .select(NEGOCIO_SELECT_LEGACY)
      .eq("slug", slug)
      .is("desactivado_at", null)
      .maybeSingle();
    negocio = fallback.data ? { ...(fallback.data as Record<string, unknown>), portal_color_acento: "grape" } : null;
    negError = fallback.error;
  }

  if (negError) throw negError;
  if (!negocio) return null;
  // anticipo_habilitado efectivo: requiere cobros habilitados; el id de la cuenta Stripe nunca sale al público.
  const { stripe_account_id, stripe_charges_enabled, ...negocioPublico } = negocio;
  negocio = { ...negocioPublico, anticipo_habilitado: Boolean(negocio.anticipo_habilitado && stripe_charges_enabled && stripe_account_id) };

  const negocioId = String(negocio.id);
  const [{ data: sucursales, error: sucErr }, { data: servicios, error: servErr }, reservasHabilitadas] =
    await Promise.all([
      adminClient
        .from("sucursales")
        .select("id, nombre, es_matriz, direccion, ciudad, telefono, zona_horaria, activa")
        .eq("negocio_id", negocioId)
        .eq("activa", true)
        .order("es_matriz", { ascending: false }),
      adminClient
        .from("servicios")
        .select("id, nombre, descripcion, duracion_minutos, precio, activo, orden")
        .eq("negocio_id", negocioId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),
      consultarVigenciaReservas(negocioId),
    ]);

  if (sucErr || servErr) throw sucErr || servErr;

  const sucursalIds = (sucursales || []).map((s) => s.id);
  const servicioIds = (servicios || []).map((s) => s.id);
  const todayStr = getBusinessToday(negocio.zona_horaria as string | null | undefined) || new Date().toISOString().slice(0, 10);

  const [profesionales, resumenHorarios] = await Promise.all([
    cargarProfesionalesCatalogo(sucursalIds, servicioIds),
    cargarResumenHorariosSedes(sucursalIds, todayStr),
  ]);

  // Solo se publica lo reservable: sedes con algún profesional activo que ofrezca un servicio activo.
  const serviciosOfrecidos = new Set(profesionales.flatMap((p) => p.serviciosIds));
  const sedesConEquipo = new Set(profesionales.filter((p) => p.serviciosIds.length > 0).map((p) => p.sucursal_id));

  return {
    negocio,
    sucursales: (sucursales || []).filter((s) => sedesConEquipo.has(s.id)),
    // Orden manual del negocio; sort estable conserva el orden alfabético en empates.
    servicios: (servicios || []).filter((s) => serviciosOfrecidos.has(s.id)).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
    profesionales,
    reservasHabilitadas,
    ...resumenHorarios,
  };
}

export const getCachedCatalogoNegocio = cache(consultarCatalogoNegocio);
