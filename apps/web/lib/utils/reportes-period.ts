import { isCalendarDate } from "./business-date";
import type { RangoReporte, ReporteGranularidad } from "@/lib/types";

export const MAX_REPORTE_DAYS = 366;
const DAY_MS = 86_400_000;
const DAY_FMT = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const MONTH_FMT = new Intl.DateTimeFormat("es-MX", { month: "short", year: "numeric", timeZone: "UTC" });
const VALID_RANGOS: readonly RangoReporte[] = ["7d", "30d", "mes", "personalizado"];

export interface ResolvedReportPeriod {
  rango: RangoReporte;
  fechaInicio: string;
  fechaFin: string;
  prevFechaInicio: string;
  prevFechaFin: string;
  dias: number;
}

export interface ReportBucket { key: string; label: string; start: string; end: string; }

export function parseUtcDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export const formatUtcDate = (date: Date): string =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;

export function addUtcDays(iso: string, offset: number): string {
  const d = parseUtcDate(iso);
  d.setUTCDate(d.getUTCDate() + offset);
  return formatUtcDate(d);
}

export const diffDaysInclusive = (startIso: string, endIso: string): number =>
  Math.round((parseUtcDate(endIso).getTime() - parseUtcDate(startIso).getTime()) / DAY_MS) + 1;

export const listIsoDatesInRange = (startIso: string, endIso: string): string[] =>
  Array.from({ length: diffDaysInclusive(startIso, endIso) }, (_, i) => addUtcDays(startIso, i));

export function resolveReportDateRange(
  params: { rango?: string | null; fechaInicio?: string | null; fechaFin?: string | null },
  todayIso: string,
): { ok: true; period: ResolvedReportPeriod } | { ok: false; error: string } {
  const rawRango = params.rango ?? "30d";
  if (!VALID_RANGOS.includes(rawRango as RangoReporte)) return { ok: false, error: "Rango de reporte no válido." };
  const rango = rawRango as RangoReporte;
  let fechaInicio = todayIso;
  let fechaFin = todayIso;
  if (rango === "7d") fechaInicio = addUtcDays(todayIso, -6);
  else if (rango === "30d") fechaInicio = addUtcDays(todayIso, -29);
  else if (rango === "mes") fechaInicio = `${todayIso.slice(0, 7)}-01`;
  else {
    if (!isCalendarDate(params.fechaInicio) || !isCalendarDate(params.fechaFin)) {
      return { ok: false, error: "Las fechas del rango personalizado deben usar el formato YYYY-MM-DD." };
    }
    if (params.fechaInicio > params.fechaFin) {
      return { ok: false, error: "La fecha inicial no puede ser posterior a la fecha final." };
    }
    fechaInicio = params.fechaInicio;
    fechaFin = params.fechaFin;
  }
  const dias = diffDaysInclusive(fechaInicio, fechaFin);
  if (dias > MAX_REPORTE_DAYS) return { ok: false, error: `El rango máximo permitido es de ${MAX_REPORTE_DAYS} días.` };
  return {
    ok: true,
    period: { rango, fechaInicio, fechaFin, prevFechaInicio: addUtcDays(fechaInicio, -dias), prevFechaFin: addUtcDays(fechaInicio, -1), dias },
  };
}

export function buildReportBuckets(fechaInicio: string, fechaFin: string): { granularidad: ReporteGranularidad; buckets: ReportBucket[] } {
  const dias = diffDaysInclusive(fechaInicio, fechaFin);
  if (dias <= 14) {
    return { granularidad: "diaria", buckets: listIsoDatesInRange(fechaInicio, fechaFin).map((d) => ({ key: d, label: DAY_FMT.format(parseUtcDate(d)), start: d, end: d })) };
  }
  const buckets: ReportBucket[] = [];
  if (dias <= 90) {
    for (let cursor = fechaInicio; cursor <= fechaFin; cursor = addUtcDays(cursor, 7)) {
      const candidateEnd = addUtcDays(cursor, 6);
      const end = candidateEnd < fechaFin ? candidateEnd : fechaFin;
      const startLabel = DAY_FMT.format(parseUtcDate(cursor));
      buckets.push({ key: `${cursor}:${end}`, label: cursor === end ? startLabel : `${startLabel} – ${DAY_FMT.format(parseUtcDate(end))}`, start: cursor, end });
    }
    return { granularidad: "semanal", buckets };
  }
  for (let cursor = `${fechaInicio.slice(0, 7)}-01`; cursor <= fechaFin; ) {
    const dt = parseUtcDate(cursor);
    const prefix = cursor.slice(0, 7);
    const monthEnd = `${prefix}-${String(new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate()).padStart(2, "0")}`;
    const rawLabel = MONTH_FMT.format(dt);
    buckets.push({ key: prefix, label: rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1), start: cursor < fechaInicio ? fechaInicio : cursor, end: monthEnd > fechaFin ? fechaFin : monthEnd });
    cursor = formatUtcDate(new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1, 12, 0, 0)));
  }
  return { granularidad: "mensual", buckets };
}
