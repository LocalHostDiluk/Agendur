"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import { PieChart as PieChartIcon } from "lucide-react";
import { useDeferredChartMount } from "@/lib/hooks/use-deferred-chart-mount";
import { formatReporteMoney } from "@/lib/utils/reportes-data";
import type { ReporteServicioPopular } from "@/lib/types";

const ReportesServiciosPlot = dynamic(
  () => import("./ReportesServiciosPlot").then((mod) => mod.ReportesServiciosPlot),
  {
    ssr: false,
    loading: () => <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />,
  },
);

export interface ReportesServiciosChartProps {
  data: ReporteServicioPopular[];
  moneda?: string;
}

export const ReportesServiciosChart = memo(function ReportesServiciosChart({
  data,
  moneda = "MXN",
}: ReportesServiciosChartProps) {
  const { containerRef, shouldMount } = useDeferredChartMount(160);
  const srSummary =
    data.length > 0
      ? data.map((s) => `${s.name} ${s.porcentaje}% (${s.citas} citas)`).join(", ")
      : "Sin servicios registrados en el periodo.";

  return (
    <div className="reporte-print-card lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-4 shadow-xs panel-section-deferred">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-grape" aria-hidden="true" />
            <h2 className="font-bricolage font-bold text-base text-text-primary">
              Servicios Más Solicitados
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Distribución porcentual sobre citas confirmadas y completadas.
          </p>
        </div>
        <span className="font-mono text-xs text-text-secondary">Top 5</span>
      </div>

      {data.length === 0 ? (
        <div ref={containerRef} className="h-[280px] w-full flex items-center justify-center rounded-xl border border-dashed border-border bg-surface-alt/40 px-4 text-center" aria-describedby="desc-servicios-populares">
          <span id="desc-servicios-populares" className="sr-only">{srSummary}</span>
          <p className="text-xs text-text-secondary">Aún no hay citas confirmadas o completadas para comparar servicios.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div ref={containerRef} className="sm:col-span-7 h-[280px] w-full" aria-describedby="desc-servicios-populares">
            <span id="desc-servicios-populares" className="sr-only">
              Gráfica donut de servicios más solicitados: {srSummary}.
            </span>
            {shouldMount ? (
              <ReportesServiciosPlot data={data} moneda={moneda} />
            ) : (
              <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />
            )}
          </div>

          <div className="sm:col-span-5 space-y-2.5 text-xs">
            {data.map((srv) => (
              <div key={srv.servicioId ?? srv.name} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: srv.color }} aria-hidden="true" />
                    <span className="truncate text-text-primary font-medium">{srv.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                    <span className="font-bold text-text-primary">{srv.porcentaje}%</span>
                    <span className="text-text-muted">({srv.citas})</span>
                  </div>
                </div>
                <p className="text-[11px] font-mono text-text-muted pl-4">{formatReporteMoney(srv.ingresos, moneda)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
