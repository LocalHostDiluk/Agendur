import type { Cita } from "@/lib/types";
import { isCalendarDate } from "./business-date";

export function parseReferenceDate(hoy?: string | null) {
  if (hoy && isCalendarDate(hoy)) {
    const [year, month, day] = hoy.split("-").map(Number);
    return { year, month, day };
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function sumConfirmedIncome(citas: Cita[], monthPrefix: string) {
  return citas
    .filter(
      (c) =>
        c.fecha?.startsWith(monthPrefix) &&
        (c.estado === "confirmada" || c.estado === "completada"),
    )
    .reduce((sum, c) => sum + (c.precio_total ?? 0), 0);
}

export function getDashboardIncomeMetrics(
  citas: Cita[],
  ingresosConfirmados = 0,
  hoy?: string | null,
) {
  void ingresosConfirmados;
  const { year, month } = parseReferenceDate(hoy);
  const currentMonthPrefix = `${year}-${String(month).padStart(2, "0")}`;
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevMonthPrefix = `${prevYear}-${String(prevMonth).padStart(2, "0")}`;

  const actual = sumConfirmedIncome(citas, currentMonthPrefix);
  const anterior = sumConfirmedIncome(citas, prevMonthPrefix);

  let pctText = "0.0%";
  let positivo = true;
  if (anterior > 0) {
    const diff = ((actual - anterior) / anterior) * 100;
    pctText = `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}%`;
    positivo = diff >= 0;
  } else if (actual > 0) {
    pctText = "+100%";
  }

  return {
    ingresosMesActual: actual,
    tendenciaIngresos: { texto: pctText, positivo },
  };
}

export function getDashboardOccupancy(citas: Cita[]) {
  if (citas.length === 0) return 0;
  const activas = citas.filter(
    (c) => c.estado === "confirmada" || c.estado === "completada",
  ).length;
  return Math.round((activas / citas.length) * 100);
}

export function getDashboardAbsences(citas: Cita[]) {
  const canceladas = citas.filter(
    (c) => c.estado === "cancelada" || c.estado === "no_asistio",
  ).length;
  if (citas.length === 0 || canceladas === 0) {
    return {
      tasaInasistencias: "0.0",
      totalCanceladas: 0,
      inasistenciasElevadas: false,
    };
  }
  const rate = (canceladas / citas.length) * 100;
  return {
    tasaInasistencias: rate.toFixed(1),
    totalCanceladas: canceladas,
    inasistenciasElevadas: rate > 5,
  };
}
