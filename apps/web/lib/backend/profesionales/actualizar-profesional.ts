import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/utils/api-error";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { assertActiveSubscription, SubscriptionExpiredError } from "@/lib/payments/guards";
import { getNegocioSucursalesIds } from "./consultar-profesionales";
import { filtrarSucursalesPorAlcance } from "@/lib/backend/personal/alcance";
import { asignarServiciosProfesional, validateServiciosIds } from "./asignar-servicios";
import { parseOptionalAvatarUrl, parseOptionalEmail } from "./crear-profesional";

function buildProfesionalUpdates(input: Record<string, unknown>, sucursalIds: string[]) {
  const { nombre, apellido, sucursal_id, cargo, email, telefono, avatar_url, activo } = input;
  const updates: Record<string, unknown> = {};

  if (nombre !== undefined) {
    if (typeof nombre !== "string" || !nombre.trim() || nombre.trim().length > 120) {
      return apiError("El nombre no debe estar vacío ni exceder 120 caracteres.", undefined, { status: 400 });
    }
    updates.nombre = nombre.trim();
  }
  if (apellido !== undefined) {
    if (typeof apellido !== "string" || !apellido.trim() || apellido.trim().length > 120) {
      return apiError("El apellido no debe estar vacío ni exceder 120 caracteres.", undefined, { status: 400 });
    }
    updates.apellido = apellido.trim();
  }
  if (cargo !== undefined) {
    if (cargo !== null && typeof cargo !== "string") {
      return apiError("El cargo debe ser una cadena de texto o null.", undefined, { status: 400 });
    }
    updates.cargo = typeof cargo === "string" && cargo.trim() ? cargo.trim().slice(0, 100) : "Especialista";
  }
  if (email !== undefined) {
    const cleanEmail = parseOptionalEmail(email);
    if (cleanEmail instanceof NextResponse) return cleanEmail;
    updates.email = cleanEmail;
  }
  if (telefono !== undefined) {
    if (telefono !== null && typeof telefono !== "string") {
      return apiError("El teléfono debe ser texto o null.", undefined, { status: 400 });
    }
    updates.telefono = typeof telefono === "string" && telefono.trim() ? telefono.trim().slice(0, 20) : null;
  }
  if (avatar_url !== undefined) {
    const cleanAvatarUrl = parseOptionalAvatarUrl(avatar_url);
    if (cleanAvatarUrl instanceof NextResponse) return cleanAvatarUrl;
    updates.avatar_url = cleanAvatarUrl;
  }
  if (sucursal_id !== undefined) {
    if (typeof sucursal_id !== "string" || !sucursalIds.includes(sucursal_id.trim())) {
      return apiError("La sucursal indicada no es válida para este negocio.", undefined, { status: 400 });
    }
    updates.sucursal_id = sucursal_id.trim();
  }
  if (activo !== undefined) {
    if (typeof activo !== "boolean") {
      return apiError("activo debe ser un booleano.", undefined, { status: 400 });
    }
    updates.activo = activo;
    if (activo) updates.pausado_por_plan = false; // activar manualmente limpia la marca
  }
  return updates;
}

async function assertReactivationQuota(negocioId: string, sucursalIds: string[]) {
  let suscripcion;
  try {
    suscripcion = await assertActiveSubscription(negocioId);
  } catch (subErr) {
    if (subErr instanceof SubscriptionExpiredError) {
      return apiError(subErr.message, undefined, { status: 402, code: subErr.code });
    }
    throw subErr;
  }

  const { count: profActivosCount, error: countError } = await adminClient
    .from("profesionales").select("id", { count: "exact", head: true })
    .in("sucursal_id", sucursalIds).eq("activo", true);
  if (countError) throw countError;

  if ((profActivosCount || 0) >= suscripcion.limite_profesionales) {
    return apiError(
      `No puedes reactivar a este profesional porque has alcanzado el límite de ${suscripcion.limite_profesionales} profesionales de tu plan.`,
      undefined,
      { status: 409, code: "LIMIT_EXCEEDED" },
    );
  }
  return null;
}

export async function actualizarProfesional(access: NegocioAccess, body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return apiError("Campos inválidos: cuerpo de solicitud no válido.", undefined, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const { id, serviciosIds } = input;
  if (!id || typeof id !== "string" || !id.trim()) {
    return apiError("ID de profesional requerido.", undefined, { status: 400 });
  }
  const profesionalId = id.trim();

  const todasSucursalIds = await getNegocioSucursalesIds(access.negocioId);
  // Recepcionistas solo editan y mueven profesionales dentro de su sucursal.
  const sucursalIds = filtrarSucursalesPorAlcance(access, todasSucursalIds);
  if (sucursalIds.length === 0) {
    return apiError("Profesional no encontrado o no pertenece a este negocio.", undefined, { status: 404 });
  }

  const { data: profesionalExistente, error: findError } = await adminClient
    .from("profesionales").select("*").eq("id", profesionalId).in("sucursal_id", sucursalIds).maybeSingle();
  if (findError) throw findError;
  if (!profesionalExistente) {
    return apiError("Profesional no encontrado o no pertenece a este negocio.", undefined, { status: 404 });
  }

  const updates = buildProfesionalUpdates(input, sucursalIds);
  if (updates instanceof NextResponse) return updates;

  // Validar formato y pertenencia de serviciosIds antes de persistir cambios en el profesional
  const validatedServices = await validateServiciosIds(access.negocioId, serviciosIds);
  if (validatedServices instanceof NextResponse) return validatedServices;

  if (updates.activo === true && profesionalExistente.activo === false) {
    const quotaError = await assertReactivationQuota(access.negocioId, todasSucursalIds);
    if (quotaError) return quotaError;
  }

  let profesionalActualizado = profesionalExistente;
  if (Object.keys(updates).length > 0) {
    const { data: updated, error: updateError } = await adminClient
      .from("profesionales").update(updates).eq("id", profesionalId).in("sucursal_id", sucursalIds)
      .select().single();

    if (updateError?.code === "23503") {
      return apiError("El profesional conserva citas en su sede actual.", undefined, {
        status: 409, code: "STAFF_HISTORY_SCOPE_LOCKED",
      });
    }
    if (updateError?.code === "23505") {
      return apiError("La cuenta ya está vinculada en esa sede.", undefined, {
        status: 409, code: "STAFF_ALREADY_EXISTS",
      });
    }
    if (updateError || !updated) {
      throw updateError || new Error("Error al actualizar el profesional.");
    }
    profesionalActualizado = updated;
  }

  const serviciosFinales = await asignarServiciosProfesional(
    access.negocioId,
    profesionalId,
    serviciosIds,
    validatedServices,
  );
  if (serviciosFinales instanceof NextResponse) return serviciosFinales;

  return {
    profesional: {
      ...profesionalActualizado,
      serviciosIds: serviciosFinales,
    },
  };
}
