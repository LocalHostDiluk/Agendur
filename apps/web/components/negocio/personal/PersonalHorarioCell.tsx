import type { Profesional } from "@/lib/types";
import { cn } from "@/lib/utils";
interface PersonalHorarioCellProps {
  horario?: NonNullable<Profesional["horarios"]>[number];
  /** Día abreviado, visible solo en móvil (donde no hay cabecera de tabla). */
  diaCorto?: string;
}
export function PersonalHorarioCell({ horario, diaCorto }: PersonalHorarioCellProps) {
  return (
    <td className="p-1.5 sm:p-2 text-center align-middle max-sm:block">
      <div
        className={cn(
          "flex sm:flex-col items-center justify-between sm:justify-center gap-0.5 rounded-lg px-2.5 py-2 min-h-11 text-xs",
          horario ? "bg-mint/12 border border-mint/30 text-mint-dark" : "border border-dashed border-border text-text-muted",
        )}
      >
        {diaCorto && <span className="sm:hidden font-semibold text-text-primary">{diaCorto}</span>}
        {horario ? (
          <span className="font-mono tabular-nums font-semibold whitespace-nowrap sm:flex sm:flex-col sm:leading-snug">
            {horario.hora_inicio.slice(0, 5)}<span className="sm:sr-only"> – </span><span className="sm:font-normal sm:opacity-80">{horario.hora_fin.slice(0, 5)}</span>
          </span>
        ) : (
          <span className="text-[11px]">Descanso</span>
        )}
      </div>
    </td>
  );
}
