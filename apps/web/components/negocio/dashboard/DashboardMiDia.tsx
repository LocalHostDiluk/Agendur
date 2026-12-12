"use client";

import { useState } from "react";
import { CitaDetailDrawer } from "@/components/negocio/modales/CitaDetailDrawer";
import { useMiDia } from "@/lib/hooks/use-mi-dia";
import type { CitasFiltros } from "@/lib/hooks/use-negocio-citas";
import type { Cita } from "@/lib/types";
import { DashboardMiDiaHeader } from "./DashboardMiDiaHeader";
import { DashboardMiDiaFoco } from "./DashboardMiDiaFoco";
import { DashboardMiDiaTimeline } from "./DashboardMiDiaTimeline";
import { DashboardMiDiaProximos } from "./DashboardMiDiaProximos";
import { DashboardMiDiaHorario } from "./DashboardMiDiaHorario";

interface DashboardMiDiaProps {
  initialCitasFiltros?: CitasFiltros;
}

/** Inicio del profesional: su día de trabajo, no un recorte del panel de administración. */
export function DashboardMiDia({ initialCitasFiltros }: DashboardMiDiaProps) {
  const dia = useMiDia(initialCitasFiltros);
  const [abierta, setAbierta] = useState<Cita | null>(null);
  const nombreServicio = (cita: Cita) =>
    dia.servicios.find((s) => s.id === (cita.servicio_id ?? cita.servicioId))?.nombre ?? "Servicio";
  const nombreSede = (cita: Cita) =>
    dia.sucursales.length > 1
      ? dia.sucursales.find((s) => s.id === (cita.sucursal_id ?? cita.sucursalId))?.nombre
      : undefined;
  const etiquetas = { nombreServicio, nombreSede, onAbrir: setAbierta };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <DashboardMiDiaHeader
        nombre={dia.nombre} negocioNombre={dia.negocioNombre} hoy={dia.hoy} ahora={dia.ahora}
        totalHoy={dia.resumen.citasHoy.length} porAtender={dia.resumen.porAtender} completadas={dia.resumen.completadas}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6 min-w-0">
          <DashboardMiDiaFoco
            enCurso={dia.resumen.enCurso} siguiente={dia.resumen.siguiente ?? dia.resumen.proximos[0]?.citas[0] ?? null}
            hoy={dia.hoy} ahora={dia.ahora} isLoading={dia.citasLoading} {...etiquetas}
          />
          <DashboardMiDiaTimeline
            citas={dia.resumen.citasHoy} enCursoId={dia.resumen.enCurso?.id} ahora={dia.ahora}
            isLoading={dia.citasLoading} isError={dia.citasError} onRetry={() => void dia.refetchCitas()} {...etiquetas}
          />
        </div>
        <aside className="space-y-6 min-w-0" aria-label="Tu semana">
          <DashboardMiDiaProximos grupos={dia.resumen.proximos} hoy={dia.hoy} {...etiquetas} />
          <DashboardMiDiaHorario horarios={dia.horarios} isLoading={dia.horarioLoading} hoy={dia.hoy} />
        </aside>
      </div>
      <CitaDetailDrawer
        isOpen={abierta !== null} onClose={() => setAbierta(null)} cita={abierta}
        sucursales={dia.sucursales} servicios={dia.servicios} profesionales={dia.profesionales}
      />
    </div>
  );
}
