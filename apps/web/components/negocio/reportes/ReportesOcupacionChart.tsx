"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import { BarChart3 } from "lucide-react";
import { useDeferredChartMount } from "@/lib/hooks/use-deferred-chart-mount";

const ReportesOcupacionPlot = dynamic(
  () => import("./ReportesOcupacionPlot").then((mod) => mod.ReportesOcupacionPlot),
  {
    ssr: false,
    loading: () => <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />,
  },
);

export const ReportesOcupacionChart = memo(function ReportesOcupacionChart() {
  const { containerRef, shouldMount } = useDeferredChartMount(0);
  return (
    <div className="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-4 shadow-xs">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-grape" />
            <h2 className="font-bricolage font-bold text-base text-text-primary">
              Ocupación por Sucursal
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Porcentaje de utilización de sillones y consultorios.
          </p>
        </div>
        <span className="font-mono text-xs text-grape font-bold">
          3 sedes
        </span>
      </div>

      <div
        ref={containerRef}
        className="h-[280px] w-full"
        aria-describedby="desc-ocupacion-sucursales"
      >
        <span id="desc-ocupacion-sucursales" className="sr-only">
          Gráfica de barras mostrando la tasa de ocupación por sucursal: Matriz Centro 84%, Providencia 76%, Valle Oriente 68%.
        </span>
        {shouldMount ? (
          <ReportesOcupacionPlot />
        ) : (
          <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />
        )}
      </div>
    </div>
  );
});
