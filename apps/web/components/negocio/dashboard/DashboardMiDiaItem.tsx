import { ChevronRight } from "lucide-react";
import type { Cita } from "@/lib/types";
import { getDashboardAppointmentLabels } from "@/lib/utils/dashboard-appointment";
import { horaInicio, toMinutos, type MiDiaCitaLabels } from "@/lib/utils/mi-dia";
import { DashboardStatusBadge } from "./DashboardStatusBadge";

interface DashboardMiDiaItemProps extends MiDiaCitaLabels {
  cita: Cita;
  isEnCurso: boolean;
  ahora: number | null;
}

export function DashboardMiDiaItem({ cita, isEnCurso, ahora, nombreServicio, nombreSede, onAbrir }: DashboardMiDiaItemProps) {
  const { clienteNombre } = getDashboardAppointmentLabels(cita);
  const cerrada = cita.estado === "completada" || cita.estado === "no_asistio";
  const pasada = cerrada || (ahora !== null && !isEnCurso && toMinutos(horaInicio(cita)) < ahora);
  const sede = nombreSede(cita);
  return (
    <li aria-current={isEnCurso ? "time" : undefined}>
      <button
        type="button"
        onClick={() => onAbrir(cita)}
        className={`group flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-surface-alt focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-grape ${
          isEnCurso ? "bg-grape-soft/50 border-l-[3px] border-grape" : "border-l-[3px] border-transparent"
        } ${pasada ? "opacity-60" : ""}`}
      >
        <span className={`w-12 shrink-0 font-mono text-sm tabular-nums ${isEnCurso ? "font-bold text-grape" : "text-text-primary"}`}>
          {horaInicio(cita)}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-medium text-text-primary ${cerrada ? "line-through decoration-text-muted" : ""}`}>
            {clienteNombre}
          </span>
          <span className="block truncate text-xs text-text-secondary">
            {nombreServicio(cita)}{sede ? ` · ${sede}` : ""}
          </span>
        </span>
        {isEnCurso
          ? <span className="text-xs font-semibold text-grape">Ahora</span>
          : <DashboardStatusBadge estado={cita.estado} />}
        <ChevronRight className="size-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    </li>
  );
}
