import { adminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/utils/api-error";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { getNegocioSucursalesIds } from "./consultar-profesionales";
import { filtrarSucursalesPorAlcance, puedeGestionarRol, rolNoGestionable } from "@/lib/backend/personal/alcance";

async function borrarUsuarioAuth(usuarioId: string | null | undefined): Promise<void> {
  if (!usuarioId) return;
  try {
    await adminClient.auth.admin.deleteUser(usuarioId);
  } catch {
    // Si el usuario de Auth ya no existe, ignorar y continuar
  }
}

export async function eliminarProfesional(access: NegocioAccess, id: string | null) {
  const negocio = { id: access.negocioId };

  if (!id || typeof id !== "string" || !id.trim()) {
    return apiError("ID de colaborador requerido.", undefined, {
      status: 400,
    });
  }

  const profesionalId = id.trim();

  const sucursalIds = filtrarSucursalesPorAlcance(access, await getNegocioSucursalesIds(negocio.id));

  // 1) Intentar encontrar en tabla profesionales
  let usuarioId: string | null = null;
  let esProfesional = false;

  if (sucursalIds.length > 0) {
    const { data: profesionalExistente, error: findError } = await adminClient
      .from("profesionales")
      .select("id, usuario_id")
      .eq("id", profesionalId)
      .in("sucursal_id", sucursalIds)
      .maybeSingle();

    if (findError) throw findError;

    if (profesionalExistente) {
      usuarioId = profesionalExistente.usuario_id ?? null;
      esProfesional = true;
    }
  }

  // 2) Si no es profesional, buscar en tabla colaboradores
  if (!esProfesional) {
    const { data: colaboradorExistente, error: colabError } = await adminClient
      .from("colaboradores")
      .select("id, usuario_id, rol")
      .eq("id", profesionalId)
      .eq("negocio_id", accesoNegocioId(access))
      .maybeSingle();

    if (colabError) throw colabError;

    if (!colaboradorExistente) {
      return apiError(
        "Colaborador no encontrado o no pertenece a este negocio.",
        undefined,
        { status: 404 },
      );
    }

    if (!puedeGestionarRol(access, colaboradorExistente.rol)) return rolNoGestionable();
    usuarioId = colaboradorExistente.usuario_id ?? null;
  }

  // 3) Validar que no se elimine a sí mismo
  if (usuarioId && usuarioId === access.user.id) {
    return apiError(
      "No puedes eliminarte a ti mismo.",
      undefined,
      { status: 403, code: "CANNOT_DELETE_SELF" },
    );
  }

  // 4) Validar que no se elimine al owner del negocio
  if (usuarioId) {
    const { data: negocioData, error: negocioError } = await adminClient
      .from("negocios")
      .select("owner_id")
      .eq("id", access.negocioId)
      .maybeSingle();

    if (negocioError) throw negocioError;

    if (negocioData?.owner_id === usuarioId) {
      return apiError(
        "No se puede eliminar al owner del negocio.",
        undefined,
        { status: 403, code: "CANNOT_DELETE_OWNER" },
      );
    }
  }

  // 5) Borrar de la tabla correspondiente
  if (esProfesional) {
    const { error: deleteError } = await adminClient
      .from("profesionales")
      .delete()
      .eq("id", profesionalId);

    if (deleteError?.code === "23503") {
      return apiError(
        "No se puede eliminar el colaborador porque tiene citas o historial asociado.",
        undefined,
        { status: 409, code: "RESOURCE_IN_USE" },
      );
    }

    if (deleteError) throw deleteError;
  } else {
    const { error: deleteError } = await adminClient
      .from("colaboradores")
      .delete()
      .eq("id", profesionalId);

    if (deleteError) throw deleteError;
  }

  // 6) Borrar el usuario de Auth para que no pueda volver a entrar
  await borrarUsuarioAuth(usuarioId);

  return { success: true, id: profesionalId };
}

function accesoNegocioId(access: NegocioAccess): string {
  return access.negocioId;
}
