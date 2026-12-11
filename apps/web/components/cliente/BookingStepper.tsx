"use client";

import { Check } from "lucide-react";
import type { StepItem, StepKey } from "@/lib/hooks/use-booking-wizard";

export interface BookingStepperProps {
  stepsList: StepItem[];
  currentStepIndex: number;
  handleGoToStep: (key: StepKey) => void;
}

export function BookingStepper({
  stepsList,
  currentStepIndex,
  handleGoToStep,
}: BookingStepperProps) {
  const activeStep = stepsList[currentStepIndex];

  return (
    <nav className="w-full mb-7" aria-label="Progreso de la reserva">
      <div className="flex items-center justify-between">
        {stepsList.map((step, idx) => {
          const isCompleted = idx < currentStepIndex;
          const isActive = idx === currentStepIndex;

          return (
            <div key={step.key} className="flex items-center flex-1 last:flex-none">
              {isCompleted ? (
                <button
                  type="button"
                  onClick={() => handleGoToStep(step.key)}
                  aria-label={`Volver a paso ${idx + 1}: ${step.label}`}
                  className="min-w-[44px] min-h-[44px] -m-1.5 p-1.5 flex items-center gap-2 group cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
                >
                  <span className="w-8 h-8 rounded-full bg-[var(--portal-accent,#6E49A6)] flex items-center justify-center text-white shadow-sm transition-transform group-hover:scale-105">
                    <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-sans text-text-primary hidden sm:inline group-hover:underline">
                    {step.label}
                  </span>
                </button>
              ) : isActive ? (
                <div className="min-h-[44px] flex items-center gap-2" aria-current="step">
                  <span className="w-8 h-8 rounded-full border-2 border-[var(--portal-accent,#6E49A6)] bg-transparent flex items-center justify-center font-mono text-sm font-bold text-[var(--portal-accent,#6E49A6)]">
                    {idx + 1}
                  </span>
                  <span className="text-[13px] font-sans font-semibold text-text-primary hidden sm:inline">
                    {step.label}
                  </span>
                </div>
              ) : (
                <div className="min-h-[44px] flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full border border-border bg-surface-alt flex items-center justify-center font-mono text-sm text-text-muted">
                    {idx + 1}
                  </span>
                  <span className="text-[13px] font-sans text-text-muted hidden sm:inline">
                    {step.label}
                  </span>
                </div>
              )}

              {idx < stepsList.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-1.5 sm:mx-3 transition-colors duration-300 ${
                    idx < currentStepIndex ? "bg-[var(--portal-accent,#6E49A6)]" : "bg-border"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
      {activeStep && (
        <p className="sm:hidden mt-1.5 text-xs font-medium text-text-secondary">
          Paso {currentStepIndex + 1} de {stepsList.length} · <span className="font-semibold text-text-primary">{activeStep.label}</span>
        </p>
      )}
    </nav>
  );
}
