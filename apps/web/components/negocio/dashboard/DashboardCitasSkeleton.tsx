import { SkeletonBlock, SkeletonText } from "@/components/ui/Skeleton";
import { DashboardCitaSkeletonRow } from "./DashboardCitaSkeletonRow";

export function DashboardCitasSkeleton() {
  return (
    <>
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="sticky top-0 bg-surface-alt text-text-secondary text-[12px] font-medium tracking-normal uppercase border-b border-border z-10">
            <tr>
              <th className="py-3 px-4">Folio</th>
              <th className="py-3 px-4">Cliente</th>
              <th className="py-3 px-4">Sede / Sucursal</th>
              <th className="py-3 px-4">Servicio</th>
              <th className="py-3 px-4">Fecha y Hora</th>
              <th className="py-3 px-4">Precio</th>
              <th className="py-3 px-4 text-right">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {[...Array(5)].map((_, i) => (
              <DashboardCitaSkeletonRow key={i} i={i} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="sm:hidden space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-surface border border-border rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <SkeletonText className="h-3.5 w-32" />
              <SkeletonBlock className="h-5 w-20 rounded-full" />
            </div>
            <SkeletonText className="h-3 w-44" />
            <div className="flex items-center justify-between pt-1">
              <SkeletonText className="h-3 w-24" />
              <SkeletonText className="h-3.5 w-16" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
