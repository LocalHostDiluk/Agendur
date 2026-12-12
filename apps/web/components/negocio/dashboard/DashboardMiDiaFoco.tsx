import { ArrowRight, Clock, MessageSquareText, Phone, Store } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import type { Cita } from "@/lib/types";
import { getDashboardAppointmentLabels } from "@/lib/utils/dashboard-appointment";
import { formatDiaLargo, formatFaltan, horaInicio, toMinutos, type MiDiaCitaLabels } from "@/lib/utils/mi-dia";
import { DashboardClienteAvatar } from "./DashboardClienteAvatar";

interface DashboardMiDiaFocoProps extends MiDiaCitaLabels {
  enCurso: Cita | null;
  siguiente: Cita | null;
  hoy: string | null;
  ahora: number | null;
  isLoading: boolean;
}

function cuando(cita: Cita, enCurso: boolean, hoy: string | null, ahora: number | null): string {
  if (enCurso) return "En curso";
  if (cita.fecha !== hoy) return `${formatDiaLargo(cita.fecha, hoy)} · ${horaInicio(cita)}`;
  return ahora === null ? "Tu siguiente cita" : `Empieza ${formatFaltan(toMinutos(horaInicio(cita)) - ahora)}`;
}

export function DashboardMiDiaFoco({ enCurso, siguiente, hoy, ahora, isLoading, nombreServicio, nombreSede, onAbrir }: DashboardMiDiaFocoProps) {
  if (isLoading) return <SkeletonBlock className="h-44 w-full rounded-2xl" />;
  const cita = enCurso ?? siguiente;
  if (!cita) {
    return (
      <section className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center" aria-label="Siguiente cita">
        <p className="font-bricolage font-semibold text-text-primary">No tienes citas pendientes</p>
        <p className="mt-1 text-sm text-text-secondary">Cuando te agenden una cita aparecerá aquí.</p>
      </section>
    );
  }
  const { clienteNombre } = getDashboardAppointmentLabels(cita);
  const sede = nombreSede(cita);
  const telefono = cita.cliente_telefono ?? cita.clientePhone;
  const fin = cita.hora_fin_servicio?.slice(0, 5);
  return (
    <section
      aria-label={enCurso ? "Cita en curso" : "Siguiente cita"}
      className={enCurso
        ? "rounded-2xl border border-grape/40 bg-grape-soft/60 p-5 sm:p-6 space-y-4"
        : "rounded-2xl border border-border bg-surface surface-card-depth p-5 sm:p-6 space-y-4"}
    >
      <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-grape first-letter:uppercase">
        {enCurso && <span className="size-2 rounded-full bg-grape motion-safe:animate-pulse" aria-hidden="true" />}
        {cuando(cita, Boolean(enCurso), hoy, ahora)}
      </p>
      <div className="flex items-start gap-3">
        <DashboardClienteAvatar clienteNombre={clienteNombre} />
        <div className="min-w-0 flex-1">
          <h2 className="font-bricolage font-bold text-xl text-text-primary truncate">{clienteNombre}</h2>
          <p className="text-sm text-text-secondary truncate">{nombreServicio(cita)}</p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-text-secondary">
        <li className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <Clock className="size-4 text-grape" aria-hidden="true" />
          {horaInicio(cita)}{fin ? ` – ${fin}` : ""}
        </li>
        {sede && <li className="inline-flex items-center gap-1.5"><Store className="size-4 text-text-muted" aria-hidden="true" />{sede}</li>}
        {telefono && (
          <li>
            <a href={`tel:${telefono}`} className="inline-flex items-center gap-1.5 rounded hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape">
              <Phone className="size-4 text-text-muted" aria-hidden="true" />{telefono}
            </a>
          </li>
        )}
      </ul>
      {cita.notas_cliente && (
        <p className="flex gap-2 rounded-lg bg-surface-alt px-3 py-2 text-sm text-text-secondary">
          <MessageSquareText className="size-4 mt-0.5 shrink-0 text-text-muted" aria-hidden="true" />
          <span className="line-clamp-2">{cita.notas_cliente}</span>
        </p>
      )}
      <Button variant={enCurso ? "primary" : "outline"} size="sm" onClick={() => onAbrir(cita)}>
        {enCurso ? "Abrir cita" : "Ver detalle"}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
    </section>
  );
}
