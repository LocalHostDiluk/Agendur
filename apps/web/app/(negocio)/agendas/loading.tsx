import { SkeletonBlock, SkeletonText, SkeletonCircle } from "@/components/ui/Skeleton";
import { AgendaLoading } from "@/components/negocio/agendas/AgendaLoading";

const DIAS = [
  { nombre: "LUN", dia: 15 }, { nombre: "MAR", dia: 16 }, { nombre: "MIÉ", dia: 17 },
  { nombre: "JUE", dia: 18 }, { nombre: "VIE", dia: 19 }, { nombre: "SÁB", dia: 20 },
  { nombre: "DOM", dia: 21 },
];

export function AgendasLoading() {
  return (
    <div
      className="space-y-6 max-w-7xl mx-auto"
      aria-busy="true"
      aria-label="Cargando agendas y calendario"
    >
      {/* Encabezado y Acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bricolage font-bold text-text-primary tracking-tight">
            Calendario & Agendas
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Visualiza y administra las citas programadas por sucursal, fecha y
            horario.
          </p>
        </div>

        <SkeletonBlock className="h-[44px] w-44 rounded-xl shrink-0" />
      </div>

      {/* Barra de Control + tira compacta semanal de referencia (sin CLS vertical en móvil) */}
      <div className="p-4 rounded-2xl bg-surface border border-border shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <SkeletonBlock className="h-[36px] w-14 rounded-lg" />
            <SkeletonBlock className="h-[36px] w-16 rounded-lg" />
            <SkeletonBlock className="h-[36px] w-36 rounded-lg" />
            <SkeletonText className="h-4 w-48 ml-2" />
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-between lg:justify-end">
            <SkeletonBlock className="h-[36px] w-52 rounded-xl" />
            <SkeletonBlock className="h-[36px] w-40 rounded-xl" />
            <SkeletonBlock className="h-[36px] w-36 rounded-xl" />
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 pt-2 border-t border-border/60">
          {DIAS.map((item) => (
            <div key={item.nombre} className="flex flex-col items-center py-1">
              <span className="text-[10px] font-mono font-semibold text-text-secondary">
                {item.nombre}
              </span>
              <span className="text-xs font-bricolage font-bold text-text-primary leading-tight">
                {item.dia}
              </span>
              <SkeletonCircle className="w-1 h-1 mt-0.5" />
            </div>
          ))}
        </div>
      </div>

      {/* Cuerpo unificado con el modo por defecto "cronograma" */}
      <div className="space-y-3 min-h-[320px]">
        <div className="flex justify-between items-center px-1">
          <SkeletonText className="w-32 h-4" />
          <SkeletonText className="w-28 h-4" />
        </div>
        <AgendaLoading loadingCitas viewMode="cronograma" weekDays={[]} />
      </div>
    </div>
  );
}

export default AgendasLoading;
