"use client";

import { memo } from "react";
import { TrendingUp, TrendingDown, Minus, Percent, CheckCircle2, DollarSign, Wallet } from "lucide-react";
import { formatReporteMoney } from "@/lib/utils/reportes-data";
import type { ReporteKpiResumen } from "@/lib/types";

export interface ReportesKpiGridProps {
  kpis?: ReporteKpiResumen;
  moneda?: string;
}

function DeltaRow({ value, positive, suffix, zeroLabel = "Sin cambios vs periodo anterior" }: {
  value: number | null; positive: boolean; suffix: string; zeroLabel?: string;
}) {
  if (value === null) return <div className="flex items-center gap-1.5 text-xs text-text-muted pt-1"><Minus className="w-3.5 h-3.5" aria-hidden="true" /><span>Sin base en periodo anterior</span></div>;
  if (value === 0) return <div className="flex items-center gap-1.5 text-xs text-text-secondary pt-1"><Minus className="w-3.5 h-3.5" aria-hidden="true" /><span>{zeroLabel}</span></div>;
  const Icon = value > 0 ? TrendingUp : TrendingDown;
  return (
    <div className={`flex items-center gap-1.5 text-xs font-medium pt-1 ${positive ? "text-success" : "text-danger"}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{`${value > 0 ? "+" : ""}${value}${suffix} vs periodo anterior`}</span>
    </div>
  );
}

export const ReportesKpiGrid = memo(function ReportesKpiGrid({ kpis, moneda = "MXN" }: ReportesKpiGridProps) {
  const data: ReporteKpiResumen = kpis ?? {
    ocupacionPromedio: 0, ocupacionDeltaPp: null, modoOcupacion: "capacidad",
    citasCompletadas: 0, citasConfirmadas: 0, citasTotales: 0, citasCompletadasDelta: null,
    ingresosPeriodo: 0, ingresosCompletados: 0, ingresosDeltaPct: null,
    ticketPromedio: 0, ticketDelta: null, tasaInasistencias: 0, tasaInasistenciasDeltaPp: null,
    totalNoAsistio: 0, totalCanceladas: 0,
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      <div className="reporte-print-card p-5 sm:p-6 rounded-2xl bg-grape-soft/40 border border-grape/30 space-y-2 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-secondary">Tasa de ocupación promedio</span>
          <div className="size-8 rounded-lg bg-grape text-white flex items-center justify-center shrink-0">
            <Percent className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="pt-1">
          <span className="font-mono text-[32px] tabular-nums font-bold text-text-primary tracking-tight">
            {data.ocupacionPromedio.toFixed(1)}%
          </span>
        </div>
        <DeltaRow
          value={data.ocupacionDeltaPp}
          positive={(data.ocupacionDeltaPp ?? 0) >= 0}
          suffix=" pp"
        />
        {data.modoOcupacion === "citas_activas" && (
          <p className="text-[11px] text-text-muted">Calculado sobre proporción de citas activas (sin horarios).</p>
        )}
      </div>

      <div className="reporte-print-card p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-2 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-secondary">Citas completadas</span>
          <div className="size-8 rounded-lg bg-surface-alt border border-border text-grape flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="pt-1">
          <span className="font-mono text-[32px] tabular-nums font-bold text-text-primary tracking-tight">
            {data.citasCompletadas}
          </span>
        </div>
        <DeltaRow
          value={data.citasCompletadasDelta}
          positive={(data.citasCompletadasDelta ?? 0) >= 0}
          suffix=" citas"
        />
        <p className="text-[11px] text-text-muted">{data.citasConfirmadas} confirmadas · {data.citasTotales} totales</p>
      </div>

      <div className="reporte-print-card p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-2 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-secondary">Ingresos del periodo</span>
          <div className="size-8 rounded-lg bg-surface-alt border border-border text-grape flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="pt-1">
          <span className="font-mono text-[32px] tabular-nums font-bold text-text-primary tracking-tight break-words">
            {formatReporteMoney(data.ingresosPeriodo, moneda)}
          </span>
        </div>
        <DeltaRow
          value={data.ingresosDeltaPct}
          positive={(data.ingresosDeltaPct ?? 0) >= 0}
          suffix="%"
        />
      </div>

      <div className="reporte-print-card p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-2 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-secondary">Ticket promedio</span>
          <div className="size-8 rounded-lg bg-surface-alt border border-border text-grape flex items-center justify-center shrink-0">
            <DollarSign className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="pt-1">
          <span className="font-mono text-[32px] tabular-nums font-bold text-text-primary tracking-tight break-words">
            {formatReporteMoney(data.ticketPromedio, moneda)}
          </span>
        </div>
        <DeltaRow
          value={data.ticketDelta}
          positive={(data.ticketDelta ?? 0) >= 0}
          suffix={` ${moneda}`}
        />
      </div>
    </div>
  );
});
