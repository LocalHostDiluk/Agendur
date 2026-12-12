import type { Cita } from "@/lib/types";
import { getDashboardAppointmentLabels } from "@/lib/utils/dashboard-appointment";
import { formatDiaLargo, horaInicio, type MiDiaCitaLabels } from "@/lib/utils/mi-dia";

interface DashboardMiDiaProximosProps extends MiDiaCitaLabels {
  grupos: { fecha: string; citas: Cita[] }[];
  hoy: string | null;
}

export function DashboardMiDiaProximos({ grupos, hoy, nombreServicio, onAbrir }: DashboardMiDiaProximosProps) {
  return (
    <section className="rounded-2xl border border-border bg-surface surface-card-depth p-5 space-y-4" aria-labelledby="mi-dia-proximos">
      <div>
        <h2 id="mi-dia-proximos" className="font-bricolage font-semibold text-text-primary">Próximos días</h2>
        <p className="text-xs text-text-muted">Tus citas de los siguientes 7 días</p>
      </div>
      {grupos.length === 0 ? (
        <p className="text-sm text-text-secondary">Aún no tienes citas en los próximos días.</p>
      ) : (
        <ul className="space-y-4">
          {grupos.map(({ fecha, citas }) => (
            <li key={fecha}>
              <h3 className="flex items-baseline justify-between text-xs font-semibold text-text-secondary">
                <span className="first-letter:uppercase">{formatDiaLargo(fecha, hoy)}</span>
                <span className="font-mono tabular-nums text-text-muted">{citas.length}</span>
              </h3>
              <ul className="mt-1.5 space-y-1">
                {citas.map((cita) => (
                  <li key={cita.id}>
                    <button
                      type="button"
                      onClick={() => onAbrir(cita)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-grape"
                    >
                      <span className="w-11 shrink-0 font-mono tabular-nums text-grape">{horaInicio(cita)}</span>
                      <span className="min-w-0 flex-1 truncate text-text-primary">
                        {getDashboardAppointmentLabels(cita).clienteNombre}
                        <span className="text-text-muted"> · {nombreServicio(cita)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
