"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useCatalogo } from "@/lib/hooks/use-catalogo";
import { groupHorariosByDayPeriod, useDisponibilidad } from "@/lib/hooks/use-disponibilidad";
import { useBookingWizard } from "@/lib/hooks/use-booking-wizard";
import { useBookingForm } from "@/lib/hooks/use-booking-form";
import { useSlotPresence } from "@/lib/hooks/use-slot-presence";
import { getPortalAccentStyle } from "@/lib/utils/portal-accents";
import { buildScheduleDateGuard, focusFirstInvalidControl } from "@/lib/utils/booking-wizard";
import { PortalSkeletons } from "./PortalSkeletons";
import { BookingMobileHeader } from "./BookingMobileHeader";
import { BookingSummarySidebar } from "./BookingSummarySidebar";
import { BookingStepper } from "./BookingStepper";
import { BookingHiddenInputs } from "./BookingHiddenInputs";
import { BookingMobileBar } from "./BookingMobileBar";
import { BookingUnavailableState } from "./BookingUnavailableState";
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
  const { negocio, sucursales = [], servicios: todosServicios = [], profesionales: todosProfesionales = [] } = data ?? {};
  const isMultiBranch = sucursales.length > 1;
  const [conflictNotice, setConflictNotice] = useState("");
  const {
    setCurrentStepKey, selectedSucursalId, fecha, setFecha, servicioId, profesionalId, setProfesionalId,
    hora, setHora, notice, activeStepKey, canAdvance, missingHint, currentStepIndex, currentStepTitle,
    stepsList, handleSelectSucursal, handleSelectFecha, handleSelectServicio,
    handleNextStep, handlePrevStep, handleGoToStep,
  } = useBookingWizard({ isMultiBranch });

  const sucursalActiva = sucursales.find((s) => s.id === selectedSucursalId) || (sucursales.length === 1 ? sucursales[0] : undefined);
  const servicios = todosServicios.filter((s) => todosProfesionales.some((p) => p.sucursal_id === sucursalActiva?.id && (p.serviciosIds ?? []).includes(s.id)));
  const servicioActivo = servicios.find((s) => s.id === servicioId);
  const profesionalesDisponibles = todosProfesionales.filter((p) =>
    p.sucursal_id === sucursalActiva?.id && (!servicioActivo || (p.serviciosIds ?? []).includes(servicioActivo.id)),
  );
  const profesionalActivo = profesionalesDisponibles.find((p) => p.id === profesionalId);
  const shouldQueryDisp = activeStepKey === "servicio" || activeStepKey === "hora" || activeStepKey === "datos";
  const disponibilidad = useDisponibilidad(
    shouldQueryDisp
      ? {
          sucursalId: sucursalActiva?.id, servicioId: servicioActivo?.id, profesionalId: profesionalActivo?.id,
          fecha: fecha || undefined, priority: activeStepKey === "servicio" ? "low" : "auto", incluirSugerencias: activeStepKey === "servicio",
        }
      : {},
  );

  const horarios = disponibilidad.data?.horarios ?? [], horaDisponible = horarios.includes(hora) ? hora : "";
  const { slotsManana, slotsTarde, slotsNoche } = groupHorariosByDayPeriod(horarios);
  const isSucursalValid = Boolean(sucursalActiva?.id && sucursalActiva.activa !== false);
  const isFechaValid = Boolean(fecha);
  const isServicioValid = Boolean(servicioActivo?.id) && !disponibilidad.isFetching && horarios.length > 0;
  const isHoraValid = Boolean(horaDisponible);
  const effectiveCanAdvance = activeStepKey === "servicio" ? isServicioValid : activeStepKey === "hora" ? isHoraValid : canAdvance;
  const { occupiedSlots } = useSlotPresence({ enabled: activeStepKey === "hora", sucursalId: sucursalActiva?.id, fecha, selectedSlot: horaDisponible });
  const isDateDisabledBySchedule = sucursalActiva?.id
    ? buildScheduleDateGuard(data?.diasLaborablesPorSucursal?.[sucursalActiva.id], data?.fechasCerradasPorSucursal?.[sucursalActiva.id])
    : undefined;

  const form = useBookingForm({
    negocio, sucursalActiva, servicioActivo, profesionalActivo, profesionalesDisponibles,
    disponiblesPorHora: disponibilidad.data?.disponiblesPorHora, fecha, horaDisponible,
    onSlotConflict: async () => {
      setHora("");
      setConflictNotice("Ese horario acaba de ocuparse. Por favor elige otro horario disponible.");
      await disponibilidad.refetch();
      setCurrentStepKey("hora");
    },
  });

  if (catalogo.isPending) return <PortalSkeletons />;
  if (catalogo.isError || !negocio) return <BusinessNotFound />;
  if (form.cita) {
    return (
      <BookingConfirmation
        negocio={negocio} sucursalActiva={sucursalActiva} servicioActivo={servicioActivo} profesionalActivo={profesionalActivo}
        cita={form.cita} horaDisponible={horaDisponible} nombre={form.nombre} apellido={form.apellido}
        gestionToken={form.gestionToken} showCancelInfo={form.showCancelInfo} setShowCancelInfo={form.setShowCancelInfo}
      />
    );
  }

  const showUnavailable = sucursales.length === 0 || data?.reservasHabilitadas === false;
  const selectHora = (h: string) => { setConflictNotice(""); setHora(h); };

  return (
    <div className={PORTAL_SHELL} style={getPortalAccentStyle(negocio.portal_color_acento)}>
      <BookingMobileHeader negocio={negocio} />
      <BookingSummarySidebar negocio={negocio} sucursalActiva={sucursalActiva} fecha={fecha} servicioActivo={servicioActivo} horaDisponible={horaDisponible} profesionalActivo={profesionalActivo} activeStepKey={activeStepKey} />
      <main className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-12 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-12 overflow-y-auto scroll-pt-20">
        <div className="max-w-[560px] w-full mx-auto">
          {showUnavailable ? (
            <BookingUnavailableState mode={sucursales.length === 0 ? "no-branches" : "paused"} negocio={negocio} telefonoContacto={sucursales[0]?.telefono} />
          ) : (
            <>
              <BookingStepper stepsList={stepsList} currentStepIndex={currentStepIndex} handleGoToStep={handleGoToStep} />
              {notice && (
                <div role="status" aria-live="polite" className="mb-4 p-3 rounded-xl bg-[var(--portal-accent-soft,rgba(110,73,166,0.12))] border border-[var(--portal-accent,#6E49A6)]/25 text-xs font-sans text-[var(--portal-accent,#6E49A6)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" /><span>{notice}</span>
                </div>
              )}
              <form
                id="wizard-reserva-form"
                onInvalidCapture={(e) => { focusFirstInvalidControl(e.currentTarget); }}
                onSubmit={(e) => { if (!e.currentTarget.checkValidity()) { e.preventDefault(); focusFirstInvalidControl(e.currentTarget); return; } return form.handleBooking(e); }}
                className="space-y-6"
              >
                <BookingHiddenInputs
                  sucursalActiva={sucursalActiva} handleSelectSucursal={handleSelectSucursal} sucursales={sucursales}
                  fecha={fecha} handleSelectFecha={handleSelectFecha} servicioId={servicioId} handleSelectServicio={handleSelectServicio}
                  servicios={servicios} moneda={negocio.moneda_principal} profesionalId={profesionalId}
                  onSelectProfesional={(id) => { setProfesionalId(id); setHora(""); }} profesionalesDisponibles={profesionalesDisponibles}
                  horaDisponible={horaDisponible} setHora={selectHora} horarios={horarios}
                />
                <BookingStepSucursal isMultiBranch={isMultiBranch} activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} sucursales={sucursales} sucursalActiva={sucursalActiva} isSucursalValid={isSucursalValid} handleSelectSucursal={handleSelectSucursal} handleNextStep={handleNextStep} missingHint={missingHint} />
                <BookingStepFecha activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} fecha={fecha} handleSelectFecha={handleSelectFecha} timeZone={sucursalActiva?.zona_horaria || negocio.zona_horaria} isMultiBranch={isMultiBranch} handlePrevStep={handlePrevStep} isFechaValid={isFechaValid} handleNextStep={handleNextStep} isDateDisabledBySchedule={isDateDisabledBySchedule} missingHint={missingHint} maxDias={negocio.anticipacion_maxima_dias ?? undefined} />
                <BookingStepServicio activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} fecha={fecha} servicios={servicios} servicioActivo={servicioActivo} moneda={negocio.moneda_principal} sucursalActiva={sucursalActiva} isFetchingDisponibilidad={disponibilidad.isFetching} horarios={horarios} proximasFechasDisponibles={disponibilidad.data?.proximasFechasDisponibles} handleSelectServicio={handleSelectServicio} setFecha={setFecha} setHora={setHora} setCurrentStepKey={setCurrentStepKey} handlePrevStep={handlePrevStep} isServicioValid={isServicioValid} handleNextStep={handleNextStep} missingHint={missingHint} />
                <BookingStepHora activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} fecha={fecha} profesionalId={profesionalId} setProfesionalId={setProfesionalId} setHora={selectHora} profesionalesDisponibles={profesionalesDisponibles} isFetchingDisponibilidad={disponibilidad.isFetching} horarios={horarios} slotsManana={slotsManana} slotsTarde={slotsTarde} slotsNoche={slotsNoche} horaDisponible={horaDisponible} occupiedSlots={occupiedSlots} conflictNotice={conflictNotice} handlePrevStep={handlePrevStep} isHoraValid={isHoraValid} handleNextStep={handleNextStep} missingHint={missingHint} />
                <BookingStepDatos activeStepKey={activeStepKey} currentStepTitle={currentStepTitle} nombre={form.nombre} setNombre={form.setNombre} apellido={form.apellido} setApellido={form.setApellido} telefono={form.telefono} setTelefono={form.setTelefono} email={form.email} setEmail={form.setEmail} notas={form.notas} setNotas={form.setNotas} privacidad={form.privacidad} setPrivacidad={form.setPrivacidad} cancelacion={form.cancelacion} setCancelacion={form.setCancelacion} negocio={negocio} error={form.error} servicioActivo={servicioActivo} pagarTotal={form.pagarTotal} setPagarTotal={form.setPagarTotal} isReservaPending={form.reserva.isPending} isDatosValid={form.isDatosValid} handlePrevStep={handlePrevStep} turnstileResetKey={form.turnstileResetKey} onVerifyTurnstile={form.setTurnstileToken} onExpireTurnstile={() => form.setTurnstileToken("")} />
              </form>
            </>
          )}
          <BookingFidelidadSection slug={negocioSlug} initialToken={fidelidadToken ?? null} />
        </div>
      </main>
      {!showUnavailable && (
        <BookingMobileBar
          servicioActivo={servicioActivo} fecha={fecha} horaDisponible={horaDisponible} activeStepKey={activeStepKey}
          isReservaPending={form.reserva.isPending} isDatosValid={form.isDatosValid} canAdvance={effectiveCanAdvance}
          handleNextStep={handleNextStep} canGoBack={currentStepIndex > 0} onPrevStep={handlePrevStep} missingHint={missingHint}
        />
      )}
    </div>
  );
}
