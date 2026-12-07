import { cache } from "react";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertActiveSubscription } from "@/lib/payments/guards";
import { apiError } from "@/lib/utils/api-error";
import type { NegocioAccess } from "@/lib/auth/negocio-access";

const CONFIG_SELECT =
  "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, pais, zona_horaria, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion, porcentaje_anticipo_default";

export async function consultarConfiguracion(access: NegocioAccess) {
  const admin = createAdminClient();

  const { data: negocio, error: negError } = await admin
    .from("negocios")
    .select(CONFIG_SELECT)
    .eq("id", access.negocioId)
    .maybeSingle();

  if (negError || !negocio) {
    return apiError("No se encontró un negocio para esta cuenta.", undefined, { status: 404 });
  }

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
      telefonoClienteRequerido: negocio.telefono_cliente_requerido,
      emailClienteRequerido: negocio.email_cliente_requerido,
      notasClienteHabilitadas: negocio.notas_cliente_habilitadas,
      politicaCancelacion: negocio.politica_cancelacion,
      porcentajeAnticipo: Number(negocio.porcentaje_anticipo_default),
      cobroAnticipoObligatorio: Number(negocio.porcentaje_anticipo_default) > 0,
    },
  };
}

export const getCachedConfiguracion = cache(consultarConfiguracion);

export async function prepararActualizacionConfiguracion(access: NegocioAccess) {
  const admin = createAdminClient();

  const [negResult, subResult] = await Promise.allSettled([
    admin
      .from("negocios")
      .select("id, telefono_cliente_requerido, email_cliente_requerido")
      .eq("id", access.negocioId)
      .maybeSingle(),
    assertActiveSubscription(access.negocioId),
  ]);

  if (negResult.status === "rejected") throw negResult.reason;
  const { data: negocio, error: negError } = negResult.value;
  if (negError || !negocio) {
    return apiError("No se encontró un negocio para esta cuenta.", undefined, { status: 404 });
  }
  if (subResult.status === "rejected") throw subResult.reason;

  return { admin, negocio };
}

export async function actualizarConfiguracion(context: Exclude<Awaited<ReturnType<typeof prepararActualizacionConfiguracion>>, NextResponse>, body: unknown) {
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
    if (typeof input.zonaHoraria !== "string" || input.zonaHoraria.length > 60) {
      return apiError("Zona horaria inválida.", undefined, { status: 400 });
    }
    try {
      new Intl.DateTimeFormat("en", { timeZone: input.zonaHoraria });
    } catch {
      return apiError("Zona horaria inválida.", undefined, { status: 400 });
    }
    updatePayload.zona_horaria = input.zonaHoraria;
  }

  if (input.logoUrl !== undefined) {
    // Acaba en un <img src> de la página pública: se bloquea javascript: y data:.
    if (input.logoUrl !== null &&
        (typeof input.logoUrl !== "string" || input.logoUrl.length > 500 ||
         !/^(https?:\/\/|\/)[^\s]+$/.test(input.logoUrl))) {
      return apiError("URL de logo inválida.", undefined, { status: 400 });
    }
    updatePayload.logo_url = input.logoUrl || null;
  }

  if (input.monedaPrincipal !== undefined) {
    // La columna es VARCHAR(3) NOT NULL: sin esto, "pesos" o null dan 500 de Postgres.
    if (typeof input.monedaPrincipal !== "string" || !/^[A-Z]{3}$/.test(input.monedaPrincipal)) {
      return apiError("Moneda inválida (código ISO de tres letras).", undefined, { status: 400 });
    }
    updatePayload.moneda_principal = input.monedaPrincipal;
  }

  if (input.porcentajeAnticipo !== undefined) {
    const p = Number(input.porcentajeAnticipo);
    if (isNaN(p) || p < 0 || p > 100) {
      return apiError(
        "El porcentaje de anticipo debe ser entre 0 y 100.",
        undefined,
        { status: 400, code: "INVALID_PERCENTAGE" }
      );
    }
    updatePayload.porcentaje_anticipo_default = p;
  }

  for (const [key, column] of [
    ["telefonoClienteRequerido", "telefono_cliente_requerido"],
    ["emailClienteRequerido", "email_cliente_requerido"],
    ["notasClienteHabilitadas", "notas_cliente_habilitadas"],
  ] as const) {
    if (input[key] !== undefined) {
      if (typeof input[key] !== "boolean") {
        return apiError(`${key} debe ser booleano.`, undefined, { status: 400 });
      }
      updatePayload[column] = input[key];
    }
  }

  if (
    (updatePayload.telefono_cliente_requerido ?? negocio.telefono_cliente_requerido) === false &&
    (updatePayload.email_cliente_requerido ?? negocio.email_cliente_requerido) === false
  ) {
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

  const { data: updated, error: updateError } = await admin
    .from("negocios")
    .update(updatePayload)
    .eq("id", negocio.id)
    .select(CONFIG_SELECT)
    .single();

  if (updateError || !updated) {
    throw updateError || new Error("Error al actualizar");
  }

  return {
    configuracion: {
      id: updated.id,
      nombreNegocio: updated.nombre_comercial,
      slug: updated.slug,
      logoUrl: updated.logo_url,
      giroComercial: updated.giro_comercial,
      monedaPrincipal: updated.moneda_principal,
      pais: updated.pais ?? null,
      zonaHoraria: updated.zona_horaria ?? null,
      telefonoClienteRequerido: updated.telefono_cliente_requerido,
      emailClienteRequerido: updated.email_cliente_requerido,
      notasClienteHabilitadas: updated.notas_cliente_habilitadas,
      politicaCancelacion: updated.politica_cancelacion,
      porcentajeAnticipo: Number(updated.porcentaje_anticipo_default),
      cobroAnticipoObligatorio: Number(updated.porcentaje_anticipo_default) > 0,
    },
  };
}
