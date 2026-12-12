import * as Sentry from "@sentry/nextjs";
import { adminClient } from "@/lib/supabase/admin";
import { assertActiveSubscription } from "@/lib/payments/guards";
import { programarNotificacionesCitaCreada } from "../notificaciones/programar-notificaciones";
import { isCalendarDate } from "@/lib/utils/business-date";
import { toBookingWindow, validarVentanaReserva, VENTANA_MENSAJES } from "@/lib/utils/booking-window";
import type { Cita } from "@/lib/types";
import { minutesToTime, timeToMinutes } from "./calculo-disponibilidad";
import { obtenerDisponibilidad } from "./disponibilidad";
import { adjuntarTokenGestionCita, buscarCitaIdempotente } from "./gestion-publica";
import { mapCitaResponse } from "./crear-reserva-respuesta";
import { aplicaAnticipo, checkoutAnticipoAbierto, iniciarAnticipoCita, liberarAnticiposVencidos } from "./reserva-con-anticipo";

export interface CrearReservaInput {
  sucursalId: string;
  servicioId: string;
  profesionalId: string;
  clienteNombre: string;
  clienteApellido: string;
  clientePhone: string | null;
  clienteEmail: string | null;
  fecha: string;
  hora: string;
  notasCliente?: string | null;
  aceptaPrivacidad: boolean;
  aceptaPoliticaCancelacion?: boolean;
  idempotencyKey?: string | null;
}

const verifiedSubscriptionInputs = new WeakSet<CrearReservaInput>();

export function markSubscriptionVerified(input: CrearReservaInput): void {
  verifiedSubscriptionInputs.add(input);
}

function bookingError(message: string, status = 400, code = "INVALID_BOOKING_DATA") {
  return Object.assign(new Error(message), { status, code });
}

function isSelectionNotFoundError(error: { code?: string } | null): boolean {
  return Boolean(error && (error.code === "PGRST116" || error.code === "22P02"));
}

async function cargarContextoYValidar(input: CrearReservaInput, skipSubscriptionCheck: boolean, aplicarVentana: boolean) {
  const { data: sucursal, error: sucErr } = await adminClient
    .from("sucursales")
    .select("id, negocio_id, activa, nombre, zona_horaria")
    .eq("id", input.sucursalId)
    .single();

  if (sucErr) {
    if (isSelectionNotFoundError(sucErr)) {
      throw bookingError("La sucursal seleccionada no existe o no está activa.", 400, "INVALID_BOOKING_SELECTION");
    }
    throw sucErr;
  }
  if (!sucursal || !sucursal.activa) {
    throw bookingError("La sucursal seleccionada no existe o no está activa.", 400, "INVALID_BOOKING_SELECTION");
  }

  if (!skipSubscriptionCheck) await assertActiveSubscription(sucursal.negocio_id);

  const [negocioRes, servRes, profRes, asignacionRes] = await Promise.all([
    adminClient.from("negocios")
      .select("slug, nombre_comercial, moneda_principal, anticipo_habilitado, minutos_pago_anticipo, porcentaje_anticipo_default, stripe_account_id, stripe_charges_enabled, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion, zona_horaria, anticipacion_minima_minutos, anticipacion_maxima_dias")
      .eq("id", sucursal.negocio_id).is("desactivado_at", null).single(),
    adminClient.from("servicios")
      .select("id, negocio_id, duracion_minutos, buffer_minutos, precio, activo, nombre")
      .eq("id", input.servicioId).single(),
    adminClient.from("profesionales")
      .select("id, sucursal_id, activo, nombre")
      .eq("id", input.profesionalId).single(),
    adminClient.from("profesional_servicios")
      .select("profesional_id")
      .eq("profesional_id", input.profesionalId).eq("servicio_id", input.servicioId).maybeSingle(),
  ]);

  const { data: negocio, error: negocioError } = negocioRes;
  if (negocioError || !negocio) {
    throw bookingError("No se pudo consultar la configuración de reservas.", 503, "BOOKING_CONFIG_UNAVAILABLE");
  }
  if ((negocio.telefono_cliente_requerido && !input.clientePhone) ||
      (negocio.email_cliente_requerido && !input.clienteEmail) ||
      (!input.clientePhone && !input.clienteEmail)) {
    throw bookingError("Falta un medio de contacto requerido.", 400, "CONTACT_REQUIRED");
  }
  if (input.notasCliente && !negocio.notas_cliente_habilitadas) {
    throw bookingError("Este negocio no acepta notas en la reserva.");
  }
  if (negocio.politica_cancelacion?.trim() && input.aceptaPoliticaCancelacion !== true) {
    throw bookingError("Debes aceptar la política de cancelación.", 400, "CANCELLATION_CONSENT_REQUIRED");
  }

  const timeZone = sucursal.zona_horaria || negocio.zona_horaria;
  // La ventana del negocio solo limita el portal público; el panel puede agendar cualquier hora futura.
  const ventana = aplicarVentana ? toBookingWindow(negocio) : { minMinutos: 0, maxDias: 36_500 };
  const ventanaError = validarVentanaReserva(input.fecha, input.hora.slice(0, 5), timeZone, ventana);
  if (ventanaError) {
    throw bookingError(VENTANA_MENSAJES[ventanaError], ventanaError === "BOOKING_TIMEZONE_UNAVAILABLE" ? 503 : 400, ventanaError);
  }

  const { data: servicio, error: servErr } = servRes;
  if (servErr) {
    if (isSelectionNotFoundError(servErr)) {
      throw bookingError("El servicio seleccionado no existe o no está activo.", 400, "INVALID_BOOKING_SELECTION");
    }
    throw servErr;
  }
  if (!servicio || !servicio.activo || servicio.negocio_id !== sucursal.negocio_id) {
    throw bookingError(
      !servicio || !servicio.activo
        ? "El servicio seleccionado no existe o no está activo."
        : "El servicio no pertenece al negocio de la sucursal seleccionada.",
      400,
      "INVALID_BOOKING_SELECTION",
    );
  }

  const { data: profesional, error: profErr } = profRes;
  if (profErr) {
    if (isSelectionNotFoundError(profErr)) {
      throw bookingError("El profesional seleccionado no existe o no está activo.", 400, "INVALID_BOOKING_SELECTION");
    }
    throw profErr;
  }
  if (!profesional || !profesional.activo || profesional.sucursal_id !== input.sucursalId) {
    throw bookingError(
      !profesional || !profesional.activo
        ? "El profesional seleccionado no existe o no está activo."
        : "El profesional seleccionado no pertenece a esta sucursal.",
      400,
      "INVALID_BOOKING_SELECTION",
    );
  }

  const { data: asignacion, error: asignacionErr } = asignacionRes;
  if (asignacionErr) {
    if (asignacionErr.code === "22P02") {
      throw bookingError("El profesional seleccionado no ofrece el servicio solicitado.", 400, "INVALID_BOOKING_SELECTION");
    }
    throw asignacionErr;
  }
  if (!asignacion) {
    throw bookingError("El profesional seleccionado no ofrece el servicio solicitado.", 400, "INVALID_BOOKING_SELECTION");
  }

  return { sucursal, negocio, servicio };
}

export async function crearReservaCita(
  input: CrearReservaInput,
  options?: { skipSubscriptionCheck?: boolean; aplicarVentanaReserva?: boolean; cobrarAnticipo?: { pagarTotal: boolean } },
): Promise<Cita> {
  const {
    sucursalId, servicioId, profesionalId, clienteNombre, clienteApellido,
    clientePhone, clienteEmail, fecha, hora, notasCliente, aceptaPrivacidad,
  } = input;

  if (!clienteNombre || !clienteApellido || !sucursalId || !servicioId || !profesionalId || !fecha || !hora) {
    throw bookingError("Todos los campos principales de reserva son obligatorios.");
  }
  if (aceptaPrivacidad !== true) {
    throw bookingError("Debes aceptar el aviso de privacidad.", 400, "PRIVACY_CONSENT_REQUIRED");
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(hora) || !isCalendarDate(fecha)) {
    throw bookingError("Fecha u hora inválidas.", 400, "INVALID_DATE_TIME");
  }

  const skipSubscriptionCheck = Boolean(options?.skipSubscriptionCheck || verifiedSubscriptionInputs.has(input));
  const { sucursal, negocio, servicio } = await cargarContextoYValidar(input, skipSubscriptionCheck, Boolean(options?.aplicarVentanaReserva));

  const existente = await buscarCitaIdempotente(sucursal.negocio_id, input.idempotencyKey);
  const negocioAnticipo = { ...negocio, id: sucursal.negocio_id };
  const conAnticipo = Boolean(options?.cobrarAnticipo) && aplicaAnticipo(negocioAnticipo, Number(servicio.precio));
  if (existente) {
    const checkoutUrl = await checkoutAnticipoAbierto(existente, negocio.stripe_account_id);
    const tokenExistente = await adjuntarTokenGestionCita(existente.id);
    return mapCitaResponse({ ...existente, ...(checkoutUrl ? { checkout_url: checkoutUrl } : {}) } as unknown as Record<string, unknown>, input, tokenExistente);
  }

  const horaInicioMin = timeToMinutes(hora);
  const duracionMin = servicio.duracion_minutos || 30;
  const bufferMin = servicio.buffer_minutos ?? 0;
  if (horaInicioMin + duracionMin + bufferMin >= 24 * 60) {
    throw bookingError("La cita y su buffer deben terminar el mismo día.", 400, "INVALID_DATE_TIME");
  }

  const horarios = await obtenerDisponibilidad({ sucursalId, servicioId, profesionalId, fecha });
  if (!horarios.includes(hora.slice(0, 5))) {
    throw bookingError("El horario seleccionado ya no está disponible.", 409, "SLOT_UNAVAILABLE");
  }

  if (conAnticipo) await liberarAnticiposVencidos(profesionalId, fecha);
  const aceptadaEn = new Date().toISOString();
  const { data: nuevaCita, error: insertError } = await adminClient.rpc("create_booking_transactional", {
    p_negocio_id: sucursal.negocio_id,
    p_sucursal_id: sucursalId,
    p_servicio_id: servicioId,
    p_profesional_id: profesionalId,
    p_cliente_nombre: clienteNombre,
    p_cliente_apellido: clienteApellido,
    p_cliente_telefono: clientePhone,
    p_cliente_email: clienteEmail,
    p_fecha: fecha,
    p_hora_inicio: `${minutesToTime(horaInicioMin)}:00`,
    p_notas_cliente: notasCliente || null,
    p_privacidad_aceptada_en: aceptadaEn,
    p_politica_cancelacion_aceptada_en: negocio.politica_cancelacion?.trim() ? aceptadaEn : null,
  });

  if (insertError || !nuevaCita) {
    if (insertError?.code === "23P01") throw bookingError("El horario seleccionado ya no está disponible.", 409, "SLOT_UNAVAILABLE");
    if (insertError?.code === "23514") throw bookingError("Los datos de la reserva no son válidos.", 400, "INVALID_BOOKING_DATA");
    throw new Error(`Error al registrar la cita en Supabase: ${insertError?.message || "Sin datos"}`);
  }

  const gestionToken = await adjuntarTokenGestionCita(nuevaCita.id, input.idempotencyKey);
  if (conAnticipo) {
    // Con anticipo las notificaciones se programan cuando el webhook confirma el pago.
    const pago = await iniciarAnticipoCita({
      citaId: nuevaCita.id, negocio: negocioAnticipo, servicio: servicio as { nombre: string; precio: number },
      pagarTotal: options?.cobrarAnticipo?.pagarTotal === true, gestionToken, clienteEmail,
    });
    return mapCitaResponse(
      { ...nuevaCita, estado_pago: "pendiente", anticipo_expira_at: pago.anticipoExpiraAt, checkout_url: pago.checkoutUrl },
      input, gestionToken,
    );
  }
  const timeZone = sucursal.zona_horaria || negocio.zona_horaria || "America/Mexico_City";
  programarNotificacionesCitaCreada({
    citaId: nuevaCita.id,
    negocioId: sucursal.negocio_id,
    clienteId: nuevaCita.cliente_id ?? null,
    fecha,
    horaInicio: minutesToTime(horaInicioMin),
    zonaHoraria: timeZone,
    clienteEmail,
    clienteTelefono: clientePhone,
    gestionToken,
  }).catch((notifErr) => {
    Sentry.captureException(notifErr, { extra: { context: "crearReservaCita.notificaciones", citaId: nuevaCita.id } });
  });

  return mapCitaResponse(nuevaCita as Record<string, unknown>, input, gestionToken);
}
