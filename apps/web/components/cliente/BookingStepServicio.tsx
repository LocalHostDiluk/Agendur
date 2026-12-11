"use client";

import { useEffect, useRef } from "react";
import { Clock, Sparkles, ArrowLeft, ArrowRight } from "lucide-react";
import type { Servicio, Sucursal } from "@/lib/types";
import type { StepKey } from "@/lib/hooks/use-booking-wizard";
import { formatDateChipLabel, formatDateReadable, formatDateShort, getNext3Days } from "@/lib/utils/booking-date";
import { PortalServicesSkeleton } from "./PortalStepSkeletons";

export interface BookingStepServicioProps {
  activeStepKey: string;
  currentStepTitle: string;
  fecha: string;
  servicios: Servicio[];
  servicioActivo?: Servicio;
  moneda: string;
  sucursalActiva?: Sucursal;
  isFetchingDisponibilidad?: boolean;
  horarios: string[];
  proximasFechasDisponibles?: string[];
  handleSelectServicio: (id: string) => void;
  setFecha: (fecha: string) => void;
  setHora: (hora: string) => void;
  setCurrentStepKey: (step: StepKey) => void;
  handlePrevStep: () => void;
  isServicioValid: boolean;
  handleNextStep: () => void;
  missingHint?: string;
}

export function BookingStepServicio(props: BookingStepServicioProps) {
  const {
    activeStepKey, currentStepTitle, fecha, servicios, servicioActivo,
    moneda, sucursalActiva, isFetchingDisponibilidad, horarios, proximasFechasDisponibles,
    handleSelectServicio, setFecha, setHora, setCurrentStepKey,
    handlePrevStep, isServicioValid, handleNextStep, missingHint,
  } = props;
  const pendingNextDayRef = useRef<string | null>(null);

  useEffect(() => {
    if (activeStepKey !== "servicio" || !pendingNextDayRef.current || pendingNextDayRef.current !== fecha || isFetchingDisponibilidad) {
      return;
    }
    pendingNextDayRef.current = null;
    if (horarios.length > 0) setCurrentStepKey("hora");
  }, [activeStepKey, fecha, isFetchingDisponibilidad, horarios.length, setCurrentStepKey]);

  const suggestedChips = proximasFechasDisponibles !== undefined
    ? proximasFechasDisponibles.map((dateStr) => ({ dateStr, label: formatDateChipLabel(dateStr) }))
    : getNext3Days(fecha);

  return (
    <div id="paso-servicio" style={{ display: activeStepKey === "servicio" ? "block" : "none" }} className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h2 tabIndex={-1} data-step-heading="servicio" className="font-bricolage text-2xl font-bold text-text-primary focus:outline-none">
          {currentStepTitle}
        </h2>
        <p className="text-xs text-text-secondary mt-1">
          Disponibles el {fecha ? formatDateReadable(fecha) : "día seleccionado"}
        </p>
      </div>

      {servicios.length === 0 ? (
        <div className="p-6 text-center border border-dashed border-border rounded-2xl bg-surface">
          <p className="text-sm text-text-secondary">Este negocio aún no tiene servicios disponibles para reservar en línea.</p>
          {sucursalActiva?.telefono && (
            <p className="text-xs text-text-muted mt-2">
              Comunícate al <a href={`tel:${sucursalActiva.telefono}`} className="text-[var(--portal-accent,#6E49A6)] underline">{sucursalActiva.telefono}</a>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {servicios.map((s) => {
            const isSelected = s.id === servicioActivo?.id;
            return (
              <button
                key={s.id} id={`reserva-servicio-${s.id}`} data-servicio-id={s.id} type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectServicio(s.id)}
                className={`w-full min-h-[56px] text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)] ${
                  isSelected
                    ? "border-2 border-[var(--portal-accent,#6E49A6)] bg-[var(--portal-accent-soft,rgba(110,73,166,0.12))] shadow-sm"
                    : "border-border bg-surface hover:bg-surface-alt"
                }`}
              >
                <div className="flex-1">
                  <h3 className="font-sans text-base font-semibold text-text-primary">{s.nombre}</h3>
                  {s.descripcion && <p className="font-sans text-sm text-text-secondary line-clamp-2 mt-1">{s.descripcion}</p>}
                  <div className="flex items-center gap-1.5 text-xs text-text-muted mt-2">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{s.duracion_minutos} min</span>
                  </div>
                </div>
                <div className="font-mono text-base font-bold text-[var(--portal-accent,#6E49A6)] shrink-0 text-right">${s.precio} {moneda}</div>
              </button>
            );
          })}
        </div>
      )}

      {servicioActivo && fecha && isFetchingDisponibilidad && <PortalServicesSkeleton />}

      {servicioActivo && fecha && !isFetchingDisponibilidad && horarios.length === 0 && (
        <div role="status" className="p-4 rounded-xl bg-flame/10 border border-flame/20 space-y-2">
          <p className="text-sm font-semibold text-text-primary">No hay horarios para este servicio el {formatDateShort(fecha)}</p>
          {suggestedChips.length > 0 ? (
            <>
              <p className="text-xs text-text-secondary">Próximos días con disponibilidad:</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {suggestedChips.map((chip) => (
                  <button
                    key={chip.dateStr} type="button"
                    onClick={() => { pendingNextDayRef.current = chip.dateStr; setFecha(chip.dateStr); setHora(""); }}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-surface border border-flame/30 text-xs font-medium text-text-primary hover:bg-surface-alt transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-flame" aria-hidden="true" />
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-text-secondary">Elige otra fecha en el calendario o selecciona otro servicio.</p>
          )}
        </div>
      )}

      <div className="hidden lg:flex pt-4 items-center justify-between gap-3">
        <button type="button" onClick={handlePrevStep} className="min-h-[44px] px-4 py-2.5 rounded-xl border border-border text-text-secondary hover:text-text-primary text-sm font-medium transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /><span>Atrás</span>
        </button>
        <div className="flex items-center gap-3">
          {!isServicioValid && missingHint && <span className="text-xs text-text-muted">{missingHint}</span>}
          <button type="button" disabled={!isServicioValid} onClick={handleNextStep} className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--portal-accent,#6E49A6)] text-white font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 cursor-pointer flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]">
            <span>Continuar</span><ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
