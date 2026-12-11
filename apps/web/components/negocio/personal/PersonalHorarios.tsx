"use client";

import { CalendarClock } from "lucide-react";
import type { Sucursal, UnifiedColaborador } from "@/lib/types";
import { DeferredHorariosEspeciales } from "./DeferredHorariosEspeciales";
import { PersonalHorarioRow } from "./PersonalHorarioRow";
import { PersonalSedeHorario } from "./PersonalSedeHorario";

interface PersonalHorariosProps {
  colaboradoresFiltrados: UnifiedColaborador[]; todosLosColaboradores: UnifiedColaborador[];
  sucursales: Sucursal[]; canWrite: boolean; onEditHorario?: (colab: UnifiedColaborador) => void;
}

const DIAS_SEMANA_HEADERS = [
  { dia: 1, nombre: "Lunes", corto: "Lun" }, { dia: 2, nombre: "Martes", corto: "Mar" }, { dia: 3, nombre: "Miércoles", corto: "Mié" },
  { dia: 4, nombre: "Jueves", corto: "Jue" }, { dia: 5, nombre: "Viernes", corto: "Vie" }, { dia: 6, nombre: "Sábado", corto: "Sáb" }, { dia: 0, nombre: "Domingo", corto: "Dom" },
];

export function PersonalHorarios({
  colaboradoresFiltrados, todosLosColaboradores, sucursales, canWrite, onEditHorario,
}: PersonalHorariosProps) {
  const sucursalMap = new Map(sucursales.map((s) => [s.id, s]));
  return (
    <div className="space-y-5">
      {canWrite && sucursales.length > 0 && <PersonalSedeHorario sucursales={sucursales} />}

      <section aria-labelledby="horarios-equipo-title" className="bg-surface border border-border rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 id="horarios-equipo-title" className="font-bricolage font-bold text-base text-text-primary flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-grape" aria-hidden="true" />Turnos del equipo
            </h2>
            <p className="text-xs text-text-secondary">Jornada habitual de cada persona. Un día sin turno es descanso y no recibe citas.</p>
          </div>
          <ul className="flex items-center gap-3 text-xs text-text-secondary" aria-label="Leyenda">
            <li className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-mint" aria-hidden="true" />Trabaja</li>
            <li className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-dashed border-text-muted" aria-hidden="true" />Descanso</li>
          </ul>
        </div>
        <div className="sm:overflow-x-auto">
          <table className="w-full text-left border-collapse sm:min-w-[860px] max-sm:block">
            <caption className="sr-only">Turnos semanales del equipo, de lunes a domingo</caption>
            <thead className="max-sm:hidden">
              <tr className="border-b border-border bg-surface-alt">
                <th scope="col" className="p-3 text-[11px] font-semibold uppercase tracking-wider text-text-secondary w-60 sticky left-0 bg-surface-alt z-10">Colaborador</th>
                {DIAS_SEMANA_HEADERS.map((d) => (
                  <th key={d.dia} scope="col" className="p-3 text-center text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    <abbr title={d.nombre} className="no-underline">{d.corto}</abbr>
                  </th>
                ))}
                <th scope="col" className="p-3 text-right text-[11px] font-semibold uppercase tracking-wider text-text-secondary">Semana</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border max-sm:block">
              {colaboradoresFiltrados.map((colab) => (
                <PersonalHorarioRow
                  key={colab.id} colab={colab} sucursal={colab.sucursal_id ? sucursalMap.get(colab.sucursal_id) : undefined}
                  dias={DIAS_SEMANA_HEADERS} canWrite={canWrite} onEditHorario={onEditHorario}
                />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-xs">
        <DeferredHorariosEspeciales sucursales={sucursales} profesionales={todosLosColaboradores} canWrite={canWrite} />
      </div>
    </div>
  );
}
