import { NextResponse } from "next/server";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { assertActiveSubscription } from "@/lib/payments/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, isValidResourceId } from "@/lib/utils/api-error";
import { getBusinessToday } from "@/lib/utils/business-date";
import { formatUtcDate, resolveReportDateRange } from "@/lib/utils/reportes-period";
import {
  construirReporteNegocio,
  type ExcepcionProfRow, type ExcepcionSucRow, type HorarioProfRow, type HorarioSucursalRow,
  type ReporteCitaRow, type ReporteProfesionalRow, type ReporteServicioRow, type ReporteSucursalRow,
} from "./calculo-reportes";
import type { ReporteNegocioData, ReportesQueryParams } from "@/lib/types";

const CITA_ANALYTICS_SELECT =
  "id, sucursal_id, servicio_id, profesional_id, fecha, hora_inicio, hora_fin_servicio, estado, duracion_minutos_snapshot, buffer_minutos_snapshot, precio_servicio_snapshot";

function validateScope(access: NegocioAccess, rawBranch?: string | null) {
  const requested = rawBranch && rawBranch !== "todas" ? rawBranch.trim() : null;
  if (requested && !isValidResourceId(requested)) {
    return apiError("Identificador de sucursal inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false });
  }
  const allowedBranches = access.sucursalIds ?? (access.sucursalId ? [access.sucursalId] : null);
  if (allowedBranches && requested && !allowedBranches.includes(requested)) {
    return apiError("No tienes acceso a esa sucursal.", undefined, { status: 403, code: "BUSINESS_ACCESS_DENIED", capture: false });
  }
  const scopedBranch = access.profesionalIds ? requested : (access.sucursalId ?? requested);
  const scopedProfIds = access.profesionalIds ?? (access.profesionalId ? [access.profesionalId] : null);
  return { scopedBranch, scopedProfIds, allowedBranches };
}

export async function consultarReportesNegocio(
  access: NegocioAccess,
  params: ReportesQueryParams,
): Promise<{ reporte: ReporteNegocioData } | NextResponse> {
  await assertActiveSubscription(access.negocioId);

  const scope = validateScope(access, params.sucursalId);
  if (scope instanceof NextResponse) return scope;
  const { scopedBranch, scopedProfIds, allowedBranches } = scope;

  const admin = createAdminClient();
  const { data: negocio, error: negErr } = await admin
    .from("negocios")
    .select("nombre_comercial, moneda_principal, zona_horaria")
    .eq("id", access.negocioId)
    .is("desactivado_at", null)
    .maybeSingle();
  if (negErr) throw negErr;
  if (!negocio) {
    return apiError("Negocio no encontrado.", undefined, { status: 404, code: "NEGOCIO_NOT_FOUND", capture: false });
  }

  const todayIso = getBusinessToday(negocio.zona_horaria) ?? formatUtcDate(new Date());
  const rangeRes = resolveReportDateRange(params, todayIso);
  if (!rangeRes.ok) {
    return apiError(rangeRes.error, undefined, { status: 400, code: "INVALID_DATE_RANGE", capture: false });
  }
  const { period } = rangeRes;

  let sucQuery = admin.from("sucursales").select("id, nombre, activa").eq("negocio_id", access.negocioId).order("nombre");
  if (scopedBranch) sucQuery = sucQuery.eq("id", scopedBranch);
  else if (allowedBranches?.length) sucQuery = sucQuery.in("id", allowedBranches);

  let profQuery = admin
    .from("profesionales")
    // profesionales no tiene negocio_id: el alcance multiempresa se aplica vía su sucursal.
    .select("id, sucursal_id, nombre, apellido, activo, sucursales!inner(negocio_id)")
    .eq("sucursales.negocio_id", access.negocioId);
  if (scopedBranch) profQuery = profQuery.eq("sucursal_id", scopedBranch);
  else if (allowedBranches?.length) profQuery = profQuery.in("sucursal_id", allowedBranches);
  if (scopedProfIds?.length) profQuery = profQuery.in("id", scopedProfIds);

  let citasQuery = admin
    .from("citas")
    .select(CITA_ANALYTICS_SELECT)
    .eq("negocio_id", access.negocioId)
    .gte("fecha", period.prevFechaInicio)
    .lte("fecha", period.fechaFin);
  if (scopedBranch) citasQuery = citasQuery.eq("sucursal_id", scopedBranch);
  else if (allowedBranches?.length) citasQuery = citasQuery.in("sucursal_id", allowedBranches);
  if (scopedProfIds?.length) citasQuery = citasQuery.in("profesional_id", scopedProfIds);

  const servQuery = admin.from("servicios").select("id, nombre").eq("negocio_id", access.negocioId);

  const [sucRes, servRes, profRes, citasRes] = await Promise.all([sucQuery, servQuery, profQuery, citasQuery]);
  const queryError = sucRes.error || servRes.error || profRes.error || citasRes.error;
  if (queryError) {
    return apiError(queryError, "No se pudieron consultar los datos de reportes.", {
      extra: { route: "GET /api/negocio/reportes" },
    });
  }

  const sucursales = (sucRes.data ?? []) as ReporteSucursalRow[];
  const servicios = (servRes.data ?? []) as ReporteServicioRow[];
  const profesionales = (profRes.data ?? []) as ReporteProfesionalRow[];
  const citas = (citasRes.data ?? []) as ReporteCitaRow[];

  const sucIds = sucursales.map((s) => s.id);
  const profIds = profesionales.map((p) => p.id);

  const [horSucRes, excSucRes, horProfRes, excProfRes] = await Promise.all([
    sucIds.length
      ? admin.from("horarios_sucursal").select("sucursal_id, dia_semana, hora_apertura, hora_cierre, es_laborable").in("sucursal_id", sucIds)
      : Promise.resolve({ data: [], error: null }),
    sucIds.length
      ? admin.from("excepciones_horario_sucursal").select("sucursal_id, fecha, cerrado, hora_apertura, hora_cierre").in("sucursal_id", sucIds).gte("fecha", period.prevFechaInicio).lte("fecha", period.fechaFin)
      : Promise.resolve({ data: [], error: null }),
    profIds.length
      ? admin.from("horarios_profesional").select("profesional_id, dia_semana, hora_inicio, hora_fin, es_laborable").in("profesional_id", profIds)
      : Promise.resolve({ data: [], error: null }),
    profIds.length
      ? admin.from("excepciones_horario_profesional").select("profesional_id, fecha, cerrado, hora_inicio, hora_fin").in("profesional_id", profIds).gte("fecha", period.prevFechaInicio).lte("fecha", period.fechaFin)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const schedError = horSucRes.error || excSucRes.error || horProfRes.error || excProfRes.error;
  if (schedError) {
    return apiError(schedError, "No se pudieron consultar los horarios de capacidad.", {
      extra: { route: "GET /api/negocio/reportes" },
    });
  }

  const sucursalNombre = scopedBranch ? (sucursales.find((s) => s.id === scopedBranch)?.nombre ?? "Sede seleccionada") : "Todas las sedes";
  const reporte = construirReporteNegocio({
    period,
    alcance: {
      role: access.role,
      sucursalId: scopedBranch,
      sucursalNombre,
      soloPropias: access.role === "professional",
    },
    moneda: negocio.moneda_principal || "MXN",
    negocioNombre: negocio.nombre_comercial || "Agendur",
    sucursales,
    servicios,
    profesionales,
    citas,
    horariosSucursal: (horSucRes.data ?? []) as HorarioSucursalRow[],
    excepcionesSucursal: (excSucRes.data ?? []) as ExcepcionSucRow[],
    horariosProfesional: (horProfRes.data ?? []) as HorarioProfRow[],
    excepcionesProfesional: (excProfRes.data ?? []) as ExcepcionProfRow[],
  });

  return { reporte };
}
