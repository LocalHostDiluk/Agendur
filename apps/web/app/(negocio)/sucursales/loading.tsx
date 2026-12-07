import { SkeletonBlock, SkeletonText } from "@/components/ui/Skeleton";

export function SucursalesLoading() {
  return (
    <div
      className="space-y-6 max-w-7xl mx-auto"
      aria-busy="true"
      aria-label="Cargando sucursales y servicios"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bricolage font-bold text-text-primary tracking-tight">
            Servicios y sucursales
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Administra las sedes físicas de tu negocio y el catálogo de servicios ofrecidos.
          </p>
        </div>
        <SkeletonBlock className="h-[44px] w-40 rounded-xl shrink-0" />
      </div>

      <div className="flex items-center gap-2 border-b border-border pb-3">
        <div className="inline-flex items-center p-1 bg-surface-alt/70 border border-border rounded-xl">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface shadow-xs">
            <SkeletonBlock className="w-4 h-4 rounded" />
            <SkeletonText className="w-16 h-4" />
            <SkeletonBlock className="w-5 h-4 rounded-full" />
          </div>
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg">
            <SkeletonBlock className="w-4 h-4 rounded" />
            <SkeletonText className="w-16 h-4" />
            <SkeletonBlock className="w-5 h-4 rounded-full" />
          </div>
        </div>
      </div>

      <div className="hidden sm:block rounded-2xl bg-surface border border-border overflow-hidden shadow-xs">
        <div className="divide-y divide-border p-4">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4 py-3.5">
              <div className="flex items-center gap-3 w-1/4">
                <SkeletonBlock className="w-9 h-9 rounded-xl shrink-0" />
                <SkeletonText className="w-32 h-4" />
              </div>
              <SkeletonText className="w-1/4 h-3.5" />
              <SkeletonText className="w-24 h-3.5" />
              <SkeletonBlock className="w-16 h-6 rounded-full" />
              <SkeletonBlock className="w-20 h-8 rounded-lg" />
            </div>
          ))}
        </div>
      </div>

      <div className="block sm:hidden space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-4 rounded-2xl bg-surface border border-border space-y-3.5">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2.5">
                <SkeletonBlock className="w-9 h-9 rounded-xl shrink-0" />
                <SkeletonText className="w-36 h-4" />
              </div>
              <SkeletonBlock className="w-16 h-5 rounded-full" />
            </div>
            <div className="space-y-2 pt-2 border-t border-border/60">
              <SkeletonText className="w-full h-3.5" />
              <SkeletonText className="w-2/3 h-3.5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default SucursalesLoading;
