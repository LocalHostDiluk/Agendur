"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import { Activity } from "lucide-react";
import { useDeferredChartMount } from "@/lib/hooks/use-deferred-chart-mount";
import type { ReporteGranularidad, ReporteInasistenciaPunto, ReporteKpiResumen } from "@/lib/types";

const ReportesInasistenciasPlot = dynamic(
  () => import("./ReportesInasistenciasPlot").then((mod) => mod.ReportesInasistenciasPlot),
  {
    ssr: false,
    loading: () => <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />,
  },
);

const GRANULARIDAD_LABEL: Record<ReporteGranularidad, string> = {
  diaria: "Tasa diaria",
  semanal: "Tasa semanal",
  mensual: "Tasa mensual",
};

export interface ReportesInasistenciasChartProps {
  data: ReporteInasistenciaPunto[];
  kpis?: ReporteKpiResumen;
  granularidad?: ReporteGranularidad;
}

export const ReportesInasistenciasChart = memo(function ReportesInasistenciasChart({
  data,
  kpis,
  granularidad = "semanal",
}: ReportesInasistenciasChartProps) {
  const { containerRef, shouldMount } = useDeferredChartMount(320);
  const totalCitas = kpis?.citasTotales ?? data.reduce((sum, p) => sum + p.totalCitas, 0);
  const tasaGlobal = kpis?.tasaInasistencias ?? 0;
  const noAsistio = kpis?.totalNoAsistio ?? 0;
  const canceladas = kpis?.totalCanceladas ?? 0;

  return (
    <div className="reporte-print-card lg:col-span-12 p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-4 shadow-xs panel-section-deferred">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-danger" aria-hidden="true" />
            <h2 className="font-bricolage font-bold text-base text-text-primary">
              Tasa de Inasistencias
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Seguimiento porcentual de citas con inasistencia o cancelación en el periodo ({noAsistio} no asistió · {canceladas} canceladas).
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-xs font-bold text-text-primary">{tasaGlobal.toFixed(1)}% global</span>
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-danger" aria-hidden="true" />
            <span className="text-xs text-text-secondary font-medium">{GRANULARIDAD_LABEL[granularidad]}</span>
          </div>
        </div>
      </div>

      <div ref={containerRef} className="h-[300px] w-full" aria-describedby="desc-tasa-inasistencias">
        <span id="desc-tasa-inasistencias" className="sr-only">
          Gráfica de área continua mostrando la {GRANULARIDAD_LABEL[granularidad].toLowerCase()} de inasistencias, con promedio global de {tasaGlobal.toFixed(1)}%.
        </span>
        {totalCitas === 0 ? (
          <div className="h-full w-full flex items-center justify-center rounded-xl border border-dashed border-border bg-surface-alt/40 px-4 text-center">
            <p className="text-xs text-text-secondary">No hay citas registradas en este periodo para medir inasistencias.</p>
          </div>
        ) : shouldMount ? (
          <ReportesInasistenciasPlot data={data} />
        ) : (
          <div className="recharts-responsive-container h-full w-full bg-surface-alt/40 rounded-xl" />
        )}
      </div>
    </div>
  );
});
