import type { Cita, EstadoCita } from "@/lib/types";
import { formatHoras } from "./horario-semanal";

const POR_ATENDER: EstadoCita[] = ["confirmada", "pendiente_pago"];
const DIA_LARGO = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export interface MiDiaResumen {
  citasHoy: Cita[];
  enCurso: Cita | null;
  siguiente: Cita | null;
  porAtender: number;
  completadas: number;
  proximos: { fecha: string; citas: Cita[] }[];
}

/** "HH:MM" o "HH:MM:SS" a minutos desde medianoche. */
export function toMinutos(hora: string | undefined): number {
  if (!hora) return 0;
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

export function horaInicio(cita: Cita): string {
  return (cita.hora_inicio ?? cita.hora ?? "").slice(0, 5);
}

function finMinutos(cita: Cita): number {
  if (cita.hora_fin_servicio) return toMinutos(cita.hora_fin_servicio);
  return toMinutos(horaInicio(cita)) + (cita.duracion_minutos_snapshot ?? 30);
}

/** Minutos transcurridos del día en la zona horaria del negocio; null si no se puede resolver. */
export function getBusinessMinutes(timeZone: string | null | undefined, now: Date): number | null {
  if (!timeZone) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    return get("hour") * 60 + get("minute");
  } catch {
    return null;
  }
}

/** Arma el día del profesional: agenda de hoy, la cita en curso, la siguiente y los próximos días. */
export function buildMiDia(citas: Cita[], hoy: string | null, ahora: number | null, diasProximos = 7): MiDiaResumen {
  const ordenadas = citas
    .filter((c) => c.estado !== "cancelada")
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || horaInicio(a).localeCompare(horaInicio(b)));
  const citasHoy = hoy ? ordenadas.filter((c) => c.fecha === hoy) : [];
  const pendientes = citasHoy.filter((c) => POR_ATENDER.includes(c.estado));
  const enCurso = ahora === null ? null
    : pendientes.find((c) => toMinutos(horaInicio(c)) <= ahora && ahora < finMinutos(c)) ?? null;
  const siguiente = pendientes.find((c) => c !== enCurso && (ahora === null || toMinutos(horaInicio(c)) > ahora)) ?? null;

  const limite = hoy ? sumarDias(hoy, diasProximos) : null;
  const grupos = new Map<string, Cita[]>();
  for (const c of ordenadas) {
    if (!hoy || !limite || c.fecha <= hoy || c.fecha > limite || !POR_ATENDER.includes(c.estado)) continue;
    grupos.set(c.fecha, [...(grupos.get(c.fecha) ?? []), c]);
  }

  return {
    citasHoy,
    enCurso,
    siguiente,
    porAtender: pendientes.filter((c) => ahora === null || finMinutos(c) > ahora).length,
    completadas: citasHoy.filter((c) => c.estado === "completada").length,
    proximos: [...grupos].map(([fecha, lista]) => ({ fecha, citas: lista })),
  };
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** "en 25 min", "en 1 h 30 min" o "ahora". */
export function formatFaltan(minutos: number): string {
  if (minutos <= 0) return "ahora";
  return minutos < 60 ? `en ${minutos} min` : `en ${formatHoras(minutos)}`;
}

export function getSaludo(minutos: number | null): string {
  if (minutos === null || minutos < 12 * 60) return "Buenos días";
  return minutos < 19 * 60 ? "Buenas tardes" : "Buenas noches";
}

/** "viernes 12 de diciembre"; con `hoy` devuelve "Hoy" / "Mañana" cuando aplica. */
export function formatDiaLargo(fecha: string, hoy?: string | null): string {
  if (hoy && fecha === hoy) return "Hoy";
  if (hoy && fecha === sumarDias(hoy, 1)) return "Mañana";
  return DIA_LARGO.format(new Date(`${fecha}T12:00:00Z`));
}

/** Cómo nombrar y abrir una cita en las tarjetas de "Mi día". */
export interface MiDiaCitaLabels {
  nombreServicio: (cita: Cita) => string;
  nombreSede: (cita: Cita) => string | undefined;
  onAbrir: (cita: Cita) => void;
}
