import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { apiError } from "@/lib/utils/api-error";
import { isCalendarDate } from "@/lib/utils/business-date";
import type { EstadoCita } from "@/lib/types";

const ESTADOS_CITA: readonly EstadoCita[] = [
  "pendiente_pago", "confirmada", "completada", "cancelada", "no_asistio",
] as const;

const ESTADOS_PATCH_PERMITIDOS = ["confirmada", "cancelada", "completada", "no_asistio"] as const;
type EstadoPatch = (typeof ESTADOS_PATCH_PERMITIDOS)[number];

const TRANSICIONES_PERMITIDAS: Record<EstadoCita, readonly EstadoPatch[]> = {
  pendiente_pago: ["confirmada", "cancelada"],
  confirmada: ["completada", "cancelada", "no_asistio"],
  completada: [],
  cancelada: [],
  no_asistio: [],
};

const MAX_NOTAS_LENGTH = 2000;
const CITA_SELECT = "*, cliente:clientes!citas_cliente_negocio_fkey(nombre, apellido, telefono, email)";

interface PatchCitaInput { citaId: string; nuevoEstado?: EstadoPatch; notasInternas?: string | null; }
type CitaApiRow = Record<string, unknown> & {
  cliente?: { nombre: string; apellido: string | null; telefono: string | null; email: string | null; } | null;
};
export interface ConsultarCitasParams {
  sucursalId: string | null; fechaInicio: string | null; fechaFin: string | null; estado: string | null;
}

export function citaConContratoLegacy({ cliente, ...cita }: CitaApiRow) {
  return {
    ...cita,
    cliente_nombre: cliente?.nombre ?? "", cliente_apellido: cliente?.apellido ?? "",
    cliente_telefono: cliente?.telefono ?? null, cliente_email: cliente?.email ?? null,
    hora_fin: cita.hora_fin_servicio, precio_total: cita.precio_servicio_snapshot,
  };
}

export async function consultarCitasNegocio(
  access: NegocioAccess,
  params: ConsultarCitasParams,
): Promise<{ citas: Array<ReturnType<typeof citaConContratoLegacy>> } | NextResponse> {
  const { sucursalId, fechaInicio, fechaFin, estado } = params;
  const branches = access.sucursalIds ?? (access.sucursalId ? [access.sucursalId] : null);
  if (branches && sucursalId && !branches.includes(sucursalId)) {
    return apiError("No tienes acceso a esa sucursal.", undefined, { status: 403, code: "BUSINESS_ACCESS_DENIED" });
  }
  if (estado && !ESTADOS_CITA.includes(estado as EstadoCita)) {
    return apiError("Estado de cita inválido.", undefined, { status: 400, code: "INVALID_ESTADO" });
  }
  if (fechaInicio && !isCalendarDate(fechaInicio)) {
    return apiError("El formato de fechaInicio debe ser YYYY-MM-DD.", undefined, { status: 400, code: "INVALID_DATE_FORMAT" });
  }
  if (fechaFin && !isCalendarDate(fechaFin)) {
    return apiError("El formato de fechaFin debe ser YYYY-MM-DD.", undefined, { status: 400, code: "INVALID_DATE_FORMAT" });
  }

  const admin = createAdminClient();
  let query = admin.from("citas").select(CITA_SELECT).eq("negocio_id", access.negocioId);
  const scopedBranch = access.profesionalIds ? sucursalId : access.sucursalId ?? sucursalId;
  if (scopedBranch) query = query.eq("sucursal_id", scopedBranch);
  if (access.profesionalIds) query = query.in("profesional_id", access.profesionalIds);
  else if (access.profesionalId) query = query.eq("profesional_id", access.profesionalId);
  if (fechaInicio) query = query.gte("fecha", fechaInicio);
  if (fechaFin) query = query.lte("fecha", fechaFin);
  if (estado) query = query.eq("estado", estado);

  const { data: citas, error: citasError } = await query.order("fecha", { ascending: false });
  if (citasError) {
    return apiError(citasError, "Error al obtener las citas del negocio.", { extra: { route: "GET /api/negocio/citas" } });
  }
  return { citas: (citas || []).map((cita) => citaConContratoLegacy(cita as CitaApiRow)) };
}

function parseNotasInternas(payload: Record<string, unknown>): string | null | undefined | NextResponse {
  if (payload.notas === undefined && payload.notas_internas === undefined) return undefined;
  const rawNotas = payload.notas !== undefined ? payload.notas : payload.notas_internas;
  if (rawNotas === null) return null;
  if (typeof rawNotas !== "string") {
    return apiError("Las notas internas deben ser un texto válido.", undefined, { status: 400, code: "INVALID_NOTES" });
  }
  const trimmed = rawNotas.trim();
  if (trimmed.length > MAX_NOTAS_LENGTH) {
    return apiError(`Las notas internas no pueden exceder ${MAX_NOTAS_LENGTH} caracteres.`, undefined, { status: 400, code: "INVALID_NOTES" });
  }
  return trimmed || null;
}

function parsePatchCitaInput(body: unknown): PatchCitaInput | NextResponse {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const { citaId, nuevoEstado } = payload;

  if (!citaId || typeof citaId !== "string" || !citaId.trim()) {
    return apiError("El parámetro citaId es requerido.", undefined, { status: 400, code: "MISSING_CITA_ID" });
  }

  let estadoValidado: EstadoPatch | undefined;
  if (nuevoEstado !== undefined) {
    if (typeof nuevoEstado !== "string" || !ESTADOS_PATCH_PERMITIDOS.includes(nuevoEstado as EstadoPatch)) {
      return apiError(
        "Estado inválido. Valores permitidos: confirmada, cancelada, completada, no_asistio.",
        undefined,
        { status: 400, code: "INVALID_ESTADO" },
      );
    }
    estadoValidado = nuevoEstado as EstadoPatch;
  }

  const notasInternas = parseNotasInternas(payload);
  if (notasInternas instanceof NextResponse) return notasInternas;
  if (!estadoValidado && notasInternas === undefined) {
    return apiError("Debes enviar nuevoEstado o notas para actualizar la cita.", undefined, { status: 400, code: "MISSING_UPDATE_FIELDS" });
  }
  return { citaId, nuevoEstado: estadoValidado, notasInternas };
}

function validateEstadoTransition(estadoActual: EstadoCita, nuevoEstado: EstadoPatch): NextResponse | null {
  if (TRANSICIONES_PERMITIDAS[estadoActual]?.includes(nuevoEstado)) return null;
  const isTerminal = estadoActual === "completada" || estadoActual === "cancelada" || estadoActual === "no_asistio";
  return apiError(
    isTerminal ? "No se puede cambiar el estado de una cita finalizada o cancelada." : "Transición de estado no permitida para esta cita.",
    undefined,
    { status: 409, code: "INVALID_STATE_TRANSITION" },
  );
}

export async function actualizarEstadoCitaNegocio(
  access: NegocioAccess,
  body: unknown,
): Promise<{ cita: ReturnType<typeof citaConContratoLegacy> } | NextResponse> {
  const parsed = parsePatchCitaInput(body);
  if (parsed instanceof NextResponse) return parsed;
  const { citaId, nuevoEstado, notasInternas } = parsed;

  const admin = createAdminClient();
  let existingQuery = admin.from("citas").select("id, estado").eq("id", citaId).eq("negocio_id", access.negocioId);
  if (access.sucursalId) existingQuery = existingQuery.eq("sucursal_id", access.sucursalId);
  const { data: foundCita, error: citaError } = await existingQuery.maybeSingle();

  if (citaError || !foundCita) {
    return apiError("Cita no encontrada o no pertenece a este negocio.", undefined, { status: 404, code: "CITA_NOT_FOUND" });
  }

  if (nuevoEstado) {
    const transitionError = validateEstadoTransition(foundCita.estado as EstadoCita, nuevoEstado);
    if (transitionError) return transitionError;
  }

  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    ...(nuevoEstado ? { estado: nuevoEstado } : {}),
    ...(notasInternas !== undefined ? { notas_internas: notasInternas } : {}),
  };

  let updateQuery = admin.from("citas").update(updateFields).eq("id", citaId).eq("negocio_id", access.negocioId);
  if (access.sucursalId) updateQuery = updateQuery.eq("sucursal_id", access.sucursalId);
  const { data: updatedCita, error: updateError } = await updateQuery.select(CITA_SELECT).single();

  if (updateError || !updatedCita) {
    if (updateError?.code === "23P01") {
      return apiError(
        "El horario de esta cita entra en conflicto con otra reservación activa.",
        undefined,
        { status: 409, code: "SLOT_UNAVAILABLE" },
      );
    }
    return apiError(updateError, "Error al actualizar el estado de la cita.", {
      extra: { route: "PATCH /api/negocio/citas", citaId },
    });
  }

  return { cita: citaConContratoLegacy(updatedCita as CitaApiRow) };
}
