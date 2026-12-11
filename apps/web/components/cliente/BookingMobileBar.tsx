"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { formatDateShort } from "@/lib/utils/booking-date";
import type { Servicio } from "@/lib/types";

export interface BookingMobileBarProps {
  servicioActivo?: Servicio;
  fecha: string;
  horaDisponible?: string;
  activeStepKey: string;
  isReservaPending: boolean;
  isDatosValid: boolean;
  canAdvance: boolean;
  handleNextStep: () => void;
  canGoBack?: boolean;
  onPrevStep?: () => void;
  missingHint?: string;
}

export function BookingMobileBar({
  servicioActivo,
  fecha,
  horaDisponible,
  activeStepKey,
  isReservaPending,
  isDatosValid,
  canAdvance,
  handleNextStep,
  canGoBack = false,
  onPrevStep,
  missingHint,
}: BookingMobileBarProps) {
  if (activeStepKey === "sucursal") return null;

  const isDatos = activeStepKey === "datos";
  const ctaDisabled = isDatos ? isReservaPending || !isDatosValid : !canAdvance;

  return (
    <div
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 bg-[#FFFFFF] border-t border-[#E7E1D3] px-3.5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 shadow-xl"
      style={{ colorScheme: "light" }}
    >
      <div className="max-w-md mx-auto space-y-1.5">
        {ctaDisabled && missingHint && !isDatos && (
          <p className="text-[11px] font-sans text-[#6B6355] truncate">{missingHint}</p>
        )}
        <div className="flex items-center justify-between gap-2">
          {canGoBack && onPrevStep && (
            <button
              type="button"
              onClick={onPrevStep}
              aria-label="Volver al paso anterior"
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-[#E7E1D3] text-[#211A26] hover:bg-[#F0ECE0] text-xs font-medium shrink-0 flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden min-[360px]:inline">Atrás</span>
            </button>
          )}

          <div className="min-w-0 flex-1 truncate text-xs">
            <p className="font-semibold text-[#211A26] truncate font-sans">
              {servicioActivo ? servicioActivo.nombre : "Elige tu servicio"}
            </p>
            <p className="text-[#6B6355] font-mono text-[11px] truncate">
              {fecha ? formatDateShort(fecha) : "Fecha pendiente"}
              {horaDisponible ? ` · ${horaDisponible} hrs` : ""}
            </p>
          </div>

          {isDatos ? (
            <button
              type="submit"
              form="wizard-reserva-form"
              disabled={ctaDisabled}
              className="py-2.5 px-4 rounded-xl bg-[var(--portal-accent,#6E49A6)] text-white text-xs font-semibold shrink-0 min-h-[44px] flex items-center justify-center gap-1 shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
            >
              {isReservaPending ? "Confirmando…" : "Confirmar mi cita"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextStep}
              disabled={ctaDisabled}
              className="py-2.5 px-4 rounded-xl bg-[var(--portal-accent,#6E49A6)] text-white text-xs font-semibold shrink-0 min-h-[44px] flex items-center justify-center gap-1 shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
            >
              <span>Continuar</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
