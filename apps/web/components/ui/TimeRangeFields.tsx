"use client";

import { cn } from "@/lib/utils";
import { formatHoras, minutosEntre } from "@/lib/utils/horario-semanal";

interface TimeRangeFieldsProps {
  idPrefix: string;
  startLabel: string;
  endLabel: string;
  start: string;
  end: string;
  onChangeStart: (value: string) => void;
  onChangeEnd: (value: string) => void;
  options: string[];
}

const SELECT_CLS = "select-native w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm font-mono tabular-nums text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape aria-invalid:border-danger";

/** Par de horas (inicio/fin) en pasos de 30 min con validación visible y duración calculada. */
export function TimeRangeFields({ idPrefix, startLabel, endLabel, start, end, onChangeStart, onChangeEnd, options }: TimeRangeFieldsProps) {
  const minutos = minutosEntre(start, end);
  const isInvalid = minutos === 0;
  const hintId = `${idPrefix}-duracion`;
  const fields = [
    { id: `${idPrefix}-inicio`, label: startLabel, value: start, onChange: onChangeStart },
    { id: `${idPrefix}-fin`, label: endLabel, value: end, onChange: onChangeEnd },
  ];
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-3">
        {fields.map((f) => (
          <div key={f.id} className="space-y-1">
            <label htmlFor={f.id} className="text-xs font-semibold text-text-secondary">{f.label}</label>
            <select
              id={f.id} value={f.value} onChange={(e) => f.onChange(e.target.value)}
              aria-invalid={isInvalid || undefined} aria-describedby={hintId} className={SELECT_CLS}
            >
              {options.map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
        ))}
      </div>
      <p id={hintId} role={isInvalid ? "alert" : undefined} className={cn("text-xs", isInvalid ? "text-[var(--danger-text)] font-medium" : "text-text-muted")}>
        {isInvalid ? `La hora de ${endLabel.toLowerCase()} debe ser posterior a la de ${startLabel.toLowerCase()}.` : `${formatHoras(minutos)} por día`}
      </p>
    </div>
  );
}
