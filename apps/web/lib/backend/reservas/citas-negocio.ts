import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { apiError, isValidResourceId } from "@/lib/utils/api-error";
import { isCalendarDate } from "@/lib/utils/business-date";
import type { Cita, EstadoCita } from "@/lib/types";
import { cancelarYNotificarCita } from "../notificaciones/programar-notificaciones";
import { crearReservaCita, markSubscriptionVerified, type CrearReservaInput } from "./crear-reserva";
import { contarCitasPorCliente } from "./buscar-clientes";
import { validarVisitaFidelidad } from "@/lib/backend/fidelidad/servicio";

const ESTADOS_CITA: readonly EstadoCita[] = ["pendiente_pago", "confirmada", "completada", "cancelada", "no_asistio"] as const;
const ESTADOS_PATCH_PERMITIDOS = ["confirmada", "cancelada", "completada", "no_asistio"] as const;
type EstadoPatch = (typeof ESTADOS_PATCH_PERMITIDOS)[number];
const TRANSICIONES_PERMITIDAS: Record<EstadoCita, readonly EstadoPatch[]> = {
  pendiente_pago: ["confirmada", "cancelada"], confirmada: ["completada", "cancelada", "no_asistio"],
  completada: [], cancelada: [], no_asistio: [],
};

const MAX_NOTAS_LENGTH = 2000;
const CITA_SELECT =
  "id, negocio_id, sucursal_id, servicio_id, profesional_id, cliente_id, fecha, hora_inicio, hora_fin_servicio, hora_fin_buffer, estado, duracion_minutos_snapshot, precio_servicio_snapshot, buffer_minutos_snapshot, notas_cliente, notas_internas, created_at, updated_at, cliente:clientes!citas_cliente_negocio_fkey(nombre, apellido, telefono, email)";

interface PatchCitaInput { citaId: string; nuevoEstado?: EstadoPatch; notasInternas?: string | null; }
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
  if (!estadoValidado && notasInternas === undefined) {
    return apiError("Debes enviar nuevoEstado o notas para actualizar la cita.", undefined, { status: 400, code: "MISSING_UPDATE_FIELDS" });
  }
  return { citaId: citaId.trim(), nuevoEstado: estadoValidado, notasInternas };
}

function validateEstadoTransition(estadoActual: EstadoCita, nuevoEstado: EstadoPatch): NextResponse | null {
  if (TRANSICIONES_PERMITIDAS[estadoActual]?.includes(nuevoEstado)) return null;
  const isTerminal = estadoActual === "completada" || estadoActual === "cancelada" || estadoActual === "no_asistio";
  const msg = isTerminal
    ? "No se puede cambiar el estado de una cita finalizada o cancelada."
    : "Transición de estado no permitida para esta cita.";
  return apiError(msg, undefined, { status: 409, code: "INVALID_STATE_TRANSITION" });
}

export async function actualizarEstadoCitaNegocio(access: NegocioAccess, body: unknown): Promise<{ cita: ReturnType<typeof citaConContratoLegacy> } | NextResponse> {
  const parsed = parsePatchCitaInput(body);
  if (parsed instanceof NextResponse) return parsed;
  const { citaId, nuevoEstado, notasInternas } = parsed;

  const admin = createAdminClient();
  let existingQuery = admin.from("citas").select("id, estado").eq("id", citaId).eq("negocio_id", access.negocioId);
  if (access.sucursalIds) existingQuery = existingQuery.in("sucursal_id", access.sucursalIds);
  else if (access.sucursalId) existingQuery = existingQuery.eq("sucursal_id", access.sucursalId);
  const { data: foundCita, error: citaError } = await existingQuery.maybeSingle();
  if (citaError || !foundCita) return apiError("Cita no encontrada o no pertenece a este negocio.", undefined, { status: 404, code: "CITA_NOT_FOUND" });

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
  if (access.sucursalIds) updateQuery = updateQuery.in("sucursal_id", access.sucursalIds);
  else if (access.sucursalId) updateQuery = updateQuery.eq("sucursal_id", access.sucursalId);
  const { data: updatedCita, error: updateError } = await updateQuery.select(CITA_SELECT).single();
  if (updateError || !updatedCita) {
    if (updateError?.code === "23P01") {
      return apiError("El horario de esta cita entra en conflicto con otra reservación activa.", undefined, { status: 409, code: "SLOT_UNAVAILABLE" });
    }
    return apiError(updateError, "Error al actualizar el estado de la cita.", { extra: { route: "PATCH /api/negocio/citas", citaId } });
  }
  if (nuevoEstado === "cancelada") {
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

  return { cita: citaConContratoLegacy(updatedCita as CitaApiRow) };
}

const badInput = (msg: string, code = "INVALID_BOOKING_DATA") => apiError(msg, undefined, { status: 400, code });

function parseCreateCitaInput(body: unknown): CrearReservaInput | NextResponse {
  const p = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  if (!p) return badInput("Datos de reserva inválidos.");
  const reqKeys = ["sucursalId", "servicioId", "profesionalId", "fecha", "hora", "clienteNombre", "clienteApellido"] as const;
  if (reqKeys.some((k) => typeof p[k] !== "string" || !(p[k] as string).trim())) {
    return badInput("Campos requeridos faltantes: sucursalId, servicioId, profesionalId, clienteNombre, clienteApellido, fecha, hora.", "MISSING_REQUIRED_FIELDS");
  }
  if ([p.sucursalId, p.servicioId, p.profesionalId].some((id) => !isValidResourceId(id))) {
    return badInput("Identificadores de reserva inválidos.", "INVALID_UUID");
  }
  const clienteNombre = (p.clienteNombre as string).trim();
  const clienteApellido = (p.clienteApellido as string).trim();
  const hora = (p.hora as string).trim();
  if (!isCalendarDate(p.fecha)) return badInput("La fecha debe ser válida y usar YYYY-MM-DD.", "INVALID_DATE_FORMAT");
  if (!/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(hora)) return badInput("La hora debe ser válida y usar HH:MM.", "INVALID_TIME_FORMAT");
  if (clienteNombre.length > 100 || clienteApellido.length > 100 ||
      [p.clientePhone, p.clienteEmail, p.notasCliente].some((v) => v != null && typeof v !== "string")) {
    return badInput("Datos de reserva inválidos.");
  }
  const rawPhone = typeof p.clientePhone === "string" ? p.clientePhone.trim() : "";
  const digits = rawPhone.replace(/\D/g, "");
  if (rawPhone && (!/^[+]?[0-9\s().-]+$/.test(rawPhone) || !/^[1-9]\d{7,14}$/.test(digits))) {
    return badInput("Teléfono de cliente inválido.");
  }
  const rawEmail = typeof p.clienteEmail === "string" ? p.clienteEmail.trim() : "";
  if (rawEmail && (rawEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail))) return badInput("Correo electrónico inválido.");
  const rawNotas = typeof p.notasCliente === "string" ? p.notasCliente.trim() : "";
  if (rawNotas.length > MAX_NOTAS_LENGTH) return badInput(`Las notas del cliente no pueden exceder ${MAX_NOTAS_LENGTH} caracteres.`);
  return {
    sucursalId: (p.sucursalId as string).trim(), servicioId: (p.servicioId as string).trim(), profesionalId: (p.profesionalId as string).trim(),
    fecha: p.fecha, hora, clienteNombre, clienteApellido,
    clientePhone: rawPhone ? `+${digits}` : null, clienteEmail: rawEmail || null, notasCliente: rawNotas || null,
    aceptaPrivacidad: true, aceptaPoliticaCancelacion: true,
  };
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
