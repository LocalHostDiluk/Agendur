"use client";

import { AlertTriangle, ArrowLeft, ArrowRight, Moon, Sun, Sunrise } from "lucide-react";
import { BookingTimeSlotGroup } from "./BookingTimeSlotGroup";
import { PortalHoursSkeleton } from "./PortalStepSkeletons";
import { formatDateReadable } from "@/lib/utils/booking-date";
import type { Profesional } from "@/lib/types";

export interface BookingStepHoraProps {
  activeStepKey: string;
  currentStepTitle: string;
  fecha: string;
  profesionalId: string;
  setProfesionalId: (id: string) => void;
  setHora: (hora: string) => void;
  profesionalesDisponibles: Profesional[];
  isFetchingDisponibilidad?: boolean;
  horarios: string[];
  slotsManana: string[];
  slotsTarde: string[];
  slotsNoche: string[];
  horaDisponible: string;
  occupiedSlots?: Set<string>;
  conflictNotice?: string;
  handlePrevStep: () => void;
  isHoraValid: boolean;
  handleNextStep: () => void;
  missingHint?: string;
}

export function BookingStepHora(props: BookingStepHoraProps) {
  const {
    activeStepKey, currentStepTitle, fecha, profesionalId,
    setProfesionalId, setHora, profesionalesDisponibles,
    isFetchingDisponibilidad, horarios, slotsManana, slotsTarde,
    slotsNoche, horaDisponible, occupiedSlots, conflictNotice,
    handlePrevStep, isHoraValid, handleNextStep, missingHint,
  } = props;

  return (
    <div id="paso-hora" style={{ display: activeStepKey === "hora" ? "block" : "none" }} className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h2 tabIndex={-1} data-step-heading="hora" className="font-bricolage text-2xl font-bold text-text-primary focus:outline-none">
          {currentStepTitle}
        </h2>
        <p className="text-xs text-text-secondary mt-1">
          Elige el horario que mejor te convenga para el {fecha ? formatDateReadable(fecha) : ""}.
        </p>
      </div>

      {conflictNotice && (
        <div role="alert" className="p-3.5 bg-danger/10 border border-danger/30 rounded-xl flex items-start gap-2.5 text-xs text-danger">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{conflictNotice}</span>
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-4">
        <label htmlFor="selector-profesional-visible" className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
          Profesional
        </label>
        <select
          id="selector-profesional-visible"
          value={profesionalId}
          onChange={(e) => { setProfesionalId(e.target.value); setHora(""); }}
          className="select-native w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-border bg-surface-alt text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)] cursor-pointer"
        >
          <option value="">Cualquier profesional disponible</option>
          {profesionalesDisponibles.map((p) => (
            <option key={p.id} value={p.id}>{p.nombre}{p.apellido ? ` ${p.apellido}` : ""}</option>
          ))}
        </select>
      </div>

      {isFetchingDisponibilidad && <PortalHoursSkeleton />}

      {!isFetchingDisponibilidad && horarios.length > 0 && (
        <div className="space-y-5">
          <BookingTimeSlotGroup title="Mañana" icon={<Sunrise className="w-3.5 h-3.5" aria-hidden="true" />} slots={slotsManana} selectedSlot={horaDisponible} occupiedSlots={occupiedSlots} onSelectSlot={setHora} />
          <BookingTimeSlotGroup title="Tarde" icon={<Sun className="w-3.5 h-3.5" aria-hidden="true" />} slots={slotsTarde} selectedSlot={horaDisponible} occupiedSlots={occupiedSlots} onSelectSlot={setHora} />
          <BookingTimeSlotGroup title="Noche" icon={<Moon className="w-3.5 h-3.5" aria-hidden="true" />} slots={slotsNoche} selectedSlot={horaDisponible} occupiedSlots={occupiedSlots} onSelectSlot={setHora} />
        </div>
      )}

      {!isFetchingDisponibilidad && horarios.length === 0 && (
        <div className="p-8 text-center border border-dashed border-border rounded-xl bg-surface">
          <p className="text-sm text-text-secondary">No hay horarios disponibles para la selección actual.</p>
          <p className="text-xs text-text-muted mt-1">Intenta cambiar la fecha o seleccionar otro profesional.</p>
        </div>
      )}

      <div className="hidden lg:flex pt-4 items-center justify-between gap-3">
        <button type="button" onClick={handlePrevStep} className="min-h-[44px] px-4 py-2.5 rounded-xl border border-border text-text-secondary hover:text-text-primary text-sm font-medium transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /><span>Atrás</span>
        </button>
        <div className="flex items-center gap-3">
          {!isHoraValid && missingHint && <span className="text-xs text-text-muted">{missingHint}</span>}
          <button type="button" disabled={!isHoraValid} onClick={handleNextStep} className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--portal-accent,#6E49A6)] text-white font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 cursor-pointer flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]">
            <span>Continuar</span><ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
