"use client";

import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";
import { useCatalogo } from "@/lib/hooks/use-catalogo";
import { groupHorariosByDayPeriod, useDisponibilidad } from "@/lib/hooks/use-disponibilidad";
import { useBookingWizard } from "@/lib/hooks/use-booking-wizard";
import { useBookingForm } from "@/lib/hooks/use-booking-form";
import { PortalSkeletons } from "./PortalSkeletons";
import { BookingMobileHeader } from "./BookingMobileHeader";
import { BookingSummarySidebar } from "./BookingSummarySidebar";
import { BookingStepper } from "./BookingStepper";
import { BookingHiddenInputs } from "./BookingHiddenInputs";
import { BookingMobileBar } from "./BookingMobileBar";
import { BookingStepSucursal } from "./BookingStepSucursal";
import { BookingStepFecha } from "./BookingStepFecha";
import { BookingStepServicio } from "./BookingStepServicio";
import { BookingStepHora } from "./BookingStepHora";
import { BookingStepDatos } from "./BookingStepDatos";
import { BookingFidelidadSection } from "./BookingFidelidadSection";

const BusinessNotFound = dynamic(() => import("@/components/errors/BusinessNotFound").then((m) => m.BusinessNotFound), { ssr: false });
const BookingConfirmation = dynamic(() => import("./BookingConfirmation").then((m) => m.BookingConfirmation), { ssr: false });

const PORTAL_SHELL =
  "min-h-screen bg-[var(--paper,#F3EEDF)] text-[#211A26] [--surface:#FFFFFF] [--surface-alt:#F0ECE0] [--border:#E7E1D3] [--text-primary:#211A26] [--text-secondary:#6B6355] [--text-muted:#736A5A] [--grape:#6E49A6] [--grape-soft:rgba(110,73,166,0.12)] flex flex-col lg:flex-row";

export function BookingPortal({ negocioSlug, fidelidadToken }: { negocioSlug: string; fidelidadToken?: string | null }) {
  const catalogo = useCatalogo(negocioSlug);
  const data = catalogo.data?.data;
  const { negocio, sucursales = [], servicios = [], profesionales: todosProfesionales = [] } = data ?? {};
  const isMultiBranch = sucursales.length > 1;
  const {
    setCurrentStepKey, selectedSucursalId, fecha, setFecha, servicioId, profesionalId, setProfesionalId,
    hora, setHora, notice, activeStepKey, canAdvance, currentStepIndex, currentStepTitle,
    stepsList, handleSelectSucursal, handleSelectFecha, handleSelectServicio,
    handleNextStep, handlePrevStep, handleGoToStep,
  } = useBookingWizard({ isMultiBranch });

  const sucursalActiva = sucursales.find((s) => s.id === selectedSucursalId) || (sucursales.length === 1 ? sucursales[0] : undefined);
  const servicioActivo = servicios.find((s) => s.id === servicioId);
  const profesionalesDisponibles = todosProfesionales.filter((p) =>
    p.sucursal_id === sucursalActiva?.id && (!servicioActivo || (p.serviciosIds ?? []).includes(servicioActivo.id)),
  );
  const profesionalActivo = profesionalesDisponibles.find((p) => p.id === profesionalId);
  const shouldQueryDisponibilidad = activeStepKey === "servicio" || activeStepKey === "hora" || activeStepKey === "datos";
  const disponibilidad = useDisponibilidad(
    shouldQueryDisponibilidad
      ? { sucursalId: sucursalActiva?.id, servicioId: servicioActivo?.id, profesionalId: profesionalActivo?.id, fecha: fecha || undefined, priority: activeStepKey === "servicio" ? "low" : "auto" }
      : {},
  );

  const horarios = disponibilidad.data?.horarios ?? [];
  const disponiblesPorHora = (disponibilidad.data as { disponiblesPorHora?: Record<string, string[]> } | undefined)?.disponiblesPorHora;
  const horaDisponible = horarios.includes(hora) ? hora : "";
  const { slotsManana, slotsTarde, slotsNoche } = groupHorariosByDayPeriod(horarios);
  const isSucursalValid = Boolean(sucursalActiva?.id && sucursalActiva.activa !== false);
  const isFechaValid = Boolean(fecha); const isServicioValid = Boolean(servicioActivo?.id); const isHoraValid = Boolean(horaDisponible);

  const form = useBookingForm({
    negocio, sucursalActiva, servicioActivo, profesionalActivo, profesionalesDisponibles, disponiblesPorHora, fecha, horaDisponible,
    onSlotConflict: async () => { setHora(""); await disponibilidad.refetch(); setCurrentStepKey("hora"); },
  });

  if (catalogo.isPending) return <PortalSkeletons />;
  if (catalogo.isError || !negocio) return <BusinessNotFound />;
  if (form.cita) {
    return (
      <BookingConfirmation
        negocio={negocio} sucursalActiva={sucursalActiva} servicioActivo={servicioActivo} profesionalActivo={profesionalActivo}
        cita={form.cita} horaDisponible={horaDisponible} nombre={form.nombre} apellido={form.apellido}
        showCancelInfo={form.showCancelInfo} setShowCancelInfo={form.setShowCancelInfo}
      />
    );
  }

  return (
    <div className={PORTAL_SHELL} style={{ colorScheme: "light" }}>
      <BookingMobileHeader negocio={negocio} />
      <BookingSummarySidebar negocio={negocio} sucursalActiva={sucursalActiva} fecha={fecha} servicioActivo={servicioActivo} horaDisponible={horaDisponible} profesionalActivo={profesionalActivo} activeStepKey={activeStepKey} />
      <main className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-12 pb-24 lg:pb-12 overflow-y-auto">
        <div className="max-w-[560px] w-full mx-auto">
          {sucursales.length === 0 ? (
            <div role="status" className="p-8 text-center border border-dashed border-border rounded-2xl bg-surface space-y-2 my-8">
              <h2 className="font-bricolage text-xl font-bold text-text-primary">Sin sucursales disponibles para reservar</h2>
              <p className="text-sm text-text-secondary">Este negocio no tiene sucursales habilitadas para reservas en línea en este momento.</p>
            </div>
          ) : (
            <>
              <BookingStepper stepsList={stepsList} currentStepIndex={currentStepIndex} handleGoToStep={handleGoToStep} />
              {notice && (
                <div role="status" aria-live="polite" className="mb-4 p-3 rounded-xl bg-grape/10 border border-grape/20 text-xs font-sans text-grape flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" /><span>{notice}</span>
                </div>
              )}
              <form id="wizard-reserva-form" onSubmit={form.handleBooking} className="space-y-6">
                <BookingHiddenInputs
                  sucursalActiva={sucursalActiva} handleSelectSucursal={handleSelectSucursal} sucursales={sucursales}
                  fecha={fecha} handleSelectFecha={handleSelectFecha} servicioId={servicioId} handleSelectServicio={handleSelectServicio}
                  servicios={servicios} moneda={negocio.moneda_principal} profesionalId={profesionalId}
                  onSelectProfesional={(id) => { setProfesionalId(id); setHora(""); }} profesionalesDisponibles={profesionalesDisponibles}
                  horaDisponible={horaDisponible} setHora={setHora} horarios={horarios}
                />
                <BookingStepSucursal
                  isMultiBranch={isMultiBranch} activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} sucursales={sucursales}
                  sucursalActiva={sucursalActiva} isSucursalValid={isSucursalValid} handleSelectSucursal={handleSelectSucursal} handleNextStep={handleNextStep}
                />
                <BookingStepFecha
                  activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} fecha={fecha} handleSelectFecha={handleSelectFecha}
                  timeZone={sucursalActiva?.zona_horaria || negocio.zona_horaria} accentColor="var(--grape)"
                  isMultiBranch={isMultiBranch} handlePrevStep={handlePrevStep} isFechaValid={isFechaValid} handleNextStep={handleNextStep}
                />
                <BookingStepServicio
                  activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} fecha={fecha} servicios={servicios}
                  servicioActivo={servicioActivo} moneda={negocio.moneda_principal} sucursalActiva={sucursalActiva}
                  isFetchingDisponibilidad={disponibilidad.isFetching} horarios={horarios} handleSelectServicio={handleSelectServicio}
                  setFecha={setFecha} setHora={setHora} setCurrentStepKey={setCurrentStepKey} handlePrevStep={handlePrevStep}
                  isServicioValid={isServicioValid} handleNextStep={handleNextStep}
                />
                <BookingStepHora
                  activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} fecha={fecha} profesionalId={profesionalId}
                  setProfesionalId={setProfesionalId} setHora={setHora} profesionalesDisponibles={profesionalesDisponibles}
                  isFetchingDisponibilidad={disponibilidad.isFetching} horarios={horarios} slotsManana={slotsManana} slotsTarde={slotsTarde}
                  slotsNoche={slotsNoche} horaDisponible={horaDisponible} handlePrevStep={handlePrevStep} isHoraValid={isHoraValid} handleNextStep={handleNextStep}
                />
                <BookingStepDatos
                  activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} nombre={form.nombre} setNombre={form.setNombre}
                  apellido={form.apellido} setApellido={form.setApellido} telefono={form.telefono} setTelefono={form.setTelefono}
                  email={form.email} setEmail={form.setEmail} notas={form.notas} setNotas={form.setNotas}
                  privacidad={form.privacidad} setPrivacidad={form.setPrivacidad} cancelacion={form.cancelacion}
                  setCancelacion={form.setCancelacion} negocio={negocio} error={form.error}
                  isReservaPending={form.reserva.isPending} isDatosValid={form.isDatosValid} handlePrevStep={handlePrevStep}
                />
              </form>
            </>
          )}
          <BookingFidelidadSection slug={negocioSlug} initialToken={fidelidadToken ?? null} />
        </div>
      </main>
      {sucursales.length > 0 && (
        <BookingMobileBar servicioActivo={servicioActivo} fecha={fecha} horaDisponible={horaDisponible} activeStepKey={activeStepKey} isReservaPending={form.reserva.isPending} isDatosValid={form.isDatosValid} canAdvance={canAdvance} handleNextStep={handleNextStep} />
      )}
    </div>
  );
}
