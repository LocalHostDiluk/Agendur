"use client";

import { Clock } from "lucide-react";
import { StatusCell } from "@/components/ui/StatusCell";
import { RowActions } from "@/components/ui/RowActions";
import { getServicioDuracion, formatServicioPrecio } from "@/lib/utils/sucursales-formatters";
import type { Servicio } from "@/lib/types";

interface SucursalesServiceCardProps {
  servicio: Servicio;
  isUpdating: boolean;
  canWrite?: boolean;
  onEdit?: (servicio: Servicio) => void;
  onToggleActivo: (id: string, isActivo: boolean) => void;
  onDelete: (servicio: Servicio) => void;
}

export function SucursalesServiceCard({
  servicio: s, isUpdating, canWrite = true, onEdit, onToggleActivo, onDelete,
}: SucursalesServiceCardProps) {
  const isActivo = s.activo !== false;
  return (
    <article className="p-4 rounded-2xl bg-surface border border-border shadow-xs space-y-3" aria-label={s.nombre}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h3 className="font-bricolage font-bold text-base text-text-primary">{s.nombre}</h3>
          {s.descripcion && <p className="text-xs text-text-secondary line-clamp-2">{s.descripcion}</p>}
        </div>
        <StatusCell
          isActivo={isActivo} activeText="ACTIVA" inactiveText="PAUSADA" canWrite={canWrite}
          onToggle={() => onToggleActivo(s.id, isActivo)} switchLabel={`Disponible para reservas: ${s.nombre}`}
          hint={isActivo ? "Pausar servicio" : "Activar servicio"} isBusy={isUpdating}
        />
      </div>
      <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/60 text-xs">
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-text-primary">
          <Clock className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
          {getServicioDuracion(s)} min
        </span>
        <span className="font-mono tabular-nums font-bold text-text-primary text-sm">
          ${formatServicioPrecio(s.precio)} <span className="text-[10px] text-text-muted font-normal">MXN</span>
        </span>
      </div>
      {canWrite && (
        <div className="pt-3 border-t border-border">
          <RowActions
            onEdit={() => onEdit?.(s)} onDelete={() => onDelete(s)}
            editLabel={`Editar servicio ${s.nombre}`} deleteLabel={`Eliminar servicio ${s.nombre}`}
          />
        </div>
      )}
    </article>
  );
}
