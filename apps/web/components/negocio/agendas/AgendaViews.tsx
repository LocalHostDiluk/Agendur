"use client";

import { useState } from "react";
import { useDelayedSkeleton } from "@/lib/hooks/use-delayed-skeleton";
import { AgendaLoading } from "./AgendaLoading";
import { AgendaError } from "./AgendaError";
import { AgendaEmpty } from "./AgendaEmpty";
import { AgendaCronograma } from "./AgendaCronograma";
import { AgendaWeek } from "./AgendaWeek";
import { AgendaMonth } from "./AgendaMonth";
import type { Cita, Sucursal, Servicio, Profesional } from "@/lib/types";
import type { useAgendaUi } from "@/lib/hooks/use-agenda-ui";
import type { useAgendaDerived } from "@/lib/hooks/use-agenda-derived";

interface AgendaViewsProps {
  loadingCitas: boolean;
  errorCitas: boolean;
  refetchCitas: () => unknown;
  citas: Cita[];
  viewMode: ReturnType<typeof useAgendaUi>["viewMode"];
  weekDays: ReturnType<typeof useAgendaDerived>["weekDays"];
  monthDays: ReturnType<typeof useAgendaDerived>["monthDays"];
  citasByDay: Partial<Record<string, Cita[]>>;
  sucursales: Sucursal[];
  servicios: Servicio[];
  profesionales: Profesional[];
  sucursalById?: Map<string, Sucursal>;
  servicioById?: Map<string, Servicio>;
  profesionalById?: Map<string, Profesional>;
  todayStr: string;
  selectedDate: string;
  setSelectedDate: ReturnType<typeof useAgendaUi>["setSelectedDate"];
  setViewMode: ReturnType<typeof useAgendaUi>["setViewMode"];
  setSelectedCita: ReturnType<typeof useAgendaUi>["setSelectedCita"];
  onCreateCita: () => void;
}

export function AgendaViews(props: AgendaViewsProps) {
  const {
    loadingCitas, errorCitas, refetchCitas, citas, viewMode,
    weekDays, monthDays, citasByDay, sucursales, servicios, profesionales,
    sucursalById, servicioById, profesionalById,
    todayStr, selectedDate, setSelectedDate, setViewMode,
    setSelectedCita, onCreateCita,
  } = props;

  const [hasResolvedOnce, setHasResolvedOnce] = useState(() => !loadingCitas);
  if (!loadingCitas && !hasResolvedOnce) {
    setHasResolvedOnce(true);
  }
  const delayedSkeleton = useDelayedSkeleton(loadingCitas);
  const showSkeleton = hasResolvedOnce ? delayedSkeleton : loadingCitas;

  return (
    <div className="min-h-[320px] panel-grid-isolated">
      <AgendaLoading
        loadingCitas={showSkeleton}
        viewMode={viewMode}
        weekDays={weekDays}
      />
      <AgendaError
        loadingCitas={loadingCitas}
        errorCitas={errorCitas}
        refetchCitas={refetchCitas}
      />
      <AgendaEmpty
        loadingCitas={loadingCitas}
        errorCitas={errorCitas}
        citas={citas}
        onCreateCita={onCreateCita}
      />
      <AgendaCronograma
        loadingCitas={loadingCitas}
        errorCitas={errorCitas}
        citas={citas}
        viewMode={viewMode}
        sucursales={sucursales}
        servicios={servicios}
        profesionales={profesionales}
        sucursalById={sucursalById}
        servicioById={servicioById}
        profesionalById={profesionalById}
        setSelectedCita={setSelectedCita}
      />
      <AgendaWeek
        loadingCitas={loadingCitas}
        errorCitas={errorCitas}
        citas={citas}
        viewMode={viewMode}
        weekDays={weekDays}
        citasByDay={citasByDay}
        servicios={servicios}
        servicioById={servicioById}
        setSelectedCita={setSelectedCita}
      />
      <AgendaMonth
        loadingCitas={loadingCitas}
        errorCitas={errorCitas}
        citas={citas}
        viewMode={viewMode}
        monthDays={monthDays}
        citasByDay={citasByDay}
        todayStr={todayStr}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        setViewMode={setViewMode}
      />
    </div>
  );
}
