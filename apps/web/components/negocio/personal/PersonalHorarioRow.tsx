"use client";

import { Pencil } from "lucide-react";
import type { Sucursal, UnifiedColaborador } from "@/lib/types";
import { useProfessionalWeeklySchedule } from "@/lib/hooks/use-negocio-horarios";
import { formatHoras, minutosEntre } from "@/lib/utils/horario-semanal";
import { Button } from "@/components/ui/Button";
import { PersonalHorarioCell } from "./PersonalHorarioCell";
import { PersonalAvatar } from "./PersonalAvatar";

interface PersonalHorarioRowProps {
  colab: UnifiedColaborador;
  sucursal?: Sucursal;
  dias: { dia: number; corto?: string }[];
  canWrite?: boolean;
  onEditHorario?: (colab: UnifiedColaborador) => void;
}

export function PersonalHorarioRow({ colab, sucursal, dias, canWrite = false, onEditHorario }: PersonalHorarioRowProps) {
  const { data } = useProfessionalWeeklySchedule(colab.id, colab.horarios);
  const horarios = data?.horarios ?? colab.horarios ?? [];
  const minutosSemana = horarios.reduce((acc, h) => acc + minutosEntre(h.hora_inicio.slice(0, 5), h.hora_fin.slice(0, 5)), 0);
  const nombreCompleto = `${colab.nombre} ${colab.apellido ?? ""}`.trim();

  return (
    <tr className="hover:bg-surface-alt/40 transition-colors max-sm:grid max-sm:grid-cols-2 max-sm:gap-1.5 max-sm:p-3">
      <th scope="row" className="p-3 font-normal text-left sm:sticky sm:left-0 bg-surface z-10 max-sm:col-span-2 max-sm:p-0 max-sm:pb-1">
        <div className="flex items-center gap-2.5">
          <PersonalAvatar
            nombre={colab.nombre}
            className="size-8 rounded-lg bg-grape/15 text-grape font-bold font-bricolage text-xs flex items-center justify-center shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text-primary truncate">{nombreCompleto}</p>
            <p className="text-[11px] text-text-muted truncate">{sucursal?.nombre || colab.rol || "Especialista"}</p>
          </div>
        </div>
      </th>
      {dias.map((d) => (
        <PersonalHorarioCell key={d.dia} diaCorto={d.corto} horario={horarios.find((item) => item.dia_semana === d.dia)} />
      ))}
      <td className="p-3 text-right whitespace-nowrap max-sm:col-span-2 max-sm:p-0 max-sm:pt-1.5 max-sm:flex max-sm:items-center max-sm:justify-between">
        <span className="block text-xs font-mono tabular-nums font-semibold text-text-primary">{formatHoras(minutosSemana)}</span>
        {canWrite && onEditHorario && (
          <Button
            type="button" variant="outline" size="sm"
            onClick={() => onEditHorario({ ...colab, horarios })}
            aria-label={`Editar horario semanal de ${colab.nombre}`}
            className="sm:mt-1.5 gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Editar horario</span>
          </Button>
        )}
      </td>
    </tr>
  );
}
