import { SkeletonBlock, SkeletonText } from "@/components/ui/Skeleton";

export function DashboardLoading() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto" aria-busy="true" aria-label="Cargando panel de control">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-surface border border-border rounded-xl p-6 shadow-xs flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <SkeletonBlock className="w-36 h-5 rounded-full" />
            <SkeletonText className="w-64 max-w-full h-8" />
            <p className="text-xs sm:text-sm text-text-secondary max-w-xl leading-relaxed">Consulta el resumen operativo de tu negocio, tus citas del día y la actividad de tus sucursales.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SkeletonBlock className="w-40 h-9 rounded-md" />
            <SkeletonBlock className="w-36 h-9 rounded-md" />
          </div>
        </div>
        <div className="lg:col-span-4 bg-surface border border-border rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <SkeletonText className="w-32 h-3" />
            <SkeletonBlock className="w-16 h-5 rounded-full" />
          </div>
          <div className="space-y-2">
            <SkeletonText className="w-28 h-7" />
            <SkeletonText className="w-40 h-3" />
          </div>
          <SkeletonBlock className="w-full h-9 rounded-md" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-surface border border-border rounded-xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <SkeletonText className="w-[84px] h-[12px]" />
              <SkeletonBlock className="w-8 h-8 rounded-lg" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <SkeletonBlock className="w-[120px] h-[32px]" />
              <SkeletonBlock className="w-[50px] h-[18px] rounded-full" />
            </div>
            <SkeletonText className="w-[110px] h-[11px]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((i) => (
          <div key={i} className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-xs min-w-0 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <SkeletonText className="w-32 h-5" />
                <SkeletonText className="w-48 h-3" />
              </div>
              <SkeletonBlock className="w-24 h-7 rounded-md" />
            </div>
            <SkeletonBlock className="h-[260px] w-full rounded-lg" />
          </div>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <SkeletonText className="w-48 h-5" />
            <SkeletonText className="w-72 max-w-full h-3" />
          </div>
          <SkeletonBlock className="w-36 h-8 rounded-md" />
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 bg-surface-alt text-text-secondary text-[12px] font-medium uppercase border-b border-border z-10">
              <tr>
                {["Cliente", "Sede / Sucursal", "Servicio", "Fecha y Hora", "Precio"].map((col) => (
                  <th key={col} className="py-3 px-4">{col}</th>
                ))}
                <th className="py-3 px-4 text-right">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {[1, 2, 3, 4, 5].map((row) => (
                <tr key={row} className="h-12">
                  <td className="py-3 px-4"><SkeletonText className="h-3.5 w-[70%]" /></td>
                  {["50%", "70%", "40%", "30%"].map((width, idx) => (
                    <td key={idx} className="py-3 px-4"><SkeletonText className="h-3" style={{ width }} /></td>
                  ))}
                  <td className="py-3 px-4 text-right"><SkeletonBlock className="h-5 w-20 rounded-full ml-auto" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default DashboardLoading;
