import { Building, Download, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RANGO_REPORTE_OPTIONS } from "@/lib/utils/reportes-data";
import type { RangoReporte } from "@/lib/types";

interface SucursalOption { id: string; nombre: string }

interface ReportesHeaderFiltersProps {
  rangoRapido: RangoReporte; onRangoChange: (rango: RangoReporte) => void;
  fechaInicio: string; fechaFin: string;
  onFechaInicioChange: (val: string) => void; onFechaFinChange: (val: string) => void;
  todayIso: string; rangeError?: string | null;
  sucursalSeleccionada: string; onSucursalChange: (sucursalId: string) => void;
  sucursales: SucursalOption[]; isBranchLocked?: boolean; soloPropias?: boolean;
  isExporting?: boolean; isRefreshing?: boolean; canExport?: boolean;
  onExportCsv?: () => void; onPrint?: () => void; periodoLabel?: string;
}

export function ReportesHeaderFilters({
  rangoRapido, onRangoChange, fechaInicio, fechaFin, onFechaInicioChange, onFechaFinChange,
  todayIso, rangeError, sucursalSeleccionada, onSucursalChange, sucursales,
  isBranchLocked = false, soloPropias = false, isExporting = false, isRefreshing = false,
  canExport = true, onExportCsv, onPrint, periodoLabel,
}: ReportesHeaderFiltersProps) {
  return (
    <>
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bricolage font-bold text-text-primary tracking-tight">
            Reportes y Analítica
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Visualiza métricas operativas reales, rendimiento de sucursales, demanda de servicios y equipo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            disabled={!canExport || isExporting}
            onClick={onExportCsv}
            className="gap-2 shrink-0"
            title="Descargar reporte en CSV"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{isExporting ? "Exportando…" : "Exportar CSV"}</span>
            <span className="sr-only"> (Exportar reporte)</span>
          </Button>
          <Button
            variant="secondary"
            disabled={!canExport}
            onClick={onPrint}
            className="gap-2 shrink-0"
            title="Imprimir o guardar como PDF"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Imprimir / PDF</span>
          </Button>
        </div>
      </div>

      <div className="no-print p-4 rounded-xl bg-surface border border-border space-y-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div role="group" aria-label="Rango de fechas" className="flex flex-wrap items-center gap-1.5 p-1 bg-surface-alt border border-border rounded-xl">
            {RANGO_REPORTE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={rangoRapido === opt.value}
                onClick={() => onRangoChange(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape ${
                  rangoRapido === opt.value ? "bg-grape text-white shadow-xs" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="reportes-sucursal-select" className="flex items-center gap-1.5 text-xs text-text-secondary shrink-0">
              <Building className="w-3.5 h-3.5 text-grape" aria-hidden="true" />
              <span>Sucursal:</span>
            </label>
            <select
              id="reportes-sucursal-select"
              value={sucursalSeleccionada}
              disabled={isBranchLocked}
              onChange={(e) => onSucursalChange(e.target.value)}
              className="select-native w-full sm:w-56 px-3 py-2 rounded-[var(--radius-sm)] bg-surface border border-border text-xs font-medium text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape focus:ring-2 focus:ring-grape min-h-[38px] disabled:opacity-70"
            >
              {!isBranchLocked && <option value="todas">Todas las sedes</option>}
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </select>
          </div>
        </div>

        {rangoRapido === "personalizado" && (
          <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-border/70">
            <div>
              <label htmlFor="reportes-fecha-inicio" className="block text-[11px] font-medium text-text-secondary mb-1">Desde</label>
              <input
                id="reportes-fecha-inicio" type="date" value={fechaInicio} max={fechaFin || todayIso}
                onChange={(e) => onFechaInicioChange(e.target.value)}
                className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-surface border border-border text-xs font-mono text-text-primary min-h-[38px]"
              />
            </div>
            <div>
              <label htmlFor="reportes-fecha-fin" className="block text-[11px] font-medium text-text-secondary mb-1">Hasta</label>
              <input
                id="reportes-fecha-fin" type="date" value={fechaFin} min={fechaInicio} max={todayIso}
                onChange={(e) => onFechaFinChange(e.target.value)}
                className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-surface border border-border text-xs font-mono text-text-primary min-h-[38px]"
              />
            </div>
            {rangeError && (
              <p role="alert" className="text-xs text-danger font-medium pb-1.5">{rangeError}</p>
            )}
          </div>
        )}

        {(periodoLabel || soloPropias || isRefreshing) && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {periodoLabel && <span className="font-mono text-[11px]">Periodo: {periodoLabel}</span>}
              {soloPropias && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-grape-soft text-grape font-medium text-[11px]">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  <span>Vista individual (solo tus citas)</span>
                </span>
              )}
            </div>
            {isRefreshing && <span role="status" className="text-[11px] font-mono text-grape">Actualizando métricas…</span>}
          </div>
        )}
      </div>
    </>
  );
}
