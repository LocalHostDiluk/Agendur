import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarRevocados, type RolConfigurable } from "@/lib/utils/personal-permisos";

/** Permisos que el dueño retiró a `rol` en este negocio. Sin la columna (migración pendiente) no hay retiros. */
export async function cargarPermisosRevocados(negocioId: string, rol: RolConfigurable): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("negocios").select("permisos_revocados").eq("id", negocioId).maybeSingle();
  if (error) {
    if ((error as { code?: string }).code === "42703") return [];
    throw error;
  }
  return normalizarRevocados((data as { permisos_revocados?: unknown } | null)?.permisos_revocados)[rol] ?? [];
}
