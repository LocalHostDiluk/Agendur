"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import { Activity } from "lucide-react";
import { useDeferredChartMount } from "@/lib/hooks/use-deferred-chart-mount";

const ReportesInasistenciasPlot = dynamic(
  () => import("./ReportesInasistenciasPlot").then((mod) => mod.ReportesInasistenciasPlot),
  {
    ssr: false,
    loading: () => <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />,
  },
);

export const ReportesInasistenciasChart = memo(function ReportesInasistenciasChart() {
  const { containerRef, shouldMount } = useDeferredChartMount(320);
  return (
    <div className="lg:col-span-12 p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-4 shadow-xs panel-section-deferred">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-danger" />
            <h2 className="font-bricolage font-bold text-base text-text-primary">
              Tasa de Inasistencias
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Seguimiento porcentual de citas no asistidas o canceladas sin previo aviso (§6).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-danger" />
          <span className="text-xs text-text-secondary font-medium">
            Tasa semanal
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-[300px] w-full"
        aria-describedby="desc-tasa-inasistencias"
      >
        <span id="desc-tasa-inasistencias" className="sr-only">
          Gráfica de área continua mostrando la tasa de inasistencias por semana, con promedio de 3.7%.
        </span>
        {shouldMount ? (
          <ReportesInasistenciasPlot />
        ) : (
          <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />
        )}
      </div>
    </div>
  );
});
