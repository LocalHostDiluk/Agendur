import Link from "next/link";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import type { Cita } from "@/lib/types";
import type { MiDiaCitaLabels } from "@/lib/utils/mi-dia";
import { DashboardMiDiaItem } from "./DashboardMiDiaItem";

interface DashboardMiDiaTimelineProps extends MiDiaCitaLabels {
  citas: Cita[];
  enCursoId?: string;
  ahora: number | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function DashboardMiDiaTimeline({ citas, enCursoId, ahora, isLoading, isError, onRetry, ...labels }: DashboardMiDiaTimelineProps) {
  return (
    <section className="rounded-2xl border border-border bg-surface surface-card-depth" aria-labelledby="mi-dia-agenda">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 id="mi-dia-agenda" className="font-bricolage font-semibold text-text-primary">Tu agenda de hoy</h2>
        <Link href="/agendas" prefetch={false} className="text-sm font-medium text-link hover:underline rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape">
          Ver semana
        </Link>
      </div>
      {isLoading && (
        <div className="space-y-3 p-5">
          {[0, 1, 2].map((i) => <SkeletonBlock key={i} className="h-14 w-full rounded-xl" />)}
        </div>
      )}
      {!isLoading && isError && (
        <div className="p-6 text-center space-y-3" role="alert">
          <p className="text-sm text-text-secondary">No pudimos cargar tus citas.</p>
          <Button variant="outline" size="sm" onClick={onRetry}>Reintentar</Button>
        </div>
      )}
      {!isLoading && !isError && citas.length === 0 && (
        <p className="p-6 text-center text-sm text-text-secondary">Hoy no tienes citas agendadas.</p>
      )}
      {!isLoading && !isError && citas.length > 0 && (
        <ol className="divide-y divide-border">
          {citas.map((cita) => (
            <DashboardMiDiaItem key={cita.id} cita={cita} isEnCurso={cita.id === enCursoId} ahora={ahora} {...labels} />
          ))}
        </ol>
      )}
    </section>
  );
}
