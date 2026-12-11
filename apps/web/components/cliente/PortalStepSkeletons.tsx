import { SkeletonBlock, SkeletonText, SkeletonCircle } from "@/components/ui/Skeleton";

/**
 * Skeleton para las 3 tarjetas de servicios cuando se consulta disponibilidad o catálogo.
 */
export function PortalServicesSkeleton() {
  return (
    <div className="space-y-3" aria-label="Cargando servicios">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="w-full min-h-[72px] p-4 rounded-xl border border-border bg-surface flex items-start justify-between gap-4 skel-block"
        >
          <div className="flex-1 space-y-2">
            <SkeletonText className="h-4 w-40" />
            <SkeletonText className="h-3 w-56 max-w-full" />
            <div className="flex items-center gap-2 pt-1">
              <SkeletonBlock className="w-3.5 h-3.5 rounded-full" />
              <SkeletonText className="h-3 w-16" />
            </div>
          </div>
          <div className="shrink-0">
            <SkeletonText className="h-5 w-16 ml-auto" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Skeleton para el paso de selección de horarios (chips de 44 px). */
export function PortalHoursSkeleton() {
  return (
    <div className="space-y-3" aria-label="Consultando horarios disponibles">
      <SkeletonText className="h-3 w-24" />
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonBlock key={i} className="min-h-[44px] w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton del calendario del portal de reservas: semana Lunes a Domingo
 * con cantidad de días y alineación reales del mes actual.
 */
export function PortalCalendarSkeleton({
  showAvailabilityDots = false,
}: {
  showAvailabilityDots?: boolean;
}) {
  const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const diasMes = Array.from({ length: totalDays }, (_, i) => i + 1);

  return (
    <div className="bg-surface border border-border rounded-2xl px-1 py-4 sm:p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4 px-1">
        <SkeletonText className="w-36 h-6" />
        <div className="flex items-center gap-1">
          <SkeletonBlock className="w-11 h-11 rounded-lg" />
          <SkeletonBlock className="w-11 h-11 rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-7 gap-0 sm:gap-1.5 text-center mb-2">
        {DIAS_SEMANA.map((dia) => (
          <span key={dia} className="text-[11px] font-mono font-medium text-text-secondary py-1">
            {dia}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0 sm:gap-1.5">
        {Array.from({ length: startOffset }).map((_, idx) => (
          <div key={`pad-${idx}`} className="h-11 sm:h-12" aria-hidden="true" />
        ))}

        {diasMes.map((dia) => (
          <div
            key={dia}
            className="h-11 sm:h-12 flex flex-col items-center justify-center rounded-lg text-sm font-medium text-text-primary/70 relative"
          >
            <span>{dia}</span>
            {showAvailabilityDots && (
              <div className="absolute bottom-1.5 flex justify-center">
                <SkeletonCircle className="w-1 h-1" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
