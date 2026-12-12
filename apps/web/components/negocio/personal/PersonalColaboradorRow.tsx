"use client";
import { MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { StatusCell } from "@/components/ui/StatusCell";
import type { UnifiedColaborador } from "@/lib/types";
import type { getPersonalColaboradorDetails } from "@/lib/utils/personal-colaboradores";
import { PersonalAvatar } from "./PersonalAvatar";
import { PersonalRolBadge } from "./PersonalRolBadge";
import { PersonalServiciosList } from "./PersonalServiciosList";
interface PersonalColaboradorRowProps extends ReturnType<typeof getPersonalColaboradorDetails> {
  colab: UnifiedColaborador; canWriteStaff: boolean; acciones: ReactNode;
  onToggleActivo: (colab: UnifiedColaborador) => void;
}
export function PersonalColaboradorRow({ colab, sucursal, serviciosDelColab, citasAsignadas, esActivo,
  canWriteStaff, acciones, onToggleActivo }: PersonalColaboradorRowProps) {
  const nombreCompleto = `${colab.nombre} ${colab.apellido ?? ""}`.trim();
  return (
    <tr className="hover:bg-surface-alt/50 transition-colors">
      <th scope="row" className="p-3.5 font-normal text-left">
        <div className="flex items-center gap-3 min-w-0">
          <PersonalAvatar nombre={colab.nombre} apellido={colab.apellido} className="size-9 rounded-lg bg-gradient-to-br from-grape/20 to-grape/10 border border-grape/30 flex items-center justify-center text-grape font-bricolage font-bold text-sm shrink-0" />
          <div className="min-w-0">
            <p className="font-bricolage font-bold text-sm text-text-primary truncate">{nombreCompleto}</p>
            {colab.email && <p className="text-xs text-text-muted truncate">{colab.email}</p>}
            {colab.telefono && <p className="text-[11px] font-mono tabular-nums text-text-muted truncate">{colab.telefono}</p>}
          </div>
        </div>
      </th>
      <td className="p-3.5"><PersonalRolBadge rol={colab.rol} /></td>
      <td className="p-3.5">
        {sucursal ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
            <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
            <span className="truncate">{sucursal.nombre}</span>
          </span>
        ) : (
          <span className="text-xs text-text-muted italic">Todas las sedes</span>
        )}
      </td>
      <td className="p-3.5"><PersonalServiciosList servicios={serviciosDelColab} /></td>
      <td className="p-3.5 text-center">
        <span className="font-mono tabular-nums text-xs font-bold text-text-primary">{citasAsignadas.length}</span>
      </td>
      <td className="p-3.5 whitespace-nowrap">
        <StatusCell
          isActivo={esActivo} activeText="Activo" inactiveText="Inactivo" canWrite={canWriteStaff} pausadoPorPlan={colab.pausado_por_plan}
          onToggle={() => onToggleActivo(colab)} switchLabel={`Cuenta activa: ${nombreCompleto}`}
          hint={esActivo ? "Desactivar colaborador" : "Activar colaborador"}
        />
      </td>
      <td className="p-3.5 whitespace-nowrap">
        {canWriteStaff && <div className="flex items-center justify-end gap-1.5">{acciones}</div>}
      </td>
    </tr>
  );
}
