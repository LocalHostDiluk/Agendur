import { SkeletonBlock, SkeletonText, SkeletonCircle } from "@/components/ui/Skeleton";

export function ReportesLoading() {
  return (
    <div
      className="space-y-6 max-w-7xl mx-auto pb-12"
      aria-busy="true"
      aria-label="Cargando módulo de reportes y analítica"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bricolage font-bold text-text-primary tracking-tight">
            Reportes y Analítica
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Visualiza métricas operativas reales, rendimiento de sucursales, demanda de servicios y equipo.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <SkeletonBlock className="h-10 w-32 rounded-[var(--radius-md)]" />
          <SkeletonBlock className="h-10 w-32 rounded-[var(--radius-md)]" />
        </div>
      </div>

      <div className="p-4 rounded-xl bg-surface border border-border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <SkeletonBlock className="h-9 w-28 rounded-[var(--radius-sm)]" />
          <SkeletonBlock className="h-9 w-28 rounded-[var(--radius-sm)]" />
          <SkeletonBlock className="h-9 w-24 rounded-[var(--radius-sm)]" />
          <SkeletonBlock className="h-9 w-28 rounded-[var(--radius-sm)]" />
        </div>
        <SkeletonBlock className="h-9 w-48 rounded-[var(--radius-sm)]" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="p-5 sm:p-6 rounded-2xl bg-surface border border-border space-y-3">
            <div className="flex items-center justify-between">
              <SkeletonText className="w-32 h-3.5" />
              <SkeletonCircle className="size-8" />
            </div>
            <SkeletonBlock className="w-32 h-9 rounded" />
            <SkeletonText className="w-40 h-3" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-2xl bg-surface border border-border space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="space-y-1">
              <SkeletonText className="w-44 h-5" />
              <SkeletonText className="w-56 h-3.5" />
            </div>
            <SkeletonCircle className="size-8" />
          </div>
          <SkeletonBlock className="h-[280px] w-full rounded-xl" />
        </div>

        <div className="lg:col-span-6 p-6 rounded-2xl bg-surface border border-border space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="space-y-1">
              <SkeletonText className="w-44 h-5" />
              <SkeletonText className="w-56 h-3.5" />
            </div>
            <SkeletonCircle className="size-8" />
          </div>
          <SkeletonBlock className="h-[280px] w-full rounded-xl" />
        </div>

        <div className="lg:col-span-12 p-6 rounded-2xl bg-surface border border-border space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="space-y-1">
              <SkeletonText className="w-48 h-5" />
              <SkeletonText className="w-72 h-3.5" />
            </div>
            <SkeletonCircle className="size-8" />
          </div>
          <SkeletonBlock className="h-[300px] w-full rounded-xl" />
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-surface border border-border space-y-3">
        <SkeletonText className="w-48 h-5" />
        <SkeletonBlock className="h-36 w-full rounded-xl" />
      </div>
    </div>
  );
}

export default ReportesLoading;
