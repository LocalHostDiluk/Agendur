import { getBusinessToday } from "./business-date";

/** Ventana de reserva pública: anticipación mínima (minutos) y horizonte máximo (días). */
export interface BookingWindow {
  minMinutos: number;
  maxDias: number;
}

export const DEFAULT_BOOKING_WINDOW: BookingWindow = { minMinutos: 0, maxDias: 90 };

const SIN_LIMITE_DIAS = 36_500;

export type BookingWindowError = "PAST_BOOKING_DATE" | "BOOKING_TOO_SOON" | "BOOKING_TOO_FAR" | "BOOKING_TIMEZONE_UNAVAILABLE";

export const VENTANA_MENSAJES: Record<BookingWindowError, string> = {
  PAST_BOOKING_DATE: "La fecha y hora de la cita deben ser futuras.",
  BOOKING_TOO_SOON: "Este horario ya no cumple la anticipación mínima del negocio.",
  BOOKING_TOO_FAR: "La fecha está fuera del periodo en que el negocio acepta reservas.",
  BOOKING_TIMEZONE_UNAVAILABLE: "No se pudo determinar la fecha local del negocio.",
};

/** Sin columnas (migración wave8 pendiente) se conserva el comportamiento previo: sin horizonte máximo. */
export function toBookingWindow(row: { anticipacion_minima_minutos?: unknown; anticipacion_maxima_dias?: unknown } | null | undefined): BookingWindow {
  const min = Number(row?.anticipacion_minima_minutos);
  const max = Number(row?.anticipacion_maxima_dias);
  return {
    minMinutos: Number.isInteger(min) && min >= 0 ? min : DEFAULT_BOOKING_WINDOW.minMinutos,
    maxDias: Number.isInteger(max) && max >= 1 ? max : SIN_LIMITE_DIAS,
  };
}

export function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days, 12)).toISOString().slice(0, 10);
}

const dayIndex = (dateStr: string) => Math.round(Date.parse(`${dateStr}T00:00:00Z`) / 86_400_000);
const hhmmToMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Fecha y minuto actuales en la zona del negocio, o null si la zona no es válida. */
export function businessNow(timeZone: string | null | undefined, now = new Date()): { today: string; minutes: number } | null {
  const today = getBusinessToday(timeZone, now);
  if (!today || !timeZone) return null;
  const hhmm = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return { today, minutes: hhmmToMinutes(hhmm) };
}

/** Primer minuto del día `fecha` que ya se puede reservar (puede ser > 1440 si el día entero queda fuera). */
export function primerMinutoReservable(fecha: string, ahora: { today: string; minutes: number }, minMinutos: number): number {
  return (dayIndex(ahora.today) - dayIndex(fecha)) * 1440 + ahora.minutes + minMinutos + 1;
}

/** Valida fecha y hora (HH:MM) contra la ventana del negocio; null si es reservable. */
export function validarVentanaReserva(
  fecha: string,
  hora: string,
  timeZone: string | null | undefined,
  ventana: BookingWindow,
  now = new Date(),
): BookingWindowError | null {
  const ahora = businessNow(timeZone, now);
  if (!ahora) return "BOOKING_TIMEZONE_UNAVAILABLE";
  const slot = hhmmToMinutes(hora);
  if (slot < primerMinutoReservable(fecha, ahora, 0)) return "PAST_BOOKING_DATE";
  if (slot < primerMinutoReservable(fecha, ahora, ventana.minMinutos)) return "BOOKING_TOO_SOON";
  if (fecha > addDaysIso(ahora.today, ventana.maxDias)) return "BOOKING_TOO_FAR";
  return null;
}
