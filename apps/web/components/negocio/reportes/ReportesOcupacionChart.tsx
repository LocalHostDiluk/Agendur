"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import { BarChart3 } from "lucide-react";
import { useDeferredChartMount } from "@/lib/hooks/use-deferred-chart-mount";
import type { ReporteOcupacionSucursal } from "@/lib/types";

const ReportesOcupacionPlot = dynamic(
  () => import("./ReportesOcupacionPlot").then((mod) => mod.ReportesOcupacionPlot),
  {
    ssr: false,
    loading: () => <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />,
  },
);

export interface ReportesOcupacionChartProps {
  data: ReporteOcupacionSucursal[];
  moneda?: string;
}

export const ReportesOcupacionChart = memo(function ReportesOcupacionChart({
  data,
  moneda = "MXN",
}: ReportesOcupacionChartProps) {
  const { containerRef, shouldMount } = useDeferredChartMount(0);
  const countLabel = data.length === 1 ? "1 sede" : `${data.length} sedes`;
  const srSummary =
    data.length > 0
      ? data.map((s) => `${s.sucursal} ${s.ocupacion}%`).join(", ")
      : "Sin datos de ocupación para el periodo seleccionado.";

  return (
    <div className="reporte-print-card lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-4 shadow-xs">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-grape" aria-hidden="true" />
            <h2 className="font-bricolage font-bold text-base text-text-primary">
              Ocupación por Sucursal
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Porcentaje de utilización sobre la capacidad de horario disponible.
          </p>
        </div>
        <span className="font-mono text-xs text-grape font-bold">{countLabel}</span>
      </div>

      <div ref={containerRef} className="h-[280px] w-full" aria-describedby="desc-ocupacion-sucursales">
        <span id="desc-ocupacion-sucursales" className="sr-only">
          Gráfica de barras horizontales con la tasa de ocupación por sucursal: {srSummary}.
        </span>
        {data.length === 0 ? (
          <div className="h-full w-full flex items-center justify-center rounded-xl border border-dashed border-border bg-surface-alt/40 px-4 text-center">
            <p className="text-xs text-text-secondary">No hay sucursales o citas registradas en este periodo.</p>
          </div>
        ) : shouldMount ? (
          <ReportesOcupacionPlot data={data} moneda={moneda} />
        ) : (
          <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />
        )}
      </div>
    </div>
  );
});
