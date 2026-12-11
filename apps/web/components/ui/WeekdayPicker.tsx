"use client";

import { cn } from "@/lib/utils";
import { COLABORADOR_DIAS_SEMANA } from "@/lib/utils/modal-colaborador-constants";
import { PRESETS_DIAS, mismosDias, resumirDias } from "@/lib/utils/horario-semanal";

interface WeekdayPickerProps {
  legend: string;
  dias: number[];
  onToggle: (dia: number) => void;
  /** Si se pasa, muestra atajos (Lun–Vie, Lun–Sáb, Toda la semana). */
  onSetDias?: (dias: number[]) => void;
  onText: string;
  offText: string;
}

/** Selector de días de la semana: botones con aria-pressed + atajos + resumen legible. */
export function WeekdayPicker({ legend, dias, onToggle, onSetDias, onText, offText }: WeekdayPickerProps) {
  return (
    <fieldset className="space-y-2 min-w-0">
      <legend className="text-xs font-semibold text-text-secondary mb-2">{legend}</legend>
      <div className="grid grid-cols-7 gap-1.5 max-w-sm">
        {COLABORADOR_DIAS_SEMANA.map((d) => {
          const isActive = dias.includes(d.dia);
          return (
            <button
              key={d.dia}
              type="button"
              aria-pressed={isActive}
              aria-label={`${d.label}: ${isActive ? onText : offText}`}
              onClick={() => onToggle(d.dia)}
              className={cn(
                "h-10 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape",
                isActive ? "bg-grape text-white shadow-xs" : "bg-surface border border-border text-text-muted hover:text-text-primary hover:border-grape/40",
              )}
            >
              {d.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <p className="text-xs text-text-secondary" aria-live="polite">
          <span className="font-semibold text-text-primary">{resumirDias(dias)}</span>
        </p>
        {onSetDias && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Atajos de días">
            {PRESETS_DIAS.map((p) => {
              const selected = mismosDias(dias, p.dias);
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onSetDias(p.dias)}
                  aria-pressed={selected}
                  className={cn(
                    "h-7 px-2.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape",
                    selected ? "border-grape/40 bg-grape-soft text-grape" : "border-border text-text-secondary hover:text-text-primary",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </fieldset>
  );
}
