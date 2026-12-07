"use client";

import { useCallback } from "react";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import { useSucursales, useServicios, useProfesionales } from "@/lib/hooks/use-negocio-queries";
import { useCitasNegocio } from "@/lib/hooks/use-negocio-citas";
import { useAgendaUi } from "@/lib/hooks/use-agenda-ui";
import { useAgendaRange } from "@/lib/hooks/use-agenda-range";
import { useAgendaDerived } from "@/lib/hooks/use-agenda-derived";
import { useCitasRealtime } from "@/lib/hooks/use-citas-realtime";
import { AgendaHeader, AgendaControls, AgendaViews } from "@/components/negocio/agendas";
import type { Cita, Profesional, Servicio, Sucursal } from "@/lib/types";

const CitaDetailDrawer = dynamic(() => import("@/components/negocio/modales/CitaDetailDrawer").then((m) => m.CitaDetailDrawer), { ssr: false });
const ModalNuevaCitaManual = dynamic(() => import("@/components/negocio/modales/ModalNuevaCitaManual").then((m) => m.ModalNuevaCitaManual), { ssr: false });
const EMPTY_SUCURSALES: Sucursal[] = [];
const EMPTY_SERVICIOS: Servicio[] = [];
const EMPTY_PROFESIONALES: Profesional[] = [];

export default function AgendasView({ initialDate }: { initialDate?: string } = {}) {
  const queryClient = useQueryClient();
  const { data: auth } = useAuthMe();
  useCitasRealtime(auth?.negocio?.id);
  const ui = useAgendaUi(auth?.negocio?.zona_horaria, initialDate);
  const { data: sucursalesData } = useSucursales();
  const { data: serviciosData } = useServicios();
  const { data: profData } = useProfesionales();

  const sucursales = sucursalesData?.sucursales ?? EMPTY_SUCURSALES;
  const servicios = serviciosData?.servicios ?? EMPTY_SERVICIOS;
  const slug = auth?.negocio?.slug;
  const catalogoFallback = !profData?.profesionales && slug
    ? queryClient.getQueryData<{ data?: { profesionales?: Profesional[] } }>(["cliente", "catalogo", slug])
    : undefined;
  const profesionales = profData?.profesionales ?? catalogoFallback?.data?.profesionales ?? EMPTY_PROFESIONALES;

  const range = useAgendaRange({
    selectedDate: ui.selectedDate, viewMode: ui.viewMode,
    filterSucursal: ui.filterSucursal, filterEstado: ui.filterEstado,
  });
  const { data: citasData, isLoading: loadingCitas, isError: errorCitas, refetch: refetchCitas } = useCitasNegocio(range.filtrosQuery);
  const derived = useAgendaDerived({
    citasData, filterProfesional: ui.filterProfesional, mondayYMD: range.mondayYMD,
    todayStr: ui.todayStr, selectedDate: ui.selectedDate, sucursales, servicios, profesionales,
  });

  const { setIsManualModalOpen, setSelectedCita } = ui;
  const handleOpenManualModal = useCallback(() => setIsManualModalOpen(true), [setIsManualModalOpen]);
  const handleCloseManualModal = useCallback(() => setIsManualModalOpen(false), [setIsManualModalOpen]);
  const handleCloseDrawer = useCallback(() => setSelectedCita(null), [setSelectedCita]);
  const handleCitaUpdated = useCallback(
    (updatedCita: Cita) => setSelectedCita((prev) => (prev?.id === updatedCita.id ? updatedCita : prev)),
    [setSelectedCita],
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <AgendaHeader onCreateCita={handleOpenManualModal} />
      <AgendaControls
        selectedDate={ui.selectedDate} todayStr={ui.todayStr} mondayYMD={range.mondayYMD} sundayYMD={range.sundayYMD}
        viewMode={ui.viewMode} setSelectedDate={ui.setSelectedDate} setViewMode={ui.setViewMode}
        handleToday={ui.handleToday} handlePrev={ui.handlePrev} handleNext={ui.handleNext}
        sucursales={sucursales} profesionales={profesionales} filterSucursal={ui.filterSucursal}
        filterProfesional={ui.filterProfesional} filterEstado={ui.filterEstado} setFilterSucursal={ui.setFilterSucursal}
        setFilterProfesional={ui.setFilterProfesional} setFilterEstado={ui.setFilterEstado}
      />
      <AgendaViews
        loadingCitas={loadingCitas} errorCitas={errorCitas} refetchCitas={refetchCitas} citas={derived.citas}
        viewMode={ui.viewMode} weekDays={derived.weekDays} monthDays={derived.monthDays} citasByDay={derived.citasByDay}
        sucursales={sucursales} servicios={servicios} profesionales={profesionales} sucursalById={derived.sucursalById}
        servicioById={derived.servicioById} profesionalById={derived.profesionalById} todayStr={ui.todayStr}
        selectedDate={ui.selectedDate} setSelectedDate={ui.setSelectedDate} setViewMode={ui.setViewMode}
        setSelectedCita={setSelectedCita} onCreateCita={handleOpenManualModal}
      />
      {Boolean(ui.selectedCita) && (
        <CitaDetailDrawer
          isOpen onClose={handleCloseDrawer} cita={ui.selectedCita}
          sucursales={sucursales} servicios={servicios} profesionales={profesionales} onCitaUpdated={handleCitaUpdated}
        />
      )}
      {ui.isManualModalOpen && (
        <ModalNuevaCitaManual
          isOpen onClose={handleCloseManualModal} initialFecha={ui.selectedDate} sucursales={sucursales} servicios={servicios}
        />
      )}
    </div>
  );
}
