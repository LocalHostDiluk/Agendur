import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/utils/api-error";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import type { HorarioProfesionalInput } from "@/lib/types";
import { assertActiveSubscription, SubscriptionExpiredError } from "@/lib/payments/guards";
import { parseProfessionalSchedule } from "@/lib/schedules/professional";
import { getNegocioSucursalesIds } from "./consultar-profesionales";
import { sucursalFueraDeAlcance, sucursalNoPermitida } from "@/lib/backend/personal/alcance";
import { validateServiciosIds } from "./asignar-servicios";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AVATAR_URL_REGEX = /^(https:\/\/[^\s]+|\/(?!\/)[^\s]*)$/;

export function parseOptionalEmail(value: unknown): string | null | NextResponse {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    return apiError("El email debe ser una cadena de texto o null.", undefined, { status: 400 });
  }
  const clean = value.trim().toLowerCase();
  if (!clean) return null;
  if (clean.length > 254 || !EMAIL_REGEX.test(clean)) {
    return apiError("El email del profesional no es válido.", undefined, { status: 400 });
  }
  return clean;
}

export function parseOptionalAvatarUrl(value: unknown): string | null | NextResponse {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    return apiError("avatar_url debe ser texto o null.", undefined, { status: 400 });
  }
  const clean = value.trim();
  if (!clean) return null;
  if (clean.length > 500 || !AVATAR_URL_REGEX.test(clean)) {
    return apiError("avatar_url es inválida; debe iniciar con https:// o / y tener máximo 500 caracteres.", undefined, {
      status: 400,
    });
  }
  return clean;
}

function validateCreatePayload(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return apiError("Campos inválidos: cuerpo de solicitud no válido.", undefined, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const { nombre, apellido, sucursal_id, cargo, email, telefono, avatar_url, activo = true, serviciosIds, horarios } = input;

  const parsedHorarios = horarios !== undefined ? parseProfessionalSchedule(horarios) : null;
  if (horarios !== undefined && !parsedHorarios) {
    return apiError("Horario semanal inválido.", undefined, { status: 400, code: "INVALID_WEEKLY_SCHEDULE" });
  }
  if (typeof nombre !== "string" || !nombre.trim() || nombre.trim().length > 120) {
    return apiError("Campos inválidos: el nombre es requerido y no debe superar los 120 caracteres.", undefined, { status: 400 });
  }
  if (typeof apellido !== "string" || !apellido.trim() || apellido.trim().length > 120) {
    return apiError("Campos inválidos: el apellido es requerido y no debe superar los 120 caracteres.", undefined, { status: 400 });
  }
  if (typeof sucursal_id !== "string" || !sucursal_id.trim()) {
    return apiError("Campos inválidos: sucursal_id es requerida.", undefined, { status: 400 });
  }

  const cleanEmail = parseOptionalEmail(email);
  if (cleanEmail instanceof NextResponse) return cleanEmail;
  const cleanAvatarUrl = parseOptionalAvatarUrl(avatar_url);
  if (cleanAvatarUrl instanceof NextResponse) return cleanAvatarUrl;

  return {
    nombre: nombre.trim(),
    apellido: apellido.trim(),
    cleanSucursalId: sucursal_id.trim(),
    cleanCargo: typeof cargo === "string" && cargo.trim() ? cargo.trim().slice(0, 100) : "Especialista",
    cleanEmail,
    cleanTelefono: typeof telefono === "string" && telefono.trim() ? telefono.trim().slice(0, 20) : null,
    cleanAvatarUrl,
    activo: Boolean(activo),
    serviciosIds,
    parsedHorarios,
  };
}

async function assertCreationAllowed(negocioId: string, sucursalId: string, activo: boolean) {
  const { data: sucursalValida, error: sucError } = await adminClient
    .from("sucursales").select("id").eq("id", sucursalId).eq("negocio_id", negocioId).maybeSingle();
  if (sucError && sucError.code !== "22P02") throw sucError;
  if (!sucursalValida) {
    return apiError("La sucursal seleccionada no existe o no pertenece a este negocio.", undefined, { status: 400 });
  }

  let suscripcion;
  try {
    suscripcion = await assertActiveSubscription(negocioId);
  } catch (subErr) {
    if (subErr instanceof SubscriptionExpiredError) {
      return apiError(subErr.message, undefined, { status: 402, code: subErr.code });
    }
    throw subErr;
  }

  if (activo) {
    const sucursalIds = await getNegocioSucursalesIds(negocioId);
    const { count: profActivosCount, error: countError } = await adminClient
      .from("profesionales").select("id", { count: "exact", head: true })
      .in("sucursal_id", sucursalIds).eq("activo", true);
    if (countError) throw countError;
    if ((profActivosCount || 0) >= suscripcion.limite_profesionales) {
      return apiError(
        `Has alcanzado el límite de ${suscripcion.limite_profesionales} profesionales de tu plan. Actualiza tu suscripción para registrar más personal.`,
        undefined,
        { status: 409, code: "LIMIT_EXCEEDED" },
      );
    }
  }
  return null;
}

async function rollbackCreatedProfesional(profesionalId: string, cause: unknown): Promise<never> {
  const { error: cleanupError } = await adminClient
    .from("profesionales").delete().eq("id", profesionalId);
  if (cleanupError) {
    throw new Error(`Error al completar alta del profesional y al revertir (${cleanupError.message}).`, { cause });
  }
  throw cause;
}

async function applyScheduleAfterCreate(
  profesionalId: string,
  parsedHorarios: HorarioProfesionalInput[] | null,
) {
  if (parsedHorarios && parsedHorarios.length > 0) {
    const { data: replaced, error: rpcError } = await adminClient.rpc(
      "replace_professional_schedule",
      { p_profesional_id: profesionalId, p_horarios: parsedHorarios },
    );
    if (rpcError) await rollbackCreatedProfesional(profesionalId, rpcError);
    if (Array.isArray(replaced)) {
      return replaced.map(({ dia_semana, hora_inicio, hora_fin }) => ({ dia_semana, hora_inicio, hora_fin }));
    }
    return parsedHorarios;
  }

  const { data: horariosGuardados, error: horarioError } = await adminClient
    .from("horarios_profesional").select("dia_semana, hora_inicio, hora_fin")
    .eq("profesional_id", profesionalId).order("dia_semana", { ascending: true });
  if (horarioError) await rollbackCreatedProfesional(profesionalId, horarioError);
  return horariosGuardados ?? [];
}

export async function crearProfesional(access: NegocioAccess, body: unknown) {
  const parsed = validateCreatePayload(body);
  if (parsed instanceof NextResponse) return parsed;

  const validatedServices = await validateServiciosIds(access.negocioId, parsed.serviciosIds);
  if (validatedServices instanceof NextResponse) return validatedServices;

  if (sucursalFueraDeAlcance(access, parsed.cleanSucursalId)) return sucursalNoPermitida();
  const guardError = await assertCreationAllowed(access.negocioId, parsed.cleanSucursalId, parsed.activo);
  if (guardError) return guardError;

  const { data: nuevoProfesional, error: insertError } = await adminClient
    .from("profesionales")
    .insert({
      sucursal_id: parsed.cleanSucursalId,
      nombre: parsed.nombre,
      apellido: parsed.apellido,
      cargo: parsed.cleanCargo,
      email: parsed.cleanEmail,
      telefono: parsed.cleanTelefono,
      avatar_url: parsed.cleanAvatarUrl,
      activo: parsed.activo,
    })
    .select().single();

  if (insertError?.message?.includes("BRANCH_SCHEDULE_REQUIRED")) {
    return apiError("La sucursal debe tener un horario semanal antes de agregar profesionales.", undefined, {
      status: 409, code: "BRANCH_SCHEDULE_REQUIRED",
    });
  }
  if (insertError || !nuevoProfesional) {
    throw insertError || new Error("Error al guardar el profesional.");
  }

  if (validatedServices.ids.length > 0) {
    const rows = validatedServices.ids.map((sId) => ({
      profesional_id: nuevoProfesional.id,
      servicio_id: sId,
    }));
    const { error: relInsertError } = await adminClient.from("profesional_servicios").insert(rows);
    if (relInsertError) await rollbackCreatedProfesional(nuevoProfesional.id, relInsertError);
  }

  const horarios = await applyScheduleAfterCreate(nuevoProfesional.id, parsed.parsedHorarios);
  return {
    profesional: {
      ...nuevoProfesional,
      serviciosIds: validatedServices.ids,
      horarios,
    },
  };
}
