"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { ReportesHeaderFilters } from "@/components/negocio/reportes/ReportesHeaderFilters";
import { ReportesKpiGrid } from "@/components/negocio/reportes/ReportesKpiGrid";
import { ReportesOcupacionChart } from "@/components/negocio/reportes/ReportesOcupacionChart";
import { ReportesServiciosChart } from "@/components/negocio/reportes/ReportesServiciosChart";
import { ReportesInasistenciasChart } from "@/components/negocio/reportes/ReportesInasistenciasChart";
import { ReportesProfesionalesTable } from "@/components/negocio/reportes/ReportesProfesionalesTable";
import { Button } from "@/components/ui/Button";
import { ApiClientError } from "@/lib/query/api-client";
import { useReportesFilters } from "@/lib/hooks/use-reportes-filters";
import { downloadReporteCsv, useReportesNegocio } from "@/lib/hooks/use-reportes-data";
import { notify } from "@/lib/utils/toast";
import { ReportesLoading } from "./loading";

export interface ReportesViewProps {
  initialSucursalId?: string | null;
}

export function ReportesView({ initialSucursalId }: ReportesViewProps) {
  const filters = useReportesFilters(initialSucursalId);
  const [isExporting, setIsExporting] = useState(false);

  const query = useReportesNegocio(filters.queryParams, !filters.rangeError);
  const reporte = query.data?.reporte;

  const isSubscriptionExpired = query.error instanceof ApiClientError && query.error.status === 402;
  if (query.isPending && !reporte && !filters.rangeError) {
    return <ReportesLoading />;
  }

  const handleExportCsv = async () => {
    if (filters.rangeError || isExporting) return;
    setIsExporting(true);
    try {
      await downloadReporteCsv(filters.queryParams);
      notify.success("Reporte CSV descargado correctamente.");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "No se pudo exportar el reporte.");
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") window.print();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {reporte && (
        <div className="reporte-print-header border-b border-border pb-4 mb-4">
          <h1 className="text-xl font-bricolage font-bold text-text-primary">{reporte.negocioNombre} — Reporte operativo</h1>
          <p className="text-xs font-mono text-text-secondary mt-1">
            Periodo: {reporte.periodo.fechaInicio} a {reporte.periodo.fechaFin} · {reporte.alcance.sucursalNombre} · Moneda: {reporte.moneda}
          </p>
        </div>
      )}

      <ReportesHeaderFilters
        rangoRapido={filters.rangoRapido}
        onRangoChange={filters.setRangoRapido}
        fechaInicio={filters.fechaInicio}
        fechaFin={filters.fechaFin}
        onFechaInicioChange={filters.setFechaInicio}
        onFechaFinChange={filters.setFechaFin}
        todayIso={filters.todayIso}
        rangeError={filters.rangeError}
        sucursalSeleccionada={filters.sucursalSeleccionada}
        onSucursalChange={filters.setSucursalSeleccionada}
        sucursales={filters.sucursales}
        isBranchLocked={filters.isBranchLocked}
        soloPropias={reporte?.alcance.soloPropias ?? filters.isProfessionalView}
        isExporting={isExporting}
        isRefreshing={query.isFetching && Boolean(reporte)}
        canExport={Boolean(reporte) && !filters.rangeError}
        onExportCsv={handleExportCsv}
        onPrint={handlePrint}
        periodoLabel={reporte ? `${reporte.periodo.fechaInicio} – ${reporte.periodo.fechaFin}` : undefined}
      />

      {isSubscriptionExpired ? (
        <div role="alert" className="p-6 rounded-2xl bg-surface border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-bricolage font-bold text-base text-text-primary">Suscripción inactiva</h2>
            <p className="text-sm text-text-secondary">
              Activa o renueva tu plan para consultar y exportar los reportes operativos de tu negocio.
            </p>
          </div>
          <Link href="/configuracion?tab=suscripcion">
            <Button variant="primary" size="sm">Gestionar suscripción</Button>
          </Link>
        </div>
      ) : query.isError ? (
        <div role="alert" className="p-6 rounded-2xl bg-surface border border-danger/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-bricolage font-bold text-base text-text-primary">No pudimos cargar los reportes</h2>
              <p className="text-xs text-text-secondary mt-0.5">
                {query.error instanceof Error ? query.error.message : "Ocurrió un error al consultar tus métricas."}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => query.refetch()} className="gap-1.5 shrink-0">
            <RefreshCw className="w-3.5 h-3.5" /><span>Reintentar</span>
          </Button>
        </div>
      ) : (
        <>
          <ReportesKpiGrid kpis={reporte?.kpis} moneda={reporte?.moneda ?? "MXN"} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <ReportesOcupacionChart
              data={reporte?.ocupacionPorSucursal ?? []}
              moneda={reporte?.moneda ?? "MXN"}
            />
            <ReportesServiciosChart
              data={reporte?.serviciosPopulares ?? []}
              moneda={reporte?.moneda ?? "MXN"}
            />
            <ReportesInasistenciasChart
              data={reporte?.inasistenciasSerie ?? []}
              kpis={reporte?.kpis}
              granularidad={reporte?.periodo.granularidad ?? "semanal"}
            />
          </div>

          <ReportesProfesionalesTable
            rows={reporte?.rendimientoProfesionales ?? []}
            moneda={reporte?.moneda ?? "MXN"}
            soloPropias={reporte?.alcance.soloPropias ?? filters.isProfessionalView}
          />
        </>
      )}
    </div>
  );
}
