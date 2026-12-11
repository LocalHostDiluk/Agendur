import { formatReporteMoney } from "@/lib/utils/reportes-data";

export interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number | string;
    name?: string;
    color?: string;
    payload?: {
      citas?: number;
      inasistencias?: number;
      canceladas?: number;
      noAsistio?: number;
      totalCitas?: number;
      ingresos?: number;
      porcentaje?: number;
    };
  }>;
  label?: string;
  unit?: "ocupacion" | "inasistencia" | "citas" | "moneda" | "%" | "MXN";
  moneda?: string;
}

export function ReportesTooltip({ active, payload, label, unit = "citas", moneda = "MXN" }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const val = Number(item.value ?? 0);
  const extra = item.payload;

  let mainText = `${val} ${val === 1 ? "cita" : "citas"}`;
  let detailText: string | null = null;

  if (unit === "ocupacion" || unit === "%") {
    mainText = `${val.toFixed(1)}% ocupación`;
    if (extra?.citas !== undefined) detailText = `${extra.citas} citas registradas`;
  } else if (unit === "inasistencia") {
    mainText = `${val.toFixed(1)}% inasistencias`;
    if (extra?.totalCitas !== undefined) {
      detailText = `${extra.inasistencias ?? 0} de ${extra.totalCitas} citas (${extra.noAsistio ?? 0} no asistió · ${extra.canceladas ?? 0} cancel.)`;
    }
  } else if (unit === "moneda" || unit === "MXN") {
    mainText = formatReporteMoney(val, moneda);
  } else if (extra?.porcentaje !== undefined) {
    detailText = `${extra.porcentaje}% del total · ${formatReporteMoney(extra.ingresos ?? 0, moneda)}`;
  }

  return (
    <div className="bg-surface border border-border rounded-[var(--radius-sm)] shadow-xs p-2.5 text-xs font-sans min-w-[140px]">
      <p className="text-text-secondary font-medium">{label || item.name}</p>
      <p className="font-mono font-bold text-text-primary mt-1 text-sm tabular-nums">{mainText}</p>
      {detailText && <p className="text-[11px] text-text-muted mt-0.5">{detailText}</p>}
    </div>
  );
}
