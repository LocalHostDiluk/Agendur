"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui";
import { DashboardChartFrame } from "./DashboardChartFrame";
import { DashboardChartOverlay } from "./DashboardChartOverlay";
import { ArrowUpRight, Clock, RefreshCw } from "lucide-react";
import type { RangoCitas } from "@/lib/types";
import type { getDashboardDailySeries } from "@/lib/utils/dashboard-series";
import { useDeferredChartMount } from "@/lib/hooks/use-deferred-chart-mount";
import { DashboardChartRange } from "./DashboardChartRange";

const DashboardCitasPlot = dynamic(
  () => import("./DashboardCitasPlot").then((mod) => mod.DashboardCitasPlot),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-surface-alt/40 rounded-lg" />,
  },
);

interface DashboardCitasChartProps {
  rangoCitas: RangoCitas;
  setRangoCitas: (range: RangoCitas) => void;
  citasPorDia: ReturnType<typeof getDashboardDailySeries>;
  totalCitasMostradas: number;
  mounted?: boolean;
  isSyncError: boolean;
  citasError: boolean;
  handleRetryAll: () => Promise<void>;
  isRetrying: boolean;
}

export function DashboardCitasChart({ rangoCitas, setRangoCitas, citasPorDia, totalCitasMostradas, mounted = true, isSyncError, citasError, handleRetryAll, isRetrying }: DashboardCitasChartProps) {
  const showEmptyOverlay = isSyncError || citasError || totalCitasMostradas === 0;
  const { containerRef, shouldMount } = useDeferredChartMount(0);
  return (
    <DashboardChartFrame
      ariaLabel="Citas por día (últimos 30 días)"
      descriptionId="chart-citas-desc"
      title="Citas por día"
      summary={<>{totalCitasMostradas} citas</>}
      subtitle={rangoCitas === "30d" ? "Últimos 30 días de actividad" : rangoCitas === "mes" ? "Actividad del mes en curso" : `Del ${rangoCitas.desde} al ${rangoCitas.hasta}`}
      controls={
            <DashboardChartRange rangoCitas={rangoCitas} setRangoCitas={setRangoCitas} />
      }
      description={<>Gráfica de línea mostrando la cantidad de citas registradas por día en los últimos 30 días.</>}
    >
          <div ref={containerRef} className="relative h-[260px] w-full">
            {mounted && shouldMount && !showEmptyOverlay ? (
              <DashboardCitasPlot citasPorDia={citasPorDia} rangoCitas={rangoCitas} />
            ) : !showEmptyOverlay ? (
              <div className="h-full w-full bg-surface-alt/40 rounded-lg" />
            ) : null}

            {/* Tarjeta flotante traslúcida cuando no hay datos sincronizados */}
            {showEmptyOverlay && (
              <DashboardChartOverlay>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-grape-soft text-grape text-[11px] font-mono font-medium">
                    <Clock className="w-3 h-3" />
                    <span>
                      {isSyncError || citasError
                        ? "SINCRONIZACIÓN EN PAUSA"
                        : "SIN CITAS EN ESTE PERIODO"}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary leading-snug">
                    {isSyncError || citasError
                      ? "Restablece la conexión para graficar el volumen diario de reservaciones."
                      : "Las reservaciones confirmadas se graficarán automáticamente aquí."}
                  </p>
                  <div className="pt-0.5 flex items-center justify-center gap-2">
                    {isSyncError || citasError ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={handleRetryAll}
                        isLoading={isRetrying}
                        className="cursor-pointer text-xs"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Actualizar serie</span>
                      </Button>
                    ) : (
                      <Link href="/agendas">
                        <Button variant="secondary" size="sm" className="text-xs">
                          <span>Agendar en Calendario</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Button>
                      </Link>
                    )}
                  </div>
              </DashboardChartOverlay>
            )}
          </div>
    </DashboardChartFrame>
  );
}
