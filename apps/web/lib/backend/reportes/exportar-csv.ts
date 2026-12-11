import type { ReporteNegocioData } from "@/lib/types";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function row(cells: unknown[]): string {
  return cells.map(escapeCsvCell).join(",");
}

export function generarCsvReporte(reporte: ReporteNegocioData): string {
  const { periodo, alcance, kpis, moneda } = reporte;
  const lines: string[] = [
    row(["Negocio", reporte.negocioNombre]),
    row(["Periodo", `${periodo.fechaInicio} a ${periodo.fechaFin}`]),
    row(["Comparativa anterior", `${periodo.prevFechaInicio} a ${periodo.prevFechaFin}`]),
    row(["Sucursal / Alcance", alcance.soloPropias ? `${alcance.sucursalNombre} (Solo mis citas)` : alcance.sucursalNombre]),
    row(["Moneda", moneda]),
    "",
    row(["RESUMEN DE METRICAS", "Valor", "Comparativa"]),
    row(["Tasa de ocupación (%)", `${kpis.ocupacionPromedio.toFixed(1)}%`, kpis.ocupacionDeltaPp === null ? "Sin base previa" : `${kpis.ocupacionDeltaPp >= 0 ? "+" : ""}${kpis.ocupacionDeltaPp} pp`]),
    row(["Citas completadas", kpis.citasCompletadas, kpis.citasCompletadasDelta === null ? "Sin base previa" : `${kpis.citasCompletadasDelta >= 0 ? "+" : ""}${kpis.citasCompletadasDelta}`]),
    row(["Ingresos del periodo", kpis.ingresosPeriodo.toFixed(2), kpis.ingresosDeltaPct === null ? "Sin base previa" : `${kpis.ingresosDeltaPct >= 0 ? "+" : ""}${kpis.ingresosDeltaPct}%`]),
    row(["Ticket promedio", kpis.ticketPromedio.toFixed(2), kpis.ticketDelta === null ? "Sin base previa" : `${kpis.ticketDelta >= 0 ? "+" : ""}${kpis.ticketDelta.toFixed(2)}`]),
    row(["Tasa de inasistencias (%)", `${kpis.tasaInasistencias.toFixed(1)}%`, `${kpis.totalNoAsistio} no asistió / ${kpis.totalCanceladas} canceladas`]),
    "",
    row(["OCUPACION POR SUCURSAL", "Ocupación (%)", "Citas totales", "Completadas", "Ingresos"]),
    ...reporte.ocupacionPorSucursal.map((s) => row([s.sucursal, s.ocupacion.toFixed(1), s.citas, s.citasCompletadas, s.ingresos.toFixed(2)])),
    "",
    row(["SERVICIOS MAS SOLICITADOS", "Citas", "Participación (%)", "Ingresos"]),
    ...reporte.serviciosPopulares.map((s) => row([s.name, s.citas, s.porcentaje, s.ingresos.toFixed(2)])),
    "",
    row(["RENDIMIENTO POR PROFESIONAL", "Sucursal", "Citas", "Completadas", "Inasistencias", "Canceladas", "Ocupación (%)", "Ingresos", "Ticket promedio"]),
    ...reporte.rendimientoProfesionales.map((p) =>
      row([p.nombre, p.sucursalNombre, p.totalCitas, p.completadas, p.noAsistio, p.canceladas, p.ocupacion.toFixed(1), p.ingresos.toFixed(2), p.ticketPromedio.toFixed(2)]),
    ),
    "",
    row(["EVOLUCION DE INASISTENCIAS", "Tasa (%)", "Total inasistencias", "No asistió", "Canceladas", "Citas en periodo"]),
    ...reporte.inasistenciasSerie.map((pt) => row([pt.fecha, pt.tasa.toFixed(1), pt.inasistencias, pt.noAsistio, pt.canceladas, pt.totalCitas])),
  ];

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
