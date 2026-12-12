"use client";

import { Store } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { StatusCell } from "@/components/ui/StatusCell";
import { RowActions } from "@/components/ui/RowActions";
import {
  formatSucursalLocation,
  getSucursalPersonalCount,
  type SucursalWithPersonal,
} from "@/lib/utils/sucursales-formatters";

interface SucursalesBranchCardProps {
  sucursal: SucursalWithPersonal;
  canWrite?: boolean;
  isUpdating?: boolean;
  onEdit?: (sucursal: SucursalWithPersonal) => void;
  onToggleActiva?: (sucursal: SucursalWithPersonal) => void;
  onDelete: (sucursal: SucursalWithPersonal) => void;
}

export function SucursalesBranchCard({
  sucursal: suc, canWrite = true, isUpdating = false, onEdit, onToggleActiva, onDelete,
}: SucursalesBranchCardProps) {
  return (
    <article className="p-4 rounded-2xl bg-surface border border-border shadow-xs space-y-3" aria-label={suc.nombre}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-grape-soft text-grape flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bricolage font-bold text-base text-text-primary leading-tight truncate">{suc.nombre}</h3>
            {suc.es_matriz && <Badge variant="neutral" size="sm" dot={false} className="mt-1">MATRIZ</Badge>}
          </div>
        </div>
        <StatusCell
          isActivo={suc.activa} activeText="ACTIVA" inactiveText="INACTIVA" canWrite={canWrite} pausadoPorPlan={suc.pausada_por_plan}
          onToggle={() => onToggleActiva?.(suc)} switchLabel={`Disponible para reservas: ${suc.nombre}`}
          hint={suc.es_matriz ? "La sucursal matriz no puede pausarse" : suc.activa ? "Pausar sucursal" : "Activar sucursal"}
          disabled={Boolean(suc.es_matriz)} isBusy={isUpdating}
        />
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 pt-3 border-t border-border/60 text-xs">
        <dt className="text-text-muted font-medium">Dirección:</dt>
        <dd className="text-text-secondary text-right">{formatSucursalLocation(suc)}</dd>
        <dt className="text-text-muted font-medium">Teléfono:</dt>
        <dd className="font-mono tabular-nums text-text-primary font-semibold text-right">{suc.telefono}</dd>
        <dt className="text-text-muted font-medium">Equipo:</dt>
        <dd className="text-text-secondary text-right">{getSucursalPersonalCount(suc)} Profesionales</dd>
      </dl>
      {canWrite && (
        <div className="pt-3 border-t border-border">
          <RowActions
            onEdit={() => onEdit?.(suc)} onDelete={() => onDelete(suc)}
            editLabel={`Editar sucursal ${suc.nombre}`} deleteLabel={`Eliminar sucursal ${suc.nombre}`}
          />
        </div>
      )}
    </article>
  );
}
