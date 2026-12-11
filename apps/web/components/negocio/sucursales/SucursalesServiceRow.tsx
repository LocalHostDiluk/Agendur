"use client";

import { Clock } from "lucide-react";
import { StatusCell } from "@/components/ui/StatusCell";
import { RowActions } from "@/components/ui/RowActions";
import { getServicioDuracion, formatServicioPrecio } from "@/lib/utils/sucursales-formatters";
import type { Servicio } from "@/lib/types";

interface SucursalesServiceRowProps {
  servicio: Servicio;
  isUpdating: boolean;
  canWrite?: boolean;
  onEdit?: (servicio: Servicio) => void;
  onToggleActivo: (id: string, isActivo: boolean) => void;
  onDelete: (servicio: Servicio) => void;
}

export function SucursalesServiceRow({
  servicio: s, isUpdating, canWrite = true, onEdit, onToggleActivo, onDelete,
}: SucursalesServiceRowProps) {
  const isActivo = s.activo !== false;
  return (
    <tr className="hover:bg-surface-alt/50 transition-colors">
      <th scope="row" className="py-3.5 px-4 sm:px-6 font-normal text-left">
        <span className="font-semibold text-text-primary block">{s.nombre}</span>
        {s.descripcion && <p className="text-xs text-text-secondary line-clamp-1 max-w-xs lg:max-w-md">{s.descripcion}</p>}
      </th>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs text-text-primary">
          <Clock className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
          {getServicioDuracion(s)} min
        </span>
      </td>
      <td className="py-3.5 px-4 text-right whitespace-nowrap">
        <span className="font-mono tabular-nums font-bold text-text-primary">
          ${formatServicioPrecio(s.precio)} <span className="text-[10px] text-text-muted font-normal">MXN</span>
        </span>
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <StatusCell
          isActivo={isActivo} activeText="ACTIVA" inactiveText="PAUSADA" canWrite={canWrite}
          onToggle={() => onToggleActivo(s.id, isActivo)} switchLabel={`Disponible para reservas: ${s.nombre}`}
          hint={isActivo ? "Pausar servicio" : "Activar servicio"} isBusy={isUpdating}
        />
      </td>
      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
        {canWrite && (
          <RowActions
            onEdit={() => onEdit?.(s)} onDelete={() => onDelete(s)}
            editLabel={`Editar servicio ${s.nombre}`} deleteLabel={`Eliminar servicio ${s.nombre}`}
          />
        )}
      </td>
    </tr>
  );
}
