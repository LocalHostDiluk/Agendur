"use client";

import { memo, useState } from "react";
import { Plus, Users } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { SkeletonBlock, SkeletonCircle, SkeletonText } from "@/components/ui/Skeleton";
import type { CreatePersonalPayload, PersonalRol, UpdatePersonalPayload } from "@/lib/hooks/use-negocio-mutations";
import type { PersonalMiembro } from "@/lib/hooks/use-negocio-queries";
import type { Profesional, Sucursal } from "@/lib/types";
import { ConfiguracionRolesMatrix } from "./ConfiguracionRolesMatrix";

export interface ConfiguracionTabUsuariosProps {
  ownerNombres?: string | null; ownerApellidos?: string | null; ownerEmail?: string | null;
  profesionales?: Profesional[]; personal?: PersonalMiembro[]; sucursales?: Sucursal[];
  canWriteStaff?: boolean; isLoading?: boolean;
  onAddPersonal?: (payload: CreatePersonalPayload) => Promise<void>;
  onUpdatePersonal?: (payload: UpdatePersonalPayload) => Promise<void>;
}

const ROLE_LABELS: Record<PersonalRol, string> = { manager: "Administrador", receptionist: "Recepcionista", professional: "Profesional" };
const FIELD_CLASS = "w-full px-3 py-2 rounded-[var(--radius-sm)] bg-surface border border-border text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";
const INITIAL_INVITE = { open: false, email: "", rol: "receptionist" as PersonalRol, sucursalId: "", nombre: "", apellido: "", submitting: false };

function buildStaffRows(personal?: PersonalMiembro[], profesionales?: Profesional[]) {
  if (personal) return personal.map((m) => ({ ...m, editable: true, rolLabel: ROLE_LABELS[m.rol] }));
  return (profesionales ?? []).map((p) => ({
    id: p.id, kind: "professional" as const, editable: false, nombre: p.nombre, apellido: p.apellido ?? "", email: p.email ?? "",
    rol: "professional" as const, rolLabel: p.cargo || "Profesional", sucursalId: p.sucursal_id ?? p.sucursalId ?? null, activo: p.activo !== false,
  }));
}

export const ConfiguracionTabUsuarios = memo(function ConfiguracionTabUsuarios({
  ownerNombres, ownerApellidos, ownerEmail, profesionales, personal, sucursales, canWriteStaff = false, isLoading = false, onAddPersonal, onUpdatePersonal,
}: ConfiguracionTabUsuariosProps) {
  const [invite, setInvite] = useState(INITIAL_INVITE);
  const setField = <K extends keyof typeof INITIAL_INVITE>(key: K, value: (typeof INITIAL_INVITE)[K]) => setInvite((p) => ({ ...p, [key]: value }));
  const branchId = invite.sucursalId || sucursales?.[0]?.id || "";
  const needsBranch = invite.rol !== "manager";
  const canSubmit = Boolean(onAddPersonal && invite.email.trim() && (!needsBranch || branchId) && (invite.rol !== "professional" || (invite.nombre.trim() && invite.apellido.trim())));
  const rows = buildStaffRows(personal, profesionales);
  const textFields = [
    { id: "invite-staff-email", label: "Correo de cuenta", type: "email", value: invite.email, key: "email" as const, ph: "colaborador@correo.com" },
    ...(invite.rol === "professional"
      ? [{ id: "invite-staff-nombre", label: "Nombre", type: "text", value: invite.nombre, key: "nombre" as const, ph: "Nombre" },
         { id: "invite-staff-apellido", label: "Apellido", type: "text", value: invite.apellido, key: "apellido" as const, ph: "Apellido" }]
      : []),
  ];

  const handleInvite = async () => {
    if (!onAddPersonal || !canSubmit) return;
    setField("submitting", true);
    try {
      await onAddPersonal({ email: invite.email.trim(), rol: invite.rol, sucursalId: needsBranch ? branchId : undefined, ...(invite.rol === "professional" ? { nombre: invite.nombre.trim(), apellido: invite.apellido.trim() } : {}) });
      setInvite(INITIAL_INVITE);
    } finally { setField("submitting", false); }
  };

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2"><Users className="w-5 h-5 text-grape" /><h2 className="font-bricolage font-bold text-lg text-text-primary">Equipo y Permisos de Acceso</h2></div>
            <p className="text-xs text-text-secondary mt-1">Administra quién puede acceder al panel, gestionar citas, servicios y reportes comerciales.</p>
          </div>
          <Button type="button" variant="secondary" size="sm" disabled={!canWriteStaff} onClick={() => setField("open", !invite.open)} className="gap-1.5 shrink-0">
            <Plus className="w-4 h-4" /><span>Invitar usuario</span>
          </Button>
        </div>

        {invite.open && canWriteStaff && (
          <div className="p-4 rounded-xl bg-surface-alt border border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            {textFields.map((f) => (
              <div key={f.id} className="space-y-1">
                <label htmlFor={f.id} className="text-xs font-medium text-text-secondary">{f.label}</label>
                <input id={f.id} type={f.type} value={f.value} onChange={(e) => setField(f.key, e.target.value)} placeholder={f.ph} className={FIELD_CLASS} />
              </div>
            ))}
            <div className="space-y-1">
              <label htmlFor="invite-staff-rol" className="text-xs font-medium text-text-secondary">Rol</label>
              <select id="invite-staff-rol" value={invite.rol} onChange={(e) => setField("rol", e.target.value as PersonalRol)} className={FIELD_CLASS}>
                <option value="manager">Administrador</option><option value="receptionist">Recepcionista</option><option value="professional">Profesional</option>
              </select>
            </div>
            {needsBranch && (
              <div className="space-y-1">
                <label htmlFor="invite-staff-branch" className="text-xs font-medium text-text-secondary">Sucursal</label>
                <select id="invite-staff-branch" value={branchId} onChange={(e) => setField("sucursalId", e.target.value)} className={FIELD_CLASS}>
                  {(sucursales ?? []).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" isLoading={invite.submitting} disabled={!canSubmit} onClick={handleInvite}>Vincular usuario</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setField("open", false)}>Cancelar</Button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-surface-alt border-b border-border text-xs font-medium text-text-secondary"><th className="py-3 px-4">Usuario o colaborador</th><th className="py-3 px-4">Rol asignado</th><th className="py-3 px-4">Sucursal</th><th className="py-3 px-4">Estado</th><th className="py-3 px-4 text-right">Acciones</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr className="hover:bg-surface-alt/50 transition-colors">
                <td className="py-3 px-4"><div className="flex items-center gap-3"><div className="size-9 rounded-full bg-grape-soft text-grape font-mono font-bold flex items-center justify-center text-xs shrink-0">{ownerNombres?.[0] || "P"}{ownerApellidos?.[0] || "R"}</div><div><p className="font-medium text-text-primary">{ownerNombres ? `${ownerNombres} ${ownerApellidos || ""}`.trim() : "Propietario del Negocio"}</p><p className="text-xs text-text-secondary font-mono">{ownerEmail || "owner@agendur.com"}</p></div></div></td>
                <td className="py-3 px-4"><Badge variant="grape" size="sm" dot>Propietario</Badge></td>
                <td className="py-3 px-4 text-xs text-text-secondary">Todas las sedes</td>
                <td className="py-3 px-4"><Badge variant="success" size="sm" dot>Activo</Badge></td>
                <td className="py-3 px-4 text-right"><span className="text-xs text-text-muted font-medium select-none">Acceso total</span></td>
              </tr>
              {rows.map((m) => (
                <tr key={`${m.kind}-${m.id}`} className="hover:bg-surface-alt/50 transition-colors">
                  <td className="py-3 px-4"><div className="flex items-center gap-3"><div className="size-9 rounded-full bg-surface-alt border border-border text-text-secondary font-mono font-bold flex items-center justify-center text-xs shrink-0">{m.nombre?.[0] || "C"}{m.apellido?.[0] || "L"}</div><div><p className="font-medium text-text-primary">{`${m.nombre} ${m.apellido}`.trim() || m.email || "Colaborador"}</p><p className="text-xs text-text-secondary font-mono">{m.email || "colaborador@negocio.com"}</p></div></div></td>
                  <td className="py-3 px-4">
                    {canWriteStaff && m.editable && m.kind === "collaborator" && onUpdatePersonal ? (
                      <select aria-label={`Rol de ${m.nombre || m.email}`} value={m.rol} className="px-2.5 py-1 rounded-[var(--radius-sm)] bg-surface border border-border text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape" onChange={(e) => {
                        const nextRol = e.target.value as "manager" | "receptionist";
                        onUpdatePersonal({ id: m.id, kind: "collaborator", rol: nextRol, sucursalId: nextRol === "receptionist" ? (m.sucursalId || sucursales?.[0]?.id) : undefined });
                      }}><option value="manager">Administrador</option><option value="receptionist">Recepcionista</option></select>
                    ) : <Badge variant="neutral" size="sm" dot>{m.rolLabel}</Badge>}
                  </td>
                  <td className="py-3 px-4 text-xs text-text-secondary">{m.rol === "manager" ? "Todas las sedes" : (sucursales?.find((s) => s.id === m.sucursalId)?.nombre || "Sede asignada")}</td>
                  <td className="py-3 px-4"><Badge variant={m.activo ? "success" : "neutral"} size="sm" dot>{m.activo ? "Activo" : "Inactivo"}</Badge></td>
                  <td className="py-3 px-4 text-right">
                    {canWriteStaff && m.editable && onUpdatePersonal ? (
                      <Button type="button" variant="ghost" size="sm" onClick={() => onUpdatePersonal({ id: m.id, kind: m.kind, activo: !m.activo })}>{m.activo ? "Desactivar" : "Activar"}</Button>
                    ) : <span className="text-xs text-text-muted">Solo lectura</span>}
                  </td>
                </tr>
              ))}
              {isLoading && rows.length === 0 && [1, 2].map((skeletonRow) => (
                <tr key={`skeleton-${skeletonRow}`}>
                  <td className="py-3 px-4"><div className="flex items-center gap-3"><SkeletonCircle className="size-9 shrink-0" /><div className="space-y-1.5"><SkeletonText className="w-32 h-3.5" /><SkeletonText className="w-40 h-3" /></div></div></td>
                  <td className="py-3 px-4"><SkeletonBlock className="w-24 h-5 rounded-full" /></td>
                  <td className="py-3 px-4"><SkeletonText className="w-24 h-3.5" /></td>
                  <td className="py-3 px-4"><SkeletonBlock className="w-16 h-5 rounded-full" /></td>
                  <td className="py-3 px-4 text-right"><SkeletonText className="w-16 h-3.5 ml-auto" /></td>
                </tr>
              ))}
              {!isLoading && rows.length === 0 && <tr><td colSpan={5} className="py-4 px-4 text-center text-xs text-text-muted">Aún no hay especialistas adicionales registrados en el equipo.</td></tr>}
            </tbody>
          </table>
        </div>
        <ConfiguracionRolesMatrix /></div></div>);});
