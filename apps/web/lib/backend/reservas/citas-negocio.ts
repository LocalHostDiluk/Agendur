import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { apiError, isValidResourceId } from "@/lib/utils/api-error";
import { isCalendarDate } from "@/lib/utils/business-date";
import type { Cita, EstadoCita } from "@/lib/types";
import { cancelarYNotificarCita } from "../notificaciones/programar-notificaciones";
import { crearReservaCita, markSubscriptionVerified } from "./crear-reserva";
import { MAX_NOTAS_LENGTH, parseCreateCitaInput } from "./citas-negocio-input";
import { reembolsarAlCancelarNegocio, validarCobroLocal } from "./citas-negocio-pagos";
import { contarCitasPorCliente } from "./buscar-clientes";
import { validarVisitaFidelidad } from "@/lib/backend/fidelidad/servicio";

const ESTADOS_CITA: readonly EstadoCita[] = ["pendiente_pago", "confirmada", "completada", "cancelada", "no_asistio"] as const;
const ESTADOS_PATCH_PERMITIDOS = ["confirmada", "cancelada", "completada", "no_asistio"] as const;
type EstadoPatch = (typeof ESTADOS_PATCH_PERMITIDOS)[number];
const TRANSICIONES_PERMITIDAS: Record<EstadoCita, readonly EstadoPatch[]> = {
  pendiente_pago: ["confirmada", "cancelada"], confirmada: ["completada", "cancelada", "no_asistio"],
  completada: [], cancelada: [], no_asistio: [],
};

const CITA_SELECT =
  "id, negocio_id, sucursal_id, servicio_id, profesional_id, cliente_id, fecha, hora_inicio, hora_fin_servicio, hora_fin_buffer, estado, duracion_minutos_snapshot, precio_servicio_snapshot, buffer_minutos_snapshot, notas_cliente, notas_internas, estado_pago, monto_anticipo_pagado, pago_en_linea_total, saldo_cobrado_local_at, created_at, updated_at, cliente:clientes!citas_cliente_negocio_fkey(nombre, apellido, telefono, email)";

interface PatchCitaInput { citaId: string; nuevoEstado?: EstadoPatch; notasInternas?: string | null; saldoCobradoLocal?: boolean; }
type ClienteRel = { nombre: string; apellido: string | null; telefono: string | null; email: string | null };
type CitaApiRow = Record<string, unknown> & { cliente?: ClienteRel | ClienteRel[] | null };
export interface ConsultarCitasParams { sucursalId: string | null; fechaInicio: string | null; fechaFin: string | null; estado: string | null; }

export function citaConContratoLegacy({ cliente, ...cita }: CitaApiRow) {
  const c = Array.isArray(cliente) ? cliente[0] : cliente;
  return {
    ...cita,
    cliente_nombre: c?.nombre ?? "", cliente_apellido: c?.apellido ?? "",
    cliente_telefono: c?.telefono ?? null, cliente_email: c?.email ?? null,
    hora_fin: cita.hora_fin_servicio, precio_total: cita.precio_servicio_snapshot,
  };
}

function assertBranchScope(access: NegocioAccess, sucursalId: string | null): NextResponse | null {
  const branches = access.sucursalIds ?? (access.sucursalId ? [access.sucursalId] : null);
  if (branches && sucursalId && !branches.includes(sucursalId)) {
    return apiError("No tienes acceso a esa sucursal.", undefined, { status: 403, code: "BUSINESS_ACCESS_DENIED" });
  }
  return null;
}

export async function consultarCitasNegocio(access: NegocioAccess, params: ConsultarCitasParams): Promise<{ citas: Array<ReturnType<typeof citaConContratoLegacy>> } | NextResponse> {
  const { sucursalId, fechaInicio, fechaFin, estado } = params;
  if (sucursalId && !isValidResourceId(sucursalId)) {
    return apiError("Identificador de sucursal inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false });
  }
  const scopeError = assertBranchScope(access, sucursalId);
  if (scopeError) return scopeError;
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
  // Gerentes y recepcionistas solo ven su sucursal; dueño (sin sucursal) y profesionales usan el filtro pedido.
  const scopedBranch = access.profesionalIds ? sucursalId : access.sucursalId ?? sucursalId;
  if (scopedBranch) query = query.eq("sucursal_id", scopedBranch);
  if (access.profesionalIds) query = query.in("profesional_id", access.profesionalIds);
  else if (access.profesionalId) query = query.eq("profesional_id", access.profesionalId);
  if (fechaInicio) query = query.gte("fecha", fechaInicio);
  if (fechaFin) query = query.lte("fecha", fechaFin);
  if (estado) query = query.eq("estado", estado);

  const ordered = query.order("fecha", { ascending: false });
  const canLimit = !fechaInicio && !fechaFin && typeof (ordered as { limit?: unknown }).limit === "function";
  const { data: citas, error: citasError } = await (canLimit ? (ordered as unknown as { limit: (n: number) => typeof ordered }).limit(500) : ordered);
  if (citasError) return apiError(citasError, "Error al obtener las citas del negocio.", { extra: { route: "GET /api/negocio/citas" } });
  const rows = (citas || []) as CitaApiRow[];
  const counts = await contarCitasPorCliente(access.negocioId, rows);
  return {
    citas: rows.map((cita) => ({
      ...citaConContratoLegacy(cita),
      ...(typeof cita.cliente_id === "string" ? { cliente_total_citas: counts.get(cita.cliente_id) ?? 1 } : {}),
    })),
  };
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
  const saldoCobradoLocal = payload.saldoCobradoLocal === true;

  if (!citaId || typeof citaId !== "string" || !citaId.trim()) {
    return apiError("El parámetro citaId es requerido.", undefined, { status: 400, code: "MISSING_CITA_ID" });
  }
  if (!isValidResourceId(citaId)) {
    return apiError("Identificador de cita inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false });
  }

  let estadoValidado: EstadoPatch | undefined;
  if (nuevoEstado !== undefined) {
    if (typeof nuevoEstado !== "string" || !ESTADOS_PATCH_PERMITIDOS.includes(nuevoEstado as EstadoPatch)) {
      return apiError("Estado inválido. Valores permitidos: confirmada, cancelada, completada, no_asistio.", undefined, { status: 400, code: "INVALID_ESTADO" });
    }
    estadoValidado = nuevoEstado as EstadoPatch;
  }

  const notasInternas = parseNotasInternas(payload);
  if (notasInternas instanceof NextResponse) return notasInternas;
  if (!estadoValidado && notasInternas === undefined && !saldoCobradoLocal) {
    return apiError("Debes enviar nuevoEstado, notas o saldoCobradoLocal para actualizar la cita.", undefined, { status: 400, code: "MISSING_UPDATE_FIELDS" });
  }
  if (saldoCobradoLocal && estadoValidado) {
    return apiError("Marca el saldo cobrado en una solicitud aparte del cambio de estado.", undefined, { status: 400, code: "INVALID_UPDATE_COMBINATION" });
  }
  return { citaId: citaId.trim(), nuevoEstado: estadoValidado, notasInternas, saldoCobradoLocal };
}

function validateEstadoTransition(estadoActual: EstadoCita, nuevoEstado: EstadoPatch): NextResponse | null {
  if (TRANSICIONES_PERMITIDAS[estadoActual]?.includes(nuevoEstado)) return null;
  const isTerminal = estadoActual === "completada" || estadoActual === "cancelada" || estadoActual === "no_asistio";
  const msg = isTerminal
    ? "No se puede cambiar el estado de una cita finalizada o cancelada."
    : "Transición de estado no permitida para esta cita.";
  return apiError(msg, undefined, { status: 409, code: "INVALID_STATE_TRANSITION" });
}

export async function actualizarEstadoCitaNegocio(access: NegocioAccess, body: unknown): Promise<{ cita: ReturnType<typeof citaConContratoLegacy>; aviso?: string } | NextResponse> {
  const parsed = parsePatchCitaInput(body);
  if (parsed instanceof NextResponse) return parsed;
  const { citaId, nuevoEstado, notasInternas, saldoCobradoLocal } = parsed;

  const admin = createAdminClient();
  let existingQuery = admin.from("citas").select("id, estado, pago_en_linea_total, saldo_cobrado_local_at").eq("id", citaId).eq("negocio_id", access.negocioId);
  if (access.sucursalIds) existingQuery = existingQuery.in("sucursal_id", access.sucursalIds);
  else if (access.sucursalId) existingQuery = existingQuery.eq("sucursal_id", access.sucursalId);
  const { data: foundCita, error: citaError } = await existingQuery.maybeSingle();
  if (citaError || !foundCita) return apiError("Cita no encontrada o no pertenece a este negocio.", undefined, { status: 404, code: "CITA_NOT_FOUND" });

  if (nuevoEstado) {
    const transitionError = validateEstadoTransition(foundCita.estado as EstadoCita, nuevoEstado);
    if (transitionError) return transitionError;
  }

  if (saldoCobradoLocal) {
    const cobroError = validarCobroLocal(foundCita);
    if (cobroError) return cobroError;
  }

  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    ...(saldoCobradoLocal ? { saldo_cobrado_local_at: new Date().toISOString() } : {}),
    ...(nuevoEstado ? { estado: nuevoEstado } : {}),
    ...(notasInternas !== undefined ? { notas_internas: notasInternas } : {}),
  };
  let updateQuery = admin.from("citas").update(updateFields).eq("id", citaId).eq("negocio_id", access.negocioId);
  if (access.sucursalIds) updateQuery = updateQuery.in("sucursal_id", access.sucursalIds);
  else if (access.sucursalId) updateQuery = updateQuery.eq("sucursal_id", access.sucursalId);
  if (saldoCobradoLocal) updateQuery = updateQuery.is("saldo_cobrado_local_at", null);
  const { data: updatedCita, error: updateError } = await updateQuery.select(CITA_SELECT).single();
  if (updateError || !updatedCita) {
    if (updateError?.code === "23P01") {
      return apiError("El horario de esta cita entra en conflicto con otra reservación activa.", undefined, { status: 409, code: "SLOT_UNAVAILABLE" });
    }
    return apiError(updateError, "Error al actualizar el estado de la cita.", { extra: { route: "PATCH /api/negocio/citas", citaId } });
  }
  let reembolso: Awaited<ReturnType<typeof reembolsarAlCancelarNegocio>> = {};
  if (nuevoEstado === "cancelada") {
    reembolso = await reembolsarAlCancelarNegocio(access.negocioId, citaId);
    cancelarYNotificarCita(access.negocioId, citaId, admin).catch((notifErr) => {
      Sentry.captureException(notifErr, { extra: { context: "actualizarEstadoCitaNegocio.notificaciones", citaId } });
    });
  }

  // Fidelidad automática: al completar una cita, validar visita si el cliente tiene tarjeta activa.
  // El índice único en fidelidad_movimientos (tarjeta_id, cita_id) evita duplicados.
  if (nuevoEstado === "completada") {
    try {
      const { data: tarjeta } = await admin
        .from("fidelidad_tarjetas")
        .select("codigo")
        .eq("negocio_id", access.negocioId)
        .eq("cliente_id", (updatedCita as CitaApiRow).cliente_id)
        .maybeSingle();

      if (tarjeta?.codigo) {
        await validarVisitaFidelidad(access, { codigo: tarjeta.codigo as string, citaId });
      }
    } catch {
      // No bloquear la respuesta de la cita si la fidelidad falla o ya existe movimiento para esta cita.
    }
  }

  const { aviso, ...estadoPago } = reembolso;
  return { cita: citaConContratoLegacy({ ...(updatedCita as CitaApiRow), ...estadoPago }), ...(aviso ? { aviso } : {}) };
}

export async function crearCitaManualNegocio(access: NegocioAccess, body: unknown): Promise<{ cita: Cita } | NextResponse> {
  const input = parseCreateCitaInput(body);
  if (input instanceof NextResponse) return input;
  const scopeError = assertBranchScope(access, input.sucursalId);
  if (scopeError) return scopeError;

  const admin = createAdminClient();
  const { data: sucursal, error: sucError } = await admin.from("sucursales").select("id, negocio_id").eq("id", input.sucursalId).maybeSingle();
  if (sucError) {
    return sucError.code === "22P02"
      ? apiError("Sucursal no encontrada.", undefined, { status: 404, code: "SUCURSAL_NOT_FOUND" })
      : apiError(sucError, "Error al validar la sucursal.", { extra: { route: "POST /api/negocio/citas", sucursalId: input.sucursalId } });
  }
  if (!sucursal) return apiError("Sucursal no encontrada o no pertenece a este negocio.", undefined, { status: 404, code: "SUCURSAL_NOT_FOUND" });
  if (sucursal.negocio_id !== access.negocioId) return apiError("No tienes acceso a esa sucursal.", undefined, { status: 403, code: "BUSINESS_ACCESS_DENIED" });
  try {
    markSubscriptionVerified(input);
    return { cita: await crearReservaCita(input) };
  } catch (error: unknown) {
    const status = (error as { status?: number })?.status;
    const code = (error as { code?: string })?.code;
    if (typeof status === "number" && status >= 400 && status < 500) {
      return apiError(error, "No se pudo registrar la cita manual.", { status, ...(code ? { code } : {}) });
    }
    return apiError(error, "Error al registrar la cita manual.", { extra: { route: "POST /api/negocio/citas", sucursalId: input.sucursalId } });
  }
}
