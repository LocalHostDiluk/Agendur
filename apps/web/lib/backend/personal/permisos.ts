import { adminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/utils/api-error";
import { ROLE_CAPABILITIES, type NegocioAccess } from "@/lib/auth/negocio-access";
import {
  PERMISOS_REVOCABLES, ROLES_CONFIGURABLES, normalizarRevocados,
  type PermisoRevocable, type PermisosRevocados, type PermisosRolItem,
} from "@/lib/utils/personal-permisos";

function construirMatriz(revocados: PermisosRevocados): PermisosRolItem[] {
  return ROLES_CONFIGURABLES.map((rol) => ({
    rol,
    permisos: ROLE_CAPABILITIES[rol]
      .filter((cap) => !cap.startsWith("billing:") && !cap.startsWith("config:"))
      .map((cap) => {
        const editable = (PERMISOS_REVOCABLES as readonly string[]).includes(cap);
        return { id: cap, editable, concedido: !(editable && revocados[rol]?.includes(cap as PermisoRevocable)) };
      }),
  }));
}

export async function consultarPermisosRoles(access: NegocioAccess) {
  const { data, error } = await adminClient
    .from("negocios").select("permisos_revocados").eq("id", access.negocioId).maybeSingle();
  if (error && (error as { code?: string }).code !== "42703") throw error;
  const revocados = normalizarRevocados((data as { permisos_revocados?: unknown } | null)?.permisos_revocados);
  return { roles: construirMatriz(revocados), editable: access.role === "owner" };
}

/** Solo el dueño cambia permisos; solo se aceptan retiros de permisos que el rol tiene por defecto. */
export async function actualizarPermisosRoles(access: NegocioAccess, body: unknown) {
  if (access.role !== "owner") {
    return apiError("Solo el dueño del negocio puede cambiar permisos.", undefined, { status: 403, code: "BUSINESS_ACCESS_DENIED" });
  }
  const raw = (body as { revocados?: unknown } | null)?.revocados;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return apiError("Formato de permisos inválido.", undefined, { status: 400, code: "INVALID_PERMISSIONS" });
  }
  const normalizados = normalizarRevocados(raw);
  const revocados: PermisosRevocados = {};
  for (const rol of ROLES_CONFIGURABLES) {
    const propios = normalizados[rol]?.filter((cap) => ROLE_CAPABILITIES[rol].includes(cap));
    if (propios?.length) revocados[rol] = propios;
  }

  const { error } = await adminClient
    .from("negocios").update({ permisos_revocados: revocados }).eq("id", access.negocioId);
  if ((error as { code?: string } | null)?.code === "42703") {
    return apiError("Aplica la migración wave8 para guardar permisos.", undefined, { status: 503, code: "MIGRATION_PENDING" });
  }
  if (error) throw error;
  return { roles: construirMatriz(revocados), editable: true };
}
