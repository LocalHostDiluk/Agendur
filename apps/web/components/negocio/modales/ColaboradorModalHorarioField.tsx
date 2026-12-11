"use client";

import { Clock } from "lucide-react";
import { WeekdayPicker } from "@/components/ui/WeekdayPicker";
import { TimeRangeFields } from "@/components/ui/TimeRangeFields";
import { COLABORADOR_HORAS_OPCIONES } from "@/lib/utils/modal-colaborador-constants";
import { ColaboradorModalSection } from "./ColaboradorModalSection";

interface ColaboradorModalHorarioFieldProps {
  diasLaborables: number[];
  onToggleDia: (dia: number) => void;
  onSetDias?: (dias: number[]) => void;
  horaInicio: string;
  onChangeHoraInicio: (val: string) => void;
  horaFin: string;
  onChangeHoraFin: (val: string) => void;
}

export function ColaboradorModalHorarioField({
  diasLaborables, onToggleDia, onSetDias, horaInicio, onChangeHoraInicio, horaFin, onChangeHoraFin,
}: ColaboradorModalHorarioFieldProps) {
  const opciones = Array.from(new Set([...COLABORADOR_HORAS_OPCIONES, horaInicio, horaFin])).sort();
  return (
    <ColaboradorModalSection
      title="Horario Laboral Semanal"
      icon={<Clock className="w-4 h-4 text-grape" aria-hidden="true" />}
      description="Los días sin marcar cuentan como descanso: no se ofrecerán citas con esta persona."
    >
      <WeekdayPicker
        legend="Días que trabaja" dias={diasLaborables} onToggle={onToggleDia} onSetDias={onSetDias}
        onText="laborable" offText="no laborable"
      />
      <TimeRangeFields
        idPrefix="colaborador-jornada" startLabel="Entrada" endLabel="Salida"
        start={horaInicio} end={horaFin} onChangeStart={onChangeHoraInicio} onChangeEnd={onChangeHoraFin}
        options={opciones}
      />
    </ColaboradorModalSection>
  );
}
