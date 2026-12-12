"use client";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { StatusCell } from "@/components/ui/StatusCell";
import type { UnifiedColaborador } from "@/lib/types";
import type { getPersonalColaboradorDetails } from "@/lib/utils/personal-colaboradores";
import { PersonalAvatar } from "./PersonalAvatar";
import { PersonalRolBadge } from "./PersonalRolBadge";
import { PersonalServiciosList } from "./PersonalServiciosList";
interface PersonalColaboradorCardProps extends ReturnType<typeof getPersonalColaboradorDetails> {
  colab: UnifiedColaborador; canWriteStaff: boolean; acciones: ReactNode;
  onToggleActivo: (colab: UnifiedColaborador) => void;
}
export function PersonalColaboradorCard({ colab, sucursal, serviciosDelColab, citasAsignadas, esActivo,
  canWriteStaff, acciones, onToggleActivo }: PersonalColaboradorCardProps) {
  const nombreCompleto = `${colab.nombre} ${colab.apellido ?? ""}`.trim();
  return (
    <article aria-label={nombreCompleto} className={cn("bg-surface border rounded-2xl p-4 space-y-3 shadow-xs", esActivo ? "border-border" : "border-border/60 bg-surface-alt/40")}>
      <div className="flex items-start gap-3">
        <PersonalAvatar nombre={colab.nombre} apellido={colab.apellido} className="size-11 rounded-lg bg-gradient-to-br from-grape/20 to-grape/10 border border-grape/30 flex items-center justify-center text-grape font-bricolage font-bold text-base shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-bricolage font-bold text-sm text-text-primary truncate">{nombreCompleto}</h3>
          <PersonalRolBadge rol={colab.rol} />
        </div>
        <StatusCell
          isActivo={esActivo} activeText="Activo" inactiveText="Inactivo" canWrite={canWriteStaff} pausadoPorPlan={colab.pausado_por_plan}
          onToggle={() => onToggleActivo(colab)} switchLabel={`Cuenta activa: ${nombreCompleto}`}
          hint={esActivo ? "Desactivar colaborador" : "Activar colaborador"}
        />
      </div>
      <div className="space-y-1.5 text-xs text-text-secondary border-t border-border pt-2.5">
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
          <span className="font-medium text-text-primary">{sucursal?.nombre ?? "Todas las sedes"}</span>
        </div>
        {colab.telefono && (
          <div className="flex items-center gap-1.5 font-mono tabular-nums">
            <Phone className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
            <span>{colab.telefono}</span>
          </div>
        )}
        {colab.email && (
          <div className="flex items-center gap-1.5 min-w-0">
            <Mail className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
            <span className="truncate">{colab.email}</span>
          </div>
        )}
      </div>
      <PersonalServiciosList servicios={serviciosDelColab} max={4} />
      <div className="border-t border-border pt-2.5 flex items-center justify-between gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
          <Clock className="w-3.5 h-3.5 text-grape" aria-hidden="true" />
          <span className="font-mono tabular-nums font-bold text-text-primary">{citasAsignadas.length}</span>
          {citasAsignadas.length === 1 ? "cita" : "citas"}
        </span>
        {canWriteStaff && <div className="flex items-center gap-1.5">{acciones}</div>}
      </div>
    </article>
  );
}
