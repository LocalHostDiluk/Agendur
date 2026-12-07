import { SkeletonBlock, SkeletonText } from "@/components/ui/Skeleton";

export function NegocioLoading() {
  return (
    <div
      className="space-y-6 max-w-7xl mx-auto"
      aria-busy="true"
      aria-label="Cargando sección del panel"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonText className="w-56 h-8" />
          <SkeletonText className="w-80 max-w-full h-4" />
        </div>
        <SkeletonBlock className="w-40 h-10 rounded-md" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonBlock key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>

      <SkeletonBlock className="h-80 w-full rounded-xl" />
    </div>
  );
}

export default NegocioLoading;
