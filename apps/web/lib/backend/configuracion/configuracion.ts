import { cache } from "react";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertActiveSubscription } from "@/lib/payments/guards";
import { apiError } from "@/lib/utils/api-error";
import { isValidPortalAccent } from "@/lib/utils/portal-accents";
import { toBookingWindow } from "@/lib/utils/booking-window";
import type { NegocioAccess } from "@/lib/auth/negocio-access";

const CONFIG_SELECT =
  "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, pais, zona_horaria, portal_color_acento, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion, porcentaje_anticipo_default, anticipo_habilitado, minutos_pago_anticipo, politica_reembolso, anticipacion_minima_minutos, anticipacion_maxima_dias";

const CONFIG_SELECT_LEGACY =
  "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, pais, zona_horaria, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion, porcentaje_anticipo_default";

const MINUTOS_PAGO_ANTICIPO: readonly number[] = [30, 60, 120];
const POLITICAS_REEMBOLSO: readonly string[] = ["sin_reembolso", "24h", "48h", "72h"];

function mapConfigResponse(negocio: Record<string, unknown>) {
  const pct = Number(negocio.porcentaje_anticipo_default ?? 0);
  return {
    configuracion: {
      id: negocio.id,
      nombreNegocio: negocio.nombre_comercial,
      slug: negocio.slug,
      logoUrl: negocio.logo_url,
      giroComercial: negocio.giro_comercial,
      monedaPrincipal: negocio.moneda_principal,
      pais: negocio.pais ?? null,
      zonaHoraria: negocio.zona_horaria ?? null,
      portalColorAcento: (negocio.portal_color_acento as string | null) ?? "grape",
      telefonoClienteRequerido: negocio.telefono_cliente_requerido,
      emailClienteRequerido: negocio.email_cliente_requerido,
      notasClienteHabilitadas: negocio.notas_cliente_habilitadas,
      politicaCancelacion: negocio.politica_cancelacion,
      porcentajeAnticipo: pct,
      cobroAnticipoObligatorio: pct > 0,
      anticipoHabilitado: Boolean(negocio.anticipo_habilitado),
      minutosPagoAnticipo: Number(negocio.minutos_pago_anticipo ?? 30),
      politicaReembolso: (negocio.politica_reembolso as string | null) ?? "24h",
      anticipacionMinimaMinutos: toBookingWindow(negocio).minMinutos,
      anticipacionMaximaDias: toBookingWindow(negocio).maxDias,
    },
  };
}

export async function consultarConfiguracion(access: NegocioAccess) {
  const admin = createAdminClient();
  let { data: negocio, error: negError } = await admin
    .from("negocios").select(CONFIG_SELECT).eq("id", access.negocioId).maybeSingle();

  if (negError && (negError as { code?: string }).code === "42703") {
    const legacy = await admin.from("negocios").select(CONFIG_SELECT_LEGACY).eq("id", access.negocioId).maybeSingle();
    negocio = legacy.data ? { ...legacy.data, portal_color_acento: "grape", anticipo_habilitado: false, minutos_pago_anticipo: 30, politica_reembolso: "24h", anticipacion_minima_minutos: 0, anticipacion_maxima_dias: 90 } : null;
    negError = legacy.error;
  }
  if (negError || !negocio) {
    return apiError("No se encontró un negocio para esta cuenta.", undefined, { status: 404 });
  }
  return mapConfigResponse(negocio as unknown as Record<string, unknown>);
}

export const getCachedConfiguracion = cache(consultarConfiguracion);

export async function prepararActualizacionConfiguracion(access: NegocioAccess) {
  const admin = createAdminClient();
  const [negResult, subResult] = await Promise.allSettled([
    admin.from("negocios").select("id, telefono_cliente_requerido, email_cliente_requerido").eq("id", access.negocioId).maybeSingle(),
    assertActiveSubscription(access.negocioId),
  ]);
  if (negResult.status === "rejected") throw negResult.reason;
  const { data: negocio, error: negError } = negResult.value;
  if (negError || !negocio) return apiError("No se encontró un negocio para esta cuenta.", undefined, { status: 404 });
  if (subResult.status === "rejected") throw subResult.reason;
  return { admin, negocio };
}

/** Valida los campos de anticipos; activarlos exige una cuenta de Stripe con cobros habilitados. */
async function validarAnticipos(
  admin: ReturnType<typeof createAdminClient>,
  negocioId: string,
  input: Record<string, unknown>,
  payload: Record<string, unknown>,
) {
  const invalido = (msg: string) => apiError(msg, undefined, { status: 400, code: "INVALID_DEPOSIT_SETTINGS" });
  if (input.minutosPagoAnticipo !== undefined) {
    if (!MINUTOS_PAGO_ANTICIPO.includes(input.minutosPagoAnticipo as number)) return invalido("Tiempo para pagar el anticipo inválido (30, 60 o 120 minutos).");
    payload.minutos_pago_anticipo = input.minutosPagoAnticipo;
  }
  if (input.politicaReembolso !== undefined) {
    if (!POLITICAS_REEMBOLSO.includes(input.politicaReembolso as string)) return invalido("Política de reembolso inválida.");
    payload.politica_reembolso = input.politicaReembolso;
  }
  if (input.anticipoHabilitado === undefined) return null;
  if (typeof input.anticipoHabilitado !== "boolean") return invalido("anticipoHabilitado debe ser booleano.");
  if (input.anticipoHabilitado) {
    if (!(Number(payload.porcentaje_anticipo_default ?? input.porcentajeAnticipo) >= 1)) return invalido("El porcentaje de anticipo debe ser entre 1 y 100.");
    const { data } = await admin.from("negocios").select("stripe_charges_enabled").eq("id", negocioId).maybeSingle();
    if (!data?.stripe_charges_enabled) {
      return apiError("Conecta y completa tu cuenta de Stripe antes de activar anticipos.", undefined, { status: 400, code: "STRIPE_NOT_READY" });
    }
  }
  payload.anticipo_habilitado = input.anticipoHabilitado;
  return null;
}

export async function actualizarConfiguracion(
  context: Exclude<Awaited<ReturnType<typeof prepararActualizacionConfiguracion>>, NextResponse>,
  body: unknown,
) {
  const { admin, negocio } = context;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return apiError("Configuración inválida.", undefined, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const updatePayload: Record<string, unknown> = {};

  if (input.nombreNegocio !== undefined) {
    if (typeof input.nombreNegocio !== "string" || !input.nombreNegocio.trim() || input.nombreNegocio.trim().length > 200) {
      return apiError("Nombre de negocio inválido.", undefined, { status: 400 });
    }
    updatePayload.nombre_comercial = input.nombreNegocio.trim();
  }
  if (input.giroComercial !== undefined) {
    if (typeof input.giroComercial !== "string" || !input.giroComercial.trim() || input.giroComercial.trim().length > 200) {
      return apiError("Giro comercial inválido.", undefined, { status: 400 });
    }
    updatePayload.giro_comercial = input.giroComercial.trim();
  }
  if (input.pais !== undefined) {
    if (typeof input.pais !== "string" || !/^[A-Z]{2}$/.test(input.pais)) {
      return apiError("País inválido (código de dos letras).", undefined, { status: 400 });
    }
    updatePayload.pais = input.pais;
  }
  if (input.zonaHoraria !== undefined) {
    const tz = typeof input.zonaHoraria === "string" ? input.zonaHoraria.trim() : "";
    if (!tz || tz.length > 60) {
      return apiError("Zona horaria inválida.", undefined, { status: 400 });
    }
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch {
      return apiError("Zona horaria inválida.", undefined, { status: 400 });
    }
    updatePayload.zona_horaria = tz;
  }
  if (input.portalColorAcento !== undefined) {
    if (!isValidPortalAccent(input.portalColorAcento)) {
      return apiError("Color de acento inválido.", undefined, { status: 400 });
    }
    updatePayload.portal_color_acento = input.portalColorAcento;
  }
  if (input.logoUrl !== undefined) {
    if (input.logoUrl !== null &&
        (typeof input.logoUrl !== "string" || input.logoUrl.length > 500 || !/^(https?:\/\/|\/)[^\s]+$/.test(input.logoUrl))) {
      return apiError("URL de logo inválida.", undefined, { status: 400 });
    }
    updatePayload.logo_url = input.logoUrl || null;
  }
  if (input.monedaPrincipal !== undefined) {
    if (typeof input.monedaPrincipal !== "string" || !/^[A-Z]{3}$/.test(input.monedaPrincipal)) {
      return apiError("Moneda inválida (código ISO de tres letras).", undefined, { status: 400 });
    }
    updatePayload.moneda_principal = input.monedaPrincipal;
  }
  if (input.porcentajeAnticipo !== undefined) {
    const p = Number(input.porcentajeAnticipo);
    if (isNaN(p) || p < 0 || p > 100) {
      return apiError("El porcentaje de anticipo debe ser entre 0 y 100.", undefined, { status: 400, code: "INVALID_PERCENTAGE" });
    }
    updatePayload.porcentaje_anticipo_default = p;
  }
  const errorAnticipo = await validarAnticipos(admin, negocio.id, input, updatePayload);
  if (errorAnticipo) return errorAnticipo;
  for (const [key, column, min, max] of [
    ["anticipacionMinimaMinutos", "anticipacion_minima_minutos", 0, 10080],
    ["anticipacionMaximaDias", "anticipacion_maxima_dias", 1, 365],
  ] as const) {
    if (input[key] === undefined) continue;
    const n = Number(input[key]);
    if (!Number.isInteger(n) || n < min || n > max) {
      return apiError("Ventana de anticipación inválida.", undefined, { status: 400, code: "INVALID_BOOKING_WINDOW" });
    }
    updatePayload[column] = n;
  }
  for (const [key, column] of [
    ["telefonoClienteRequerido", "telefono_cliente_requerido"],
    ["emailClienteRequerido", "email_cliente_requerido"],
    ["notasClienteHabilitadas", "notas_cliente_habilitadas"],
  ] as const) {
    if (input[key] !== undefined) {
      if (typeof input[key] !== "boolean") return apiError(`${key} debe ser booleano.`, undefined, { status: 400 });
      updatePayload[column] = input[key];
    }
  }
  if ((updatePayload.telefono_cliente_requerido ?? negocio.telefono_cliente_requerido) === false &&
      (updatePayload.email_cliente_requerido ?? negocio.email_cliente_requerido) === false) {
    return apiError("Se requiere al menos un medio de contacto.", undefined, { status: 400 });
  }
  if (input.politicaCancelacion !== undefined) {
    if (input.politicaCancelacion !== null &&
        (typeof input.politicaCancelacion !== "string" || input.politicaCancelacion.length > 2000)) {
      return apiError("Política de cancelación inválida (máximo 2000 caracteres).", undefined, { status: 400 });
    }
    updatePayload.politica_cancelacion = typeof input.politicaCancelacion === "string"
      ? input.politicaCancelacion.trim() || null
      : null;
  }

  let { data: updated, error: updateError } = await admin
    .from("negocios").update(updatePayload).eq("id", negocio.id).select(CONFIG_SELECT).single();

  if (updateError && (updateError as { code?: string }).code === "42703") {
    const legacyPayload = { ...updatePayload };
    delete legacyPayload.portal_color_acento;
    delete legacyPayload.anticipacion_minima_minutos;
    delete legacyPayload.anticipo_habilitado;
    delete legacyPayload.minutos_pago_anticipo;
    delete legacyPayload.politica_reembolso;
    delete legacyPayload.anticipacion_maxima_dias;
    const retry = await admin
      .from("negocios").update(legacyPayload).eq("id", negocio.id).select(CONFIG_SELECT_LEGACY).single();
    updated = retry.data ? { ...retry.data, portal_color_acento: "grape", anticipo_habilitado: false, minutos_pago_anticipo: 30, politica_reembolso: "24h", anticipacion_minima_minutos: 0, anticipacion_maxima_dias: 90 } : null;
    updateError = retry.error;
  }
  if (updateError || !updated) throw updateError || new Error("Error al actualizar");
  return mapConfigResponse(updated as unknown as Record<string, unknown>);
}
