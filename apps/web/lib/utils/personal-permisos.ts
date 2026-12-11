/** Permisos que el dueño puede retirar a cada rol. Solo se pueden quitar, nunca otorgar de más. */
export const PERMISOS_REVOCABLES = ["appointments:write", "services:write", "branches:write", "staff:write"] as const;
export type PermisoRevocable = (typeof PERMISOS_REVOCABLES)[number];

export const ROLES_CONFIGURABLES = ["manager", "receptionist", "professional"] as const;
export type RolConfigurable = (typeof ROLES_CONFIGURABLES)[number];
export type PermisosRevocados = Partial<Record<RolConfigurable, PermisoRevocable[]>>;

export const ROL_LABELS: Record<RolConfigurable, string> = {
  manager: "Gerente",
  receptionist: "Recepcionista",
  professional: "Profesional",
};

export const PERMISO_LABELS: Record<string, string> = {
  "appointments:read": "Ver citas y agenda",
  "appointments:write": "Crear, reprogramar y cancelar citas",
  "branches:read": "Ver sucursales",
  "branches:write": "Editar sucursales y horarios",
  "services:read": "Ver catálogo de servicios",
  "services:write": "Editar servicios y precios",
  "staff:read": "Ver personal",
  "staff:write": "Invitar y editar personal",
};

export interface PermisosRolItem {
  rol: RolConfigurable;
  permisos: { id: string; concedido: boolean; editable: boolean }[];
}

/** Limpia el JSON guardado: solo roles conocidos y permisos revocables, sin duplicados. */
export function normalizarRevocados(raw: unknown): PermisosRevocados {
  const out: PermisosRevocados = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const rol of ROLES_CONFIGURABLES) {
    const lista = (raw as Record<string, unknown>)[rol];
    if (!Array.isArray(lista)) continue;
    const validos = PERMISOS_REVOCABLES.filter((p) => lista.includes(p));
    if (validos.length > 0) out[rol] = validos;
  }
  return out;
}
