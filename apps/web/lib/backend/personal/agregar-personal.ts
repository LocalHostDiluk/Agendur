import { NextResponse } from "next/server";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import type { createAdminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/utils/api-error";
import { assertActiveSubscription, SubscriptionExpiredError } from "@/lib/payments/guards";
import {
  USER_NOT_ELIGIBLE_MESSAGE,
  allowedBranchIds,
  branchBelongsToBusiness,
  cleanEmail,
  cleanText,
  findAuthUserByEmail,
  findEligibleAuthUserByEmail,
} from "./directorio";
import { puedeGestionarRol, rolNoGestionable, sucursalFueraDeAlcance, sucursalNoPermitida } from "./alcance";
type StaffRole = "manager" | "receptionist" | "professional";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIN_PASSWORD_LENGTH = 6;

function parseIncomingServicioIds(raw: unknown): string[] | NextResponse {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return apiError("servicioIds debe ser un arreglo de UUIDs.", undefined, { status: 400 });
  const clean: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string" || !UUID_REGEX.test(item.trim())) return apiError("Uno o más IDs de servicio no son válidos.", undefined, { status: 400 });
    clean.push(item.trim());
  }
  return [...new Set(clean)];
}

function parseIncomingHorarios(raw: unknown): Array<{ dia_semana: number; hora_inicio: string; hora_fin: string }> | NextResponse | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) return apiError("horarios debe ser un arreglo.", undefined, { status: 400 });
  const clean: Array<{ dia_semana: number; hora_inicio: string; hora_fin: string }> = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return apiError("Cada horario debe ser un objeto.", undefined, { status: 400 });
    const h = item as Record<string, unknown>;
    const dia = Number(h.dia_semana);
    const inicio = String(h.hora_inicio ?? "").trim();
    const fin = String(h.hora_fin ?? "").trim();
    if (!Number.isInteger(dia) || dia < 0 || dia > 6) return apiError("dia_semana inválido (0-6).", undefined, { status: 400 });
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(inicio)) return apiError("hora_inicio inválida (HH:MM).", undefined, { status: 400 });
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(fin)) return apiError("hora_fin inválida (HH:MM).", undefined, { status: 400 });
    clean.push({ dia_semana: dia, hora_inicio: inicio, hora_fin: fin });
  }
  return clean;
}

async function createAuthUserWithPassword(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
  password: string,
  nombres: string,
  apellidos: string,
): Promise<{ id: string; email: string } | NextResponse> {
  try {
    const existing = await findAuthUserByEmail(admin, email);
    if (existing) return { id: existing.id, email: existing.email ?? email };
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombres, apellidos, role: "colaborador" },
    });
    if (authError || !authData.user) return apiError(authError?.message || "No se pudo crear la cuenta de acceso.", undefined, { status: 400 });
    const userId = authData.user.id;
    const { error: profileError } = await admin.from("perfiles_usuario").insert({ usuario_id: userId, nombres: nombres.trim(), apellidos: apellidos.trim() });
    if (profileError) {
      await admin.auth.admin.deleteUser(userId).catch(() => undefined);
      return apiError("No se pudo crear el perfil de usuario.", undefined, { status: 500 });
    }
    return { id: userId, email };
  } catch (error: unknown) {
    return apiError(error instanceof Error ? error.message : "Error creando cuenta de acceso.", undefined, { status: 500 });
  }
}

async function createCollaboratorStaff(
  access: NegocioAccess,
  admin: ReturnType<typeof createAdminClient>,
  rol: "manager" | "receptionist",
  email: string,
  sucursalId: string,
  usuarioId?: string,
  nombre?: string,
  apellido?: string,
): Promise<{ personal: unknown } | NextResponse> {
  try {
    let authUserId = usuarioId;
    if (!authUserId) {
      const authUser = await findEligibleAuthUserByEmail(admin, email);
      if (!authUser) return apiError(USER_NOT_ELIGIBLE_MESSAGE, undefined, { status: 409, code: "USER_NOT_ELIGIBLE" });
      authUserId = authUser.id;
    }
    const { data, error } = await admin
      .from("colaboradores")
      .insert({ negocio_id: access.negocioId, usuario_id: authUserId, rol, sucursal_id: rol === "receptionist" ? sucursalId : null, activo: true })
      .select("id, usuario_id, rol, sucursal_id, activo")
      .single();
    if (error || !data) return apiError(error?.code === "23505" ? "Ya existe un colaborador con ese correo en este negocio. Un correo solo puede tener un colaborador por negocio, independientemente del rol." : (error?.message || "No se pudo crear el colaborador."), undefined, { status: error?.code === "23505" ? 409 : 500, code: error?.code === "23505" ? "STAFF_ALREADY_EXISTS" : undefined });
    return { personal: { ...data, nombre, apellido } };
  } catch (error: unknown) {
    return apiError(error instanceof Error ? error.message : "Error creando colaborador.", undefined, { status: 500 });
  }
}

async function createProfessionalStaff(
  access: NegocioAccess,
  admin: ReturnType<typeof createAdminClient>,
  input: Record<string, unknown>,
  email: string,
  sucursalId: string,
  usuarioId?: string,
  horarios: Array<{ dia_semana: number; hora_inicio: string; hora_fin: string }> | null = null,
): Promise<{ personal: unknown } | NextResponse> {
  try {
    const nombre = cleanText(input.nombre, 120), apellido = cleanText(input.apellido, 120), telefono = cleanText(input.telefono, 20) || null;
    if (!nombre || !apellido) return apiError("Nombre y apellido son requeridos.", undefined, { status: 400 });
    const servicioIds = parseIncomingServicioIds(input.servicioIds);
    if (servicioIds instanceof NextResponse) return servicioIds;
    const subscription = await assertActiveSubscription(access.negocioId), branchIds = await allowedBranchIds(admin, { ...access, sucursalId: null });
    const { count, error: countError } = await admin.from("profesionales").select("id", { count: "exact", head: true }).in("sucursal_id", branchIds).eq("activo", true);
    if (countError) throw countError;
    if ((count ?? 0) >= subscription.limite_profesionales) return apiError("Límite de profesionales alcanzado. Mejora tu suscripción para agregar más profesionales.", undefined, { status: 409, code: "LIMIT_EXCEEDED" });
    if (servicioIds.length > 0) {
      const { data: services, error } = await admin.from("servicios").select("id").eq("negocio_id", access.negocioId).in("id", servicioIds);
      if (error) throw error;
      if ((services ?? []).length !== servicioIds.length) return apiError("Uno o más servicios no pertenecen al negocio.", undefined, { status: 400 });
    }
    let authUserId = usuarioId;
    if (!authUserId) {
      const authUser = await findEligibleAuthUserByEmail(admin, email);
      authUserId = authUser?.id ?? undefined;
    }
    const { data: professional, error: professionalError } = await admin.from("profesionales").insert({ sucursal_id: sucursalId, usuario_id: authUserId, nombre, apellido, email, telefono, activo: true }).select("id, usuario_id, sucursal_id, nombre, apellido, email, telefono, activo").single();
    if (professionalError || !professional) throw professionalError || new Error("No se pudo crear el profesional.");
    if (servicioIds.length > 0) {
      const { error } = await admin.from("profesional_servicios").insert(servicioIds.map((servicioId) => ({ profesional_id: professional.id, servicio_id: servicioId })));
      if (error) {
        const { error: cleanupError } = await admin.from("profesionales").delete().eq("id", professional.id).eq("sucursal_id", sucursalId);
        if (cleanupError) throw new Error(`Error al asignar servicios al profesional y al revertir alta (${cleanupError.message}).`, { cause: error });
        throw error;
      }
    }
    if (horarios && horarios.length > 0) {
      const { error: rpcError } = await admin.rpc("replace_professional_schedule", { p_profesional_id: professional.id, p_horarios: horarios });
      if (rpcError) {
        await admin.from("profesionales").delete().eq("id", professional.id);
        throw rpcError;
      }
    }
    return { personal: { ...professional, kind: "professional", rol: "professional", servicioIds, horarios: horarios ?? [] } };
  } catch (error: unknown) {
    if (error instanceof SubscriptionExpiredError) throw error;
    const errMessage = error instanceof Error ? error.message : (error as { message?: string })?.message;
    if (typeof errMessage === "string" && errMessage.includes("BRANCH_SCHEDULE_REQUIRED")) {
      return apiError("La sucursal debe tener un horario semanal antes de agregar profesionales.", undefined, { status: 409, code: "BRANCH_SCHEDULE_REQUIRED" });
    }
    return apiError(errMessage || "No se pudo crear el profesional.", undefined, { status: 500 });
  }
}

export async function agregarPersonal(
  access: NegocioAccess,
  admin: ReturnType<typeof createAdminClient>,
  body: unknown,
): Promise<{ personal: unknown } | NextResponse> {
  try {
    if (!body || typeof body !== "object" || Array.isArray(body)) return apiError("Datos de personal inválidos.", undefined, { status: 400 });
    const input = body as Record<string, unknown>;
    const rol = input.rol as StaffRole;
    const email = cleanEmail(input.email);
    if (!email || !["manager", "receptionist", "professional"].includes(rol)) return apiError("Correo o rol inválido.", undefined, { status: 400 });
    if (!puedeGestionarRol(access, rol)) return rolNoGestionable();
    const sucursalId = cleanText(input.sucursalId, 64);
    if (rol !== "manager" && sucursalFueraDeAlcance(access, sucursalId)) return sucursalNoPermitida();
    if ((rol === "receptionist" || rol === "professional") && (!sucursalId || !(await branchBelongsToBusiness(admin, access.negocioId, sucursalId)))) return apiError("Sucursal inválida.", undefined, { status: 400 });
    const password = typeof input.password === "string" ? input.password.trim() : "", nombre = cleanText(input.nombre, 120), apellido = cleanText(input.apellido, 120);
    const horarios = parseIncomingHorarios(input.horarios);
    if (horarios instanceof NextResponse) return horarios;

    let usuarioId: string | undefined;
    if (password) {
      if (password.length < MIN_PASSWORD_LENGTH) return apiError("La contraseña debe tener al menos 6 caracteres.", undefined, { status: 400 });
      const authResult = await createAuthUserWithPassword(admin, email, password, nombre, apellido);
      if (authResult instanceof NextResponse) return authResult;
      usuarioId = authResult.id;
    }
    if (rol === "manager" || rol === "receptionist") {
      const result = await createCollaboratorStaff(access, admin, rol, email, sucursalId, usuarioId, nombre, apellido);
      if (result instanceof NextResponse) return result;
      return result;
    }
    return await createProfessionalStaff(access, admin, input, email, sucursalId, usuarioId, horarios ?? undefined);
  } catch (error: unknown) {
    if (error instanceof SubscriptionExpiredError) throw error;
    const errMessage = error instanceof Error ? error.message : (error as { message?: string })?.message;
    if (typeof errMessage === "string" && errMessage.includes("BRANCH_SCHEDULE_REQUIRED")) {
      return apiError("La sucursal debe tener un horario semanal antes de agregar profesionales.", undefined, { status: 409, code: "BRANCH_SCHEDULE_REQUIRED" });
    }
    return apiError(errMessage || "No se pudo crear el colaborador.", undefined, { status: 500 });
  }
}
