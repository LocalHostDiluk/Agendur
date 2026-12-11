import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { ROL_LABELS, type PermisosRolItem } from "@/lib/utils/personal-permisos";
import { PersonalPermiso } from "./PersonalPermiso";

const ROL_VARIANT: Record<PermisosRolItem["rol"], BadgeVariant> = {
  manager: "grape",
  receptionist: "neutral",
  professional: "info",
};

interface PersonalRolCardProps {
  item: PermisosRolItem;
  puedeEditar: boolean;
  onToggle: (permisoId: string) => void;
}

export function PersonalRolCard({ item, puedeEditar, onToggle }: PersonalRolCardProps) {
  return (
    <div className="bg-surface-alt/40 border border-border rounded-xl p-4 space-y-3">
      <Badge variant={ROL_VARIANT[item.rol]} size="md" dot>
        {ROL_LABELS[item.rol]}
      </Badge>
      <div className="space-y-2 pt-2 border-t border-border">
        <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider block">
          Permisos del rol
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {item.permisos.map((perm) => (
            <PersonalPermiso
              key={perm.id}
              inputId={`permiso-${item.rol}-${perm.id.replace(":", "-")}`}
              perm={perm}
              puedeEditar={puedeEditar}
              onToggle={() => onToggle(perm.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
