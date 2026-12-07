"use client";

import { Pencil } from "lucide-react";
import type { Sucursal, UnifiedColaborador } from "@/lib/types";
import { useProfessionalWeeklySchedule } from "@/lib/hooks/use-negocio-horarios";
import { Button } from "@/components/ui/Button";
import { PersonalHorarioCell } from "./PersonalHorarioCell";
import { PersonalAvatar } from "./PersonalAvatar";

interface PersonalHorarioRowProps {
  colab: UnifiedColaborador;
  sucursal?: Sucursal;
  dias: { dia: number }[];
  canWrite?: boolean;
  onEditHorario?: (colab: UnifiedColaborador) => void;
}

export function PersonalHorarioRow({
  colab,
  sucursal,
  dias,
  canWrite = false,
  onEditHorario,
}: PersonalHorarioRowProps) {
  const { data } = useProfessionalWeeklySchedule(colab.id, colab.horarios);
  const horarios = data?.horarios ?? colab.horarios ?? [];

  return (
    <tr className="hover:bg-surface-alt/50 transition-colors">
      <td className="p-3.5 sticky left-0 bg-surface z-10">
        <div className="flex items-center gap-2.5">
          <PersonalAvatar
            nombre={colab.nombre}
            className="size-8 rounded-lg bg-grape/15 text-grape font-bold font-bricolage text-xs flex items-center justify-center shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-text-primary truncate">
              {colab.nombre} {colab.apellido ?? ""}
            </p>
            <p className="text-[10px] text-text-muted truncate">
              {sucursal?.nombre || colab.rol || "Especialista"}
            </p>
            {canWrite && onEditHorario && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onEditHorario({ ...colab, horarios })}
                aria-label={`Editar horario semanal de ${colab.nombre}`}
                className="mt-1 h-7 px-2 text-[11px] text-grape hover:text-grape"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                <span>Editar horario</span>
              </Button>
            )}
          </div>
        </div>
      </td>

      {dias.map((d) => {
        const horario = horarios.find((item) => item.dia_semana === d.dia);
        return <PersonalHorarioCell key={d.dia} horario={horario} />;
      })}
    </tr>
  );
}
