import { SkeletonBlock } from "@/components/ui/Skeleton";
import type { ProfessionalScheduleItem } from "@/lib/hooks/use-negocio-horarios";
import { formatHoras, minutosEntre } from "@/lib/utils/horario-semanal";

const DIAS: Array<{ dia: number; nombre: string }> = [
  { dia: 1, nombre: "Lunes" }, { dia: 2, nombre: "Martes" }, { dia: 3, nombre: "Miércoles" },
  { dia: 4, nombre: "Jueves" }, { dia: 5, nombre: "Viernes" }, { dia: 6, nombre: "Sábado" }, { dia: 0, nombre: "Domingo" },
];

interface DashboardMiDiaHorarioProps {
  horarios?: ProfessionalScheduleItem[];
  isLoading: boolean;
  hoy: string | null;
}

export function DashboardMiDiaHorario({ horarios, isLoading, hoy }: DashboardMiDiaHorarioProps) {
  const diaHoy = hoy ? new Date(`${hoy}T12:00:00Z`).getUTCDay() : null;
  const total = (horarios ?? []).reduce((acc, h) => acc + minutosEntre(h.hora_inicio.slice(0, 5), h.hora_fin.slice(0, 5)), 0);
  return (
    <section className="rounded-2xl border border-border bg-surface surface-card-depth p-5 space-y-4" aria-labelledby="mi-dia-horario">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="mi-dia-horario" className="font-bricolage font-semibold text-text-primary">Mi horario</h2>
        {total > 0 && <span className="text-xs text-text-muted">{formatHoras(total)} a la semana</span>}
      </div>
      {isLoading ? (
        <SkeletonBlock className="h-48 w-full rounded-xl" />
      ) : (
        <ul className="space-y-0.5 text-sm">
          {DIAS.map(({ dia, nombre }) => {
            const bloques = (horarios ?? []).filter((h) => h.dia_semana === dia);
            const esHoy = dia === diaHoy;
            return (
              <li
                key={dia}
                aria-current={esHoy ? "date" : undefined}
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${esHoy ? "bg-grape-soft text-text-primary font-semibold" : "text-text-secondary"}`}
              >
                <span>{nombre}{esHoy && <span className="sr-only"> (hoy)</span>}</span>
                {bloques.length === 0 ? (
                  <span className="text-text-muted font-normal">Descanso</span>
                ) : (
                  <span className="font-mono tabular-nums">
                    {bloques.map((b) => `${b.hora_inicio.slice(0, 5)}–${b.hora_fin.slice(0, 5)}`).join(", ")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-text-muted">Si necesitas cambiar tu horario o pedir un día libre, avisa a tu administrador.</p>
    </section>
  );
}
