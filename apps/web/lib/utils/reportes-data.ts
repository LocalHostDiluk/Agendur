import type { RangoReporte, ReportesQueryParams } from "@/lib/types";

export type RangoRapido = RangoReporte;

export const PALETA_ROTATIVA = [
  "#6e49a6", // --grape
  "#3f9e76", // --success
  "#e8a23d", // --warning
  "#ff5a36", // --flame
  "#a39c8c", // --text-muted
] as const;

export const RANGO_REPORTE_OPTIONS: ReadonlyArray<{ value: RangoReporte; label: string }> = [
  { value: "7d", label: "Últimos 7 días" },
  { value: "30d", label: "Últimos 30 días" },
  { value: "mes", label: "Este mes" },
  { value: "personalizado", label: "Personalizado" },
];

export function formatReporteMoney(amount: number, moneda = "MXN"): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `$${safeAmount.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${moneda}`;
}

export function formatReportePercent(value: number): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  return `${safeVal.toFixed(1)}%`;
}

export function buildReportQueryString(params: ReportesQueryParams): string {
  const sp = new URLSearchParams();
  sp.set("rango", params.rango);
  if (params.rango === "personalizado") {
    if (params.fechaInicio) sp.set("fechaInicio", params.fechaInicio);
    if (params.fechaFin) sp.set("fechaFin", params.fechaFin);
  }
  if (params.sucursalId && params.sucursalId !== "todas") {
    sp.set("sucursalId", params.sucursalId);
  }
  return sp.toString();
}

export function parseReportSearchParams(url: URL): ReportesQueryParams {
  const rawBranch = url.searchParams.get("sucursalId");
  return {
    rango: (url.searchParams.get("rango") || "30d") as RangoReporte,
    fechaInicio: url.searchParams.get("fechaInicio") || undefined,
    fechaFin: url.searchParams.get("fechaFin") || undefined,
    sucursalId: rawBranch && rawBranch !== "todas" ? rawBranch : null,
  };
}
