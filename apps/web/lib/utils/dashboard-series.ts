import type { Cita } from "@/lib/types";
import { parseReferenceDate } from "./dashboard-metrics";

export function getDashboardDailySeries(
  citas: Cita[],
  rangoCitas: "30d" | "mes",
  hoy?: string | null,
) {
  const series = [];
  const { year, month, day } = parseReferenceDate(hoy);
  const days = rangoCitas === "30d" ? 30 : day;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1, day - i, 12, 0, 0));
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const count = citas.filter((c) => c.fecha === dateStr).length;
    const label = d.toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
    series.push({
      date: dateStr,
      label,
      citas: count,
    });
  }
  return series;
}

export function getDashboardMonthlySeries(citas: Cita[], hoy?: string | null) {
  const series = [];
  const { year, month } = parseReferenceDate(hoy);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1, 12, 0, 0));
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const prefix = `${yyyy}-${mm}`;
    const monthLabel = d.toLocaleDateString("es-MX", {
      month: "short",
      timeZone: "UTC",
    });
    const total = citas
      .filter(
        (c) =>
          c.fecha?.startsWith(prefix) &&
          (c.estado === "confirmada" || c.estado === "completada"),
      )
      .reduce((sum, c) => sum + (c.precio_total ?? 0), 0);
    series.push({
      month: prefix,
      label: monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1),
      ingresos: total,
    });
  }
  return series;
}
