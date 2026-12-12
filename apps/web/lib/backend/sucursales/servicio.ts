import { cache } from "react";
import { adminClient } from "@/lib/supabase/admin";
import { getSubscriptionUsage } from "@/lib/payments";
import type { Sucursal } from "@/lib/types";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { assertActiveSubscription } from "@/lib/payments/guards";
import { apiError, isValidResourceId } from "@/lib/utils/api-error";

const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5, 6] as const;
const SUCURSAL_SELECT =
  "id, negocio_id, nombre, es_matriz, direccion, ciudad, estado_provincia, codigo_postal, telefono, zona_horaria, activa, pausada_por_plan, created_at, updated_at";

async function rollbackCreatedSucursal(sucursalId: string, negocioId: string, cause: unknown): Promise<never> {
  const { error: rollbackError } = await adminClient
    .from("sucursales").delete().eq("id", sucursalId).eq("negocio_id", negocioId);
  if (rollbackError) {
    throw new Error(`Error al inicializar horario de sucursal y al revertirla: ${rollbackError.message}`, { cause });
  }
  throw cause instanceof Error
    ? cause
    : new Error(`Error al inicializar el horario semanal de la sucursal: ${(cause as { message?: string })?.message || "Sin detalle"}`);
}

async function ensureDefaultBranchSchedule(sucursalId: string, negocioId: string): Promise<void> {
  const { data: existing, error: checkError } = await adminClient
    .from("horarios_sucursal").select("id").eq("sucursal_id", sucursalId);
  if (checkError) await rollbackCreatedSucursal(sucursalId, negocioId, checkError);
  if ((existing ?? []).length > 0) return;

  const defaultRows = DEFAULT_WORK_DAYS.map((dia_semana) => ({
    sucursal_id: sucursalId,
    dia_semana,
    hora_apertura: "09:00",
    hora_cierre: "18:00",
    es_laborable: true,
  }));
  const { error: insertError } = await adminClient.from("horarios_sucursal").insert(defaultRows);
  if (insertError) await rollbackCreatedSucursal(sucursalId, negocioId, insertError);
}

/**
 * Crea una nueva sucursal para un negocio validando límite de plan y
 * garantizando un horario semanal base (lunes a sábado, 09:00–18:00).
 */
export async function createSucursal(
  negocioId: string,
  data: Omit<Sucursal, "id" | "negocio_id">,
): Promise<Sucursal> {
  // Sin try/catch local: `apiError` es la única frontera de observabilidad.
  const usage = await getSubscriptionUsage(negocioId);
  const limitError = () => Object.assign(new Error(
    `Límite de sucursales alcanzado para su plan (${usage.sucursales_limite}). Actualice su suscripción para crear más sucursales.`,
  ), { status: 403 });
  // El límite del plan cuenta todas las sucursales creadas, activas o no.
  if (usage.sucursales_creadas >= usage.sucursales_limite) {
    throw limitError();
  }

  let esMatriz = false;
  if (usage.sucursales_creadas === 0) {
    esMatriz = true;
  } else if (data.es_matriz) {
    const { count: matrizCount } = await adminClient
      .from("sucursales").select("id", { count: "exact", head: true })
      .eq("negocio_id", negocioId).eq("es_matriz", true);
    esMatriz = (matrizCount ?? 0) === 0;
  }

  const { data: nuevaSucursal, error: insertError } = await adminClient
    .from("sucursales")
    .insert({
      negocio_id: negocioId,
      nombre: data.nombre,
      es_matriz: esMatriz,
      direccion: data.direccion,
      ciudad: data.ciudad,
      estado_provincia: data.estado_provincia || "CDMX",
      codigo_postal: data.codigo_postal || "00000",
      telefono: data.telefono,
      zona_horaria: data.zona_horaria || "America/Mexico_City",
      activa: data.activa !== undefined ? data.activa : true,
    })
    .select(SUCURSAL_SELECT).single();

  if (insertError?.message?.includes("LIMIT_EXCEEDED")) {
    throw limitError();
  }
  if (insertError || !nuevaSucursal) {
    throw new Error(`Error al registrar sucursal en Supabase: ${insertError?.message || "Sin datos"}`);
  }

  await ensureDefaultBranchSchedule(nuevaSucursal.id, negocioId);
  return { ...nuevaSucursal, personalCount: 0 } as Sucursal;
}

export async function consultarSucursales(access: NegocioAccess) {
  let query = adminClient.from("sucursales").select(SUCURSAL_SELECT).eq("negocio_id", access.negocioId);
  if (access.sucursalIds) query = query.in("id", access.sucursalIds);
  else if (access.sucursalId) query = query.eq("id", access.sucursalId);

  const { data: sucursales, error: sucError } = await query
    .order("es_matriz", { ascending: false }).order("created_at", { ascending: true });
  if (sucError) throw sucError;
  const ids = (sucursales || []).map((s) => s.id);
  if (ids.length === 0) return { sucursales: [] };

  const { data: activos, error: profError } = await adminClient.from("profesionales")
    .select("sucursal_id").eq("activo", true).in("sucursal_id", ids); // ids ya acotados al negocio
  if (profError) throw profError;
  const counts = new Map<string, number>();
  for (const p of activos || []) counts.set(p.sucursal_id, (counts.get(p.sucursal_id) ?? 0) + 1);
  return { sucursales: sucursales.map((s) => ({ ...s, personalCount: counts.get(s.id) ?? 0 })) };
}

export const getCachedSucursales = cache(consultarSucursales);

function validateSucursalInput(body: unknown, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return apiError("Datos de sucursal inválidos.", undefined, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k) && input[k] !== undefined;
  const text = (k: string) => (typeof input[k] === "string" ? (input[k] as string).trim() : "");
  for (const [k, max] of [["nombre", 120], ["direccion", 250], ["ciudad", 120], ["telefono", 20]] as const) {
    if (partial && !has(k)) continue;
    const val = text(k);
    if (!val || val.length > max) {
      return apiError("Campos de sucursal inválidos: nombre, dirección, ciudad, teléfono.", undefined, { status: 400, code: "MISSING_REQUIRED_FIELDS" });
    }
  }
  const cleanPhone = text("telefono").replace(/[\s\-().]/g, "");
  if ((!partial || has("telefono")) && !/^\+[1-9][0-9]{7,14}$/.test(cleanPhone)) {
    return apiError("El teléfono de la sucursal debe estar en formato internacional E.164 (ej. +525512345678).", undefined, { status: 400, code: "INVALID_PHONE" });
  }
  for (const k of ["estado_provincia", "codigo_postal", "zona_horaria"]) {
    if (has(k) && typeof input[k] !== "string") return apiError("Ubicación o código postal inválidos.", undefined, { status: 400 });
  }
  const [estadoProvincia, codigoPostal, zonaHoraria] = [text("estado_provincia"), text("codigo_postal"), text("zona_horaria")];
  if (estadoProvincia.length > 120 || codigoPostal.length > 10 || (codigoPostal && !/^[A-Za-z0-9 -]{3,10}$/.test(codigoPostal)) || zonaHoraria.length > 60) {
    return apiError("Ubicación o código postal inválidos.", undefined, { status: 400 });
  }
  if (zonaHoraria) {
    try { new Intl.DateTimeFormat("en", { timeZone: zonaHoraria }); } catch { return apiError("Zona horaria inválida.", undefined, { status: 400 }); }
  }
  return { input, has, text, nombre: text("nombre"), direccion: text("direccion"), ciudad: text("ciudad"), telefono: cleanPhone, estadoProvincia, codigoPostal, zonaHoraria };
}

export async function crearSucursalDesdeDatos(access: NegocioAccess, body: unknown) {
  const parsed = validateSucursalInput(body);
  if (!("input" in parsed)) return parsed;
  const { input, nombre, direccion, ciudad, telefono, estadoProvincia, codigoPostal, zonaHoraria } = parsed;

  const { count, error: countError } = await adminClient
    .from("sucursales").select("id", { count: "exact", head: true }).eq("negocio_id", access.negocioId);
  if (countError || typeof count !== "number") {
    return apiError(countError || "No se pudo contar sucursales.", "No se pudo validar la sucursal.", { status: 503 });
  }
  if (input.primeraSucursal === true && count > 0) {
    return apiError("La primera sucursal ya existe. Actualiza la página.", undefined, {
      status: 409, code: "FIRST_BRANCH_EXISTS",
    });
  }
  if (count === 0 && (!estadoProvincia || !codigoPostal || !zonaHoraria)) {
    return apiError("La primera sucursal requiere ubicación, código postal, teléfono internacional y zona horaria reales.", undefined, { status: 400 });
  }

  await assertActiveSubscription(access.negocioId);
  const nuevaSucursal = await createSucursal(access.negocioId, {
    nombre, direccion, ciudad, telefono,
    estado_provincia: estadoProvincia || undefined,
    codigo_postal: codigoPostal || undefined,
    zona_horaria: zonaHoraria || undefined,
    es_matriz: count === 0 || input.es_matriz === true,
    activa: count === 0 || input.activa !== false,
  });
  return { sucursal: nuevaSucursal };
}

export async function eliminarSucursal(access: NegocioAccess, id: string | null) {
  const sucursalId = typeof id === "string" ? id.trim() : "";
  if (!sucursalId) return apiError("ID de sucursal requerido.", undefined, { status: 400 });
  if (!isValidResourceId(sucursalId)) return apiError("ID de sucursal inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false });

  const { data: sucursal, error: findError } = await adminClient
    .from("sucursales").select("id, es_matriz")
    .eq("id", sucursalId).eq("negocio_id", access.negocioId).maybeSingle();
  if (findError) throw findError;
  if (!sucursal) {
    return apiError("Sucursal no encontrada o no pertenece a este negocio.", undefined, { status: 404 });
  }
  if (sucursal.es_matriz) {
    return apiError("No puedes eliminar la sucursal matriz del negocio.", undefined, {
      status: 409, code: "CANNOT_DELETE_MAIN_BRANCH",
    });
  }

  const { error: delError } = await adminClient
    .from("sucursales").delete().eq("id", sucursalId).eq("negocio_id", access.negocioId);
  if (delError?.code === "23503") {
    return apiError("No se puede eliminar la sucursal porque tiene citas o personal asociado.", undefined, {
      status: 409, code: "BRANCH_IN_USE",
    });
  }
  if (delError) throw delError;
  return { deleted: true };
}

export async function actualizarSucursal(access: NegocioAccess, body: unknown) {
  const parsed = validateSucursalInput(body, true);
  if (!("input" in parsed)) return parsed;
  const { input, has, text, telefono, estadoProvincia, codigoPostal, zonaHoraria } = parsed;
  const sucursalId = text("id");
  if (!sucursalId) return apiError("ID de sucursal requerido.", undefined, { status: 400 });
  if (!isValidResourceId(sucursalId)) return apiError("ID de sucursal inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false });
  if (has("activa") && typeof input.activa !== "boolean") return apiError("activa debe ser booleano.", undefined, { status: 400 });

  const allowed = access.sucursalIds ?? (access.sucursalId ? [access.sucursalId] : null);
  if (allowed && !allowed.includes(sucursalId)) return apiError("Sucursal no encontrada o no pertenece a este negocio.", undefined, { status: 404 });

  const { data: existing, error: findError } = await adminClient
    .from("sucursales").select("id, es_matriz, activa").eq("id", sucursalId).eq("negocio_id", access.negocioId).maybeSingle();
  if (findError) throw findError;
  if (!existing) return apiError("Sucursal no encontrada o no pertenece a este negocio.", undefined, { status: 404 });

  const updates: Record<string, unknown> = {};
  for (const key of ["nombre", "direccion", "ciudad"]) if (has(key)) updates[key] = text(key);
  if (has("telefono")) updates.telefono = telefono;
  if (has("estado_provincia")) updates.estado_provincia = estadoProvincia || "CDMX";
  if (has("codigo_postal")) updates.codigo_postal = codigoPostal || "00000";
  if (has("zona_horaria")) updates.zona_horaria = zonaHoraria || "America/Mexico_City";
  if (has("activa")) updates.activa = input.activa;
  if (updates.activa === true) updates.pausada_por_plan = false; // activar manualmente limpia la marca
  if (Object.keys(updates).length === 0) return apiError("No se enviaron campos válidos para actualizar.", undefined, { status: 400 });

  if (existing.es_matriz && updates.activa === false)
    return apiError("No puedes desactivar la sucursal matriz del negocio.", undefined, { status: 409, code: "CANNOT_DEACTIVATE_MAIN_BRANCH" });
  if (!existing.activa && updates.activa === true) {
    await assertActiveSubscription(access.negocioId);
    const usage = await getSubscriptionUsage(access.negocioId);
    if (usage.sucursales_disponibles <= 0)
      return apiError("Has alcanzado el límite de sucursales activas de tu plan.", undefined, { status: 409, code: "LIMIT_EXCEEDED" });
  }
  const { data: sucursal, error: updateError } = await adminClient
    .from("sucursales").update(updates).eq("id", sucursalId).eq("negocio_id", access.negocioId).select(SUCURSAL_SELECT).single();
  if (updateError || !sucursal) throw updateError || new Error("No se pudo actualizar la sucursal.");
  return { sucursal };
}
