import { cache } from "react";
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import {
  getCachedNegocioAccess,
  hasCapability,
  listNegocioAccess,
  ROLE_CAPABILITIES,
  type NegocioAccess,
} from "@/lib/auth/negocio-access";
import { isSubscriptionExpired } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/utils/api-error";

const NEGOCIO_ME_SELECT =
  "id, nombre_comercial, slug, giro_comercial, ciudad, sucursales_estimadas, logo_url, moneda_principal, pais, zona_horaria";
const SUSCRIPCION_ME_SELECT =
  "plan_nombre, estado, intervalo, trial_ends_at, current_period_start, current_period_end, limite_sucursales, limite_profesionales, pasarela";

function countBranches(sucursalesRes: {
  data?: Array<{ id: string; activa?: boolean }> | null;
  count?: number | null;
  error?: unknown;
}): { total: number; activas: number } | NextResponse {
  if (sucursalesRes.error) {
    return apiError(sucursalesRes.error, "No se pudo consultar las sucursales.", { status: 503 });
  }
  if (Array.isArray(sucursalesRes.data)) {
    return {
      total: sucursalesRes.data.length,
      activas: sucursalesRes.data.filter((s) => s.activa).length,
    };
  }
  if (typeof sucursalesRes.count === "number") {
    return { total: sucursalesRes.count, activas: sucursalesRes.count };
  }
  return apiError("No se pudo contar sucursales.", "No se pudo consultar las sucursales.", { status: 503 });
}

export async function getAuthMePayload(access: NegocioAccess) {
  const admin = createAdminClient();
  let sucursalesQuery = admin
    .from("sucursales")
    .select("id, activa")
    .eq("negocio_id", access.negocioId);
  if (access.sucursalIds) sucursalesQuery = sucursalesQuery.in("id", access.sucursalIds);
  else if (access.sucursalId) sucursalesQuery = sucursalesQuery.eq("id", access.sucursalId);

  const [negocioRes, perfilRes, sucursalesRes, suscripcionRes] = await Promise.all([
    admin.from("negocios").select(NEGOCIO_ME_SELECT).eq("id", access.negocioId).maybeSingle(),
    admin.from("perfiles_usuario").select("nombres, apellidos, telefono, locale").eq("usuario_id", access.user.id).maybeSingle(),
    sucursalesQuery,
    hasCapability(access, "billing:read")
      ? admin.from("suscripciones").select(SUSCRIPCION_ME_SELECT).eq("negocio_id", access.negocioId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (negocioRes.error || !negocioRes.data) {
    return {
      ok: false as const,
      response: apiError(negocioRes.error || "No se encontró el negocio.", "No se pudo consultar el negocio.", {
        status: negocioRes.error ? 503 : 403,
      }),
    };
  }
  if (perfilRes.error && !["42P01", "PGRST205"].includes(perfilRes.error.code)) {
    return { ok: false as const, response: apiError(perfilRes.error, "No se pudo consultar el perfil.", { status: 503 }) };
  }

  const branchCounts = countBranches(sucursalesRes);
  if (branchCounts instanceof NextResponse) return { ok: false as const, response: branchCounts };

  if (suscripcionRes.error) Sentry.captureException(suscripcionRes.error);
  const negocio = negocioRes.data;
  const suscripcion = suscripcionRes.data ?? null;
  const availableBusinesses =
    access.availableBusinesses ??
    (await listNegocioAccess(access.user)).map(({ negocioId, nombre, role }) => ({ id: negocioId, nombre, role }));

  const responseData = {
    user: { id: access.user.id, email: access.user.email },
    negocio: {
      id: negocio.id,
      nombreComercial: negocio.nombre_comercial,
      nombre_comercial: negocio.nombre_comercial,
      slug: negocio.slug,
      giroComercial: negocio.giro_comercial,
      giro_comercial: negocio.giro_comercial,
      ciudad: negocio.ciudad ?? null,
      sucursalesEstimadas: negocio.sucursales_estimadas ?? null,
      sucursales_estimadas: negocio.sucursales_estimadas ?? null,
      logoUrl: negocio.logo_url,
      logo_url: negocio.logo_url,
      monedaPrincipal: negocio.moneda_principal,
      moneda_principal: negocio.moneda_principal,
      pais: negocio.pais ?? null,
      zona_horaria: negocio.zona_horaria ?? null,
    },
    access: {
      role: access.role,
      sucursalId: access.sucursalId,
      profesionalId: access.profesionalId,
      profesionalIds: access.profesionalIds,
      sucursalIds: access.sucursalIds,
      capabilities: ROLE_CAPABILITIES[access.role].filter((cap) => hasCapability(access, cap)),
    },
    availableBusinesses,
    suscripcion,
    ...(suscripcion ? { estaVencida: isSubscriptionExpired(suscripcion) } : {}),
    perfil: perfilRes.error ? null : perfilRes.data,
    sucursalesCount: branchCounts.total,
    sucursalesActivasCount: branchCounts.activas,
    onboardingStatus: access.role === "owner" && branchCounts.total === 0 ? "required" : "complete",
  };

  return { ok: true as const, status: 200 as const, data: responseData };
}

export const getCachedAuthMePayload = cache(async () => getAuthMePayload(await getCachedNegocioAccess()));
