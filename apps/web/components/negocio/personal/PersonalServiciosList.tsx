import type { Servicio } from "@/lib/types";
import { PersonalServicioBadge } from "./PersonalServicioBadge";

interface PersonalServiciosListProps {
  servicios: Servicio[];
  max?: number;
}

/** Especialidades compactas: muestra las primeras y resume el resto como "+N". */
export function PersonalServiciosList({ servicios, max = 3 }: PersonalServiciosListProps) {
  if (servicios.length === 0) {
    return <span className="text-xs text-text-muted italic">Sin servicios asignados</span>;
  }
  const visibles = servicios.slice(0, max);
  const resto = servicios.slice(max);
  return (
    <div className="flex flex-wrap gap-1 max-w-xs">
      {visibles.map((serv) => <PersonalServicioBadge key={serv.id} serv={serv} />)}
      {resto.length > 0 && (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-[11px] bg-grape-soft text-grape font-semibold"
          title={resto.map((s) => s.nombre).join(", ")}
        >
          +{resto.length} más
        </span>
      )}
    </div>
  );
}
