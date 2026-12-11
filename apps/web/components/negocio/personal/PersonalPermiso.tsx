import { PERMISO_LABELS } from "@/lib/utils/personal-permisos";

interface PersonalPermisoProps {
  inputId: string;
  perm: { id: string; concedido: boolean; editable: boolean };
  puedeEditar: boolean;
  onToggle: () => void;
}

export function PersonalPermiso({ inputId, perm, puedeEditar, onToggle }: PersonalPermisoProps) {
  const habilitado = puedeEditar && perm.editable;
  return (
    <label
      htmlFor={inputId}
      className={`flex items-center gap-2 p-2 rounded-lg bg-surface border border-border text-xs ${habilitado ? "cursor-pointer" : ""}`}
    >
      <input
        id={inputId}
        type="checkbox"
        disabled={!habilitado}
        checked={perm.concedido}
        onChange={onToggle}
        className="rounded text-grape focus-visible:outline-2 focus-visible:outline-grape shrink-0 disabled:opacity-60"
      />
      <span className={`truncate ${perm.concedido ? "text-text-primary font-medium" : "text-text-muted line-through"}`}>
        {PERMISO_LABELS[perm.id] ?? perm.id}
      </span>
      {!perm.editable && <span className="ml-auto shrink-0 text-[10px] text-text-muted">Base</span>}
    </label>
  );
}
