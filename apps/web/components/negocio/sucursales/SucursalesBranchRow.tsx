"use client";

import { Store, Phone, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { StatusCell } from "@/components/ui/StatusCell";
import { RowActions } from "@/components/ui/RowActions";
import {
  formatSucursalLocation,
  getSucursalPersonalCount,
  type SucursalWithPersonal,
} from "@/lib/utils/sucursales-formatters";

interface SucursalesBranchRowProps {
  sucursal: SucursalWithPersonal;
  canWrite?: boolean;
  isUpdating?: boolean;
  onEdit?: (sucursal: SucursalWithPersonal) => void;
  onToggleActiva?: (sucursal: SucursalWithPersonal) => void;
  onDelete: (sucursal: SucursalWithPersonal) => void;
}

export function SucursalesBranchRow({
  sucursal: suc, canWrite = true, isUpdating = false, onEdit, onToggleActiva, onDelete,
}: SucursalesBranchRowProps) {
  return (
    <tr className="hover:bg-surface-alt/50 transition-colors">
      <th scope="row" className="py-3.5 px-4 sm:px-6 font-normal text-left">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-grape-soft text-grape flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-text-primary truncate">{suc.nombre}</span>
              {suc.es_matriz && <Badge variant="neutral" size="sm" dot={false}>MATRIZ</Badge>}
            </div>
            <p className="text-xs text-text-secondary truncate max-w-xs lg:max-w-md">{formatSucursalLocation(suc)}</p>
          </div>
        </div>
      </th>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <span className="font-mono tabular-nums text-xs text-text-primary inline-flex items-center gap-1.5">
          <Phone className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
          {suc.telefono}
        </span>
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
          <Users className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
          {getSucursalPersonalCount(suc)} Profesionales
        </span>
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <StatusCell
          isActivo={suc.activa} activeText="ACTIVA" inactiveText="INACTIVA" canWrite={canWrite} pausadoPorPlan={suc.pausada_por_plan}
          onToggle={() => onToggleActiva?.(suc)} switchLabel={`Disponible para reservas: ${suc.nombre}`}
          hint={suc.es_matriz ? "La sucursal matriz no puede pausarse" : suc.activa ? "Pausar sucursal" : "Activar sucursal"}
          disabled={Boolean(suc.es_matriz)} isBusy={isUpdating}
        />
      </td>
      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
        {canWrite && (
          <RowActions
            onEdit={() => onEdit?.(suc)} onDelete={() => onDelete(suc)}
            editLabel={`Editar sucursal ${suc.nombre}`} deleteLabel={`Eliminar sucursal ${suc.nombre}`}
          />
        )}
      </td>
    </tr>
  );
}
