"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { BookingCalendar } from "./BookingCalendar";

export interface BookingStepFechaProps {
  activeStepKey: string;
  currentStepTitle: string;
  fecha: string;
  handleSelectFecha: (date: string) => void;
  timeZone?: string | null;
  accentColor?: string;
  isMultiBranch: boolean;
  handlePrevStep: () => void;
  isFechaValid: boolean;
  handleNextStep: () => void;
  isDateDisabledBySchedule?: (dateStr: string) => boolean;
  missingHint?: string;
  maxDias?: number;
}

export function BookingStepFecha({
  activeStepKey,
  currentStepTitle,
  fecha,
  handleSelectFecha,
  timeZone,
  accentColor = "var(--portal-accent, #6E49A6)",
  isMultiBranch,
  handlePrevStep,
  isFechaValid,
  handleNextStep,
  isDateDisabledBySchedule,
  missingHint,
  maxDias,
}: BookingStepFechaProps) {
  return (
    <div
      id="paso-fecha"
      style={{ display: activeStepKey === "fecha" ? "block" : "none" }}
      className="space-y-6 animate-in fade-in duration-200"
    >
      <div>
        <h2
          tabIndex={-1}
          data-step-heading="fecha"
          className="font-bricolage text-2xl font-bold text-text-primary focus:outline-none"
        >
          {currentStepTitle}
        </h2>
        <p className="text-xs text-text-secondary mt-1">
          Consulta los días disponibles para tu cita.
        </p>
      </div>

      <div className="bg-surface border border-border rounded-2xl px-1 py-4 sm:p-6 shadow-sm">
        <BookingCalendar
          selectedDate={fecha}
          onSelectDate={handleSelectFecha}
          timeZone={timeZone}
          accentColor={accentColor}
          isDateDisabledBySchedule={isDateDisabledBySchedule}
          maxDias={maxDias}
        />
      </div>

      <div className="hidden lg:flex pt-4 items-center justify-between gap-3">
        {isMultiBranch ? (
          <button
            type="button"
            onClick={handlePrevStep}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-border text-text-secondary hover:text-text-primary text-sm font-medium transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Atrás</span>
          </button>
        ) : (
          <span className="text-xs text-text-muted">{!isFechaValid && missingHint ? missingHint : ""}</span>
        )}

        <div className="flex items-center gap-3">
          {isMultiBranch && !isFechaValid && missingHint && (
            <span className="text-xs text-text-muted">{missingHint}</span>
          )}
          <button
            type="button"
            disabled={!isFechaValid}
            onClick={handleNextStep}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--portal-accent,#6E49A6)] text-white font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 cursor-pointer flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
          >
            <span>Continuar</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
