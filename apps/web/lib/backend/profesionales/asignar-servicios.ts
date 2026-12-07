import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/utils/api-error";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ValidatedServiciosResult =
  | { provided: false; ids: string[] }
  | { provided: true; ids: string[] };

export async function validateServiciosIds(
  negocioId: string,
  serviciosIds: unknown,
): Promise<ValidatedServiciosResult | NextResponse> {
  if (serviciosIds === undefined) {
    return { provided: false, ids: [] };
  }
  if (!Array.isArray(serviciosIds)) {
    return apiError("serviciosIds debe ser un arreglo de UUIDs válidos.", undefined, {
      status: 400,
      code: "INVALID_SERVICE_IDS",
    });
  }

  const normalized: string[] = [];
  for (const item of serviciosIds) {
    if (typeof item !== "string" || !UUID_REGEX.test(item.trim())) {
      return apiError("Uno o más IDs de servicio no tienen formato UUID válido.", undefined, {
        status: 400,
        code: "INVALID_SERVICE_IDS",
      });
    }
    normalized.push(item.trim());
  }

  const uniqueIncomingIds = [...new Set(normalized)];
  if (uniqueIncomingIds.length === 0) {
    return { provided: true, ids: [] };
  }

  const { data: serviciosNegocio, error: servError } = await adminClient
    .from("servicios")
    .select("id")
    .eq("negocio_id", negocioId)
    .in("id", uniqueIncomingIds);

  if (servError) throw servError;

  if ((serviciosNegocio || []).length !== uniqueIncomingIds.length) {
    return apiError("Uno o más servicios no existen o no pertenecen a este negocio.", undefined, {
      status: 400,
      code: "INVALID_SERVICE_IDS",
    });
  }

  return { provided: true, ids: uniqueIncomingIds };
}

export async function asignarServiciosProfesional(
  negocioId: string,
  profesionalId: string,
  serviciosIds: unknown,
  prevalidated?: ValidatedServiciosResult,
): Promise<string[] | NextResponse> {
  const resolved = prevalidated ?? (await validateServiciosIds(negocioId, serviciosIds));
  if (resolved instanceof NextResponse) return resolved;

  if (!resolved.provided) {
    const { data: rels, error: relsError } = await adminClient
      .from("profesional_servicios")
      .select("servicio_id")
      .eq("profesional_id", profesionalId);
    if (relsError) throw relsError;
    return (rels || []).map((r) => r.servicio_id);
  }

  const { data: prevRels, error: prevError } = await adminClient
    .from("profesional_servicios")
    .select("servicio_id")
    .eq("profesional_id", profesionalId);
  if (prevError) throw prevError;

  const prevIds = (prevRels || []).map((r) => r.servicio_id);

  const { error: delError } = await adminClient
    .from("profesional_servicios")
    .delete()
    .eq("profesional_id", profesionalId);
  if (delError) throw delError;

  if (resolved.ids.length > 0) {
    const rows = resolved.ids.map((sId) => ({
      profesional_id: profesionalId,
      servicio_id: sId,
    }));

    const { error: insertRelError } = await adminClient
      .from("profesional_servicios")
      .insert(rows);

    if (insertRelError) {
      if (prevIds.length > 0) {
        const restoreRows = prevIds.map((sId) => ({
          profesional_id: profesionalId,
          servicio_id: sId,
        }));
        const { error: restoreError } = await adminClient
          .from("profesional_servicios")
          .insert(restoreRows);
        if (restoreError) {
          throw new Error(
            `Error al asignar servicios y al restaurar asignaciones previas: ${restoreError.message}`,
            { cause: insertRelError },
          );
        }
      }
      throw insertRelError;
    }
  }

  return resolved.ids;
}
