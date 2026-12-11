"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { usePermisosRoles, useUpdatePermisosRoles } from "@/lib/hooks/use-permisos-roles";
import { notify } from "@/lib/utils/toast";
import type { PermisoRevocable, PermisosRevocados, PermisosRolItem } from "@/lib/utils/personal-permisos";
import { PersonalRolCard } from "./PersonalRolCard";

function aRevocados(roles: PermisosRolItem[]): PermisosRevocados {
  const out: PermisosRevocados = {};
  for (const r of roles) {
    const quitados = r.permisos.filter((p) => p.editable && !p.concedido).map((p) => p.id as PermisoRevocable);
    if (quitados.length) out[r.rol] = quitados;
  }
  return out;
}

export function PersonalRolesEditor() {
  const { data, isLoading, isError, refetch } = usePermisosRoles();
  const guardar = useUpdatePermisosRoles();
  const [borrador, setBorrador] = useState<PermisosRolItem[] | null>(null);
  const roles = borrador ?? data?.roles ?? [];
  const editable = Boolean(data?.editable);

  if (isLoading) return <p className="text-xs text-text-secondary">Cargando permisos…</p>;
  if (isError) {
    return (
      <div className="flex items-center gap-2 text-xs text-text-secondary">
        <span>No se pudieron cargar los permisos.</span>
        <Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>
      </div>
    );
  }

  const toggle = (rol: string, permisoId: string) =>
    setBorrador(roles.map((r) => r.rol !== rol ? r : {
      ...r, permisos: r.permisos.map((p) => (p.id === permisoId && p.editable ? { ...p, concedido: !p.concedido } : p)),
    }));

  const onGuardar = async () => {
    try {
      await guardar.mutateAsync(aRevocados(roles));
      setBorrador(null);
      notify.success("Permisos actualizados", "Los cambios aplican en la siguiente acción de cada colaborador.");
    } catch (error) {
      notify.error(error, "No se pudieron guardar los permisos.");
    }
  };

  return (
    <div className="space-y-4">
      {roles.map((item) => (
        <PersonalRolCard key={item.rol} item={item} puedeEditar={editable} onToggle={(id) => toggle(item.rol, id)} />
      ))}
      {editable ? (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" disabled={!borrador} onClick={() => setBorrador(null)}>Descartar</Button>
          <Button size="sm" disabled={!borrador || guardar.isPending} onClick={onGuardar}>
            {guardar.isPending ? "Guardando…" : "Guardar permisos"}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-text-muted">Solo el dueño del negocio puede cambiar permisos.</p>
      )}
    </div>
  );
}
