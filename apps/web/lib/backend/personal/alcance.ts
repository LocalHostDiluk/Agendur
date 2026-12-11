import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { apiError } from "@/lib/utils/api-error";

type RolPersonal = "manager" | "receptionist" | "professional";

/**
 * Qué roles puede crear/editar/dar de baja cada rol con `staff:write`.
 * Nadie puede gestionar a su mismo nivel o superior: así un recepcionista no
 * puede ascenderse a gerente ni un gerente crear o desactivar a otro gerente.
 */
const ROLES_GESTIONABLES: Record<NegocioAccess["role"], readonly RolPersonal[]> = {
  owner: ["manager", "receptionist", "professional"],
  manager: ["receptionist", "professional"],
  receptionist: ["professional"],
  professional: [],
};

export function puedeGestionarRol(access: Pick<NegocioAccess, "role">, rol: unknown): boolean {
  return ROLES_GESTIONABLES[access.role].includes(rol as RolPersonal);
}

/** Sucursales que el usuario puede administrar (recepcionista/profesional: solo la suya). */
export function filtrarSucursalesPorAlcance(
  access: Pick<NegocioAccess, "sucursalId" | "sucursalIds">,
  sucursalIds: string[],
): string[] {
  const alcance = access.sucursalIds ?? (access.sucursalId ? [access.sucursalId] : null);
  return alcance ? sucursalIds.filter((id) => alcance.includes(id)) : sucursalIds;
}

export function sucursalFueraDeAlcance(
  access: Pick<NegocioAccess, "sucursalId" | "sucursalIds">,
  sucursalId: string | null | undefined,
): boolean {
  if (!sucursalId) return false;
  return filtrarSucursalesPorAlcance(access, [sucursalId]).length === 0;
}

export function rolNoGestionable() {
  return apiError("Tu rol no puede gestionar a este miembro del personal.", undefined, {
    status: 403, code: "STAFF_ROLE_FORBIDDEN",
  });
}

export function sucursalNoPermitida() {
  return apiError("Solo puedes gestionar personal de tu sucursal.", undefined, {
    status: 403, code: "STAFF_BRANCH_FORBIDDEN",
  });
}
