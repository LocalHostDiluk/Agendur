import type { Cita, RangoCitas } from "@/lib/types";
import { parseReferenceDate } from "./dashboard-metrics";

const DAY_LABEL_FMT = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const MONTH_LABEL_FMT = new Intl.DateTimeFormat("es-MX", { month: "short", timeZone: "UTC" });

function formatUtcIsoDate(d: Date): string {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getDashboardCitasWindow(hoy?: string | null): {
  fechaInicio: string;
  fechaFin: string;
} {
  const { year, month, day } = parseReferenceDate(hoy);
  const start = new Date(Date.UTC(year, month - 6, 1, 12, 0, 0));
  const end = new Date(Date.UTC(year, month - 1, day + 30, 12, 0, 0));
  return {
    fechaInicio: formatUtcIsoDate(start),
    fechaFin: formatUtcIsoDate(end),
  };
}

export function getDashboardDailySeries(
  citas: Cita[],
  rangoCitas: RangoCitas,
  hoy?: string | null,
) {
  const countsByDate = new Map<string, number>();
  for (const cita of citas) {
    if (cita.fecha) {
      countsByDate.set(cita.fecha, (countsByDate.get(cita.fecha) ?? 0) + 1);
    }
  }

  const series = [];
  const custom = typeof rangoCitas === "object" ? rangoCitas : null;
  const { year, month, day } = parseReferenceDate(custom ? custom.hasta : hoy);
  const spanCustom = custom ? (Date.parse(custom.hasta) - Date.parse(custom.desde)) / 86_400_000 + 1 : 0;
  // Tope ≈6 meses: el dashboard solo carga citas de ese periodo (getDashboardCitasWindow).
  const days = custom ? Math.min(Math.max(Math.round(spanCustom) || 1, 1), 186) : rangoCitas === "30d" ? 30 : day;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1, day - i, 12, 0, 0));
    const dateStr = formatUtcIsoDate(d);
    const label = DAY_LABEL_FMT.format(d);
    series.push({
      date: dateStr,
      label,
      citas: countsByDate.get(dateStr) ?? 0,
    });
  }
  return series;
}

export function getDashboardMonthlySeries(citas: Cita[], hoy?: string | null) {
  const incomeByMonth = new Map<string, number>();
  for (const cita of citas) {
    if (
      !cita.fecha ||
      (cita.estado !== "confirmada" && cita.estado !== "completada")
    ) {
      continue;
    }
    const prefix = cita.fecha.slice(0, 7);
    incomeByMonth.set(
      prefix,
      (incomeByMonth.get(prefix) ?? 0) + (cita.precio_total ?? 0),
    );
  }

  const series = [];
  const { year, month } = parseReferenceDate(hoy);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1, 12, 0, 0));
    const prefix = formatUtcIsoDate(d).slice(0, 7);
    const monthLabel = MONTH_LABEL_FMT.format(d);
    series.push({
      month: prefix,
      label: monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1),
      ingresos: incomeByMonth.get(prefix) ?? 0,
    });
  }
  return series;
}
