"use client";

import { ReportesHeaderFilters } from "@/components/negocio/reportes/ReportesHeaderFilters";
import { ReportesKpiGrid } from "@/components/negocio/reportes/ReportesKpiGrid";
import { ReportesOcupacionChart } from "@/components/negocio/reportes/ReportesOcupacionChart";
import { ReportesServiciosChart } from "@/components/negocio/reportes/ReportesServiciosChart";
import { ReportesInasistenciasChart } from "@/components/negocio/reportes/ReportesInasistenciasChart";
import { useReportesFilters } from "@/lib/hooks/use-reportes-filters";

export function ReportesView() {
  const {
    rangoRapido,
    setRangoRapido,
    sucursalSeleccionada,
    setSucursalSeleccionada,
    sucursales,
  } = useReportesFilters();

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <ReportesHeaderFilters
        rangoRapido={rangoRapido}
        onRangoChange={setRangoRapido}
        sucursalSeleccionada={sucursalSeleccionada}
        onSucursalChange={setSucursalSeleccionada}
        sucursales={sucursales}
      />

      <ReportesKpiGrid />

      {/* 3 Gráficas Recharts estilizadas con tokens Agendur (§6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ReportesOcupacionChart />
        <ReportesServiciosChart />
        <ReportesInasistenciasChart />
      </div>
    </div>
  );
}
