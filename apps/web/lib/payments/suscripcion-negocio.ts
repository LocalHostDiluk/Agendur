import { NextRequest, NextResponse } from "next/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { resolveRequestOrigin } from "@/lib/security/origin";
import { checkRateLimit, shouldEnforceRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getSubscriptionUsage,
  getPaymentAdapter,
  getPlanConfig,
  getPlanPriceMxn,
  getPlanStripePriceId,
  isValidPlan,
} from "@/lib/payments";
import { calcularTrialEnd } from "./trial";
import type { PlanNombre, IntervaloPlan, PasarelaPago } from "@/lib/types";

const PASARELAS_VALIDAS: PasarelaPago[] = [
  "manual",
  "transferencia",
  "efectivo",
  "stripe",
];

/**
 * Validates that a URL belongs to the same origin to prevent Open Redirect attacks.
 */
export function validateRedirectUrl(
  url: string | undefined,
  origin: string,
  fallback: string,
): string {
  if (!url) return fallback;
  try {
    const parsed = new URL(url, origin);
    return parsed.origin === origin ? parsed.href : fallback;
  } catch {
    return fallback;
  }
}

export async function obtenerNegocioParaSuscripcion(negocioId: string) {
  const { data: negocio, error } = await createAdminClient()
    .from("negocios")
    .select("id, nombre_comercial, slug")
    .eq("id", negocioId)
    .maybeSingle();

  if (error) {
    const err: unknown = error;
    if (err instanceof Error) throw err;
    const msg =
      typeof err === "object" && err !== null && "message" in err
        ? String((err as { message?: unknown }).message)
        : "Error desconocido";
    throw new Error(`No se pudo consultar el negocio: ${msg}`, { cause: err });
  }

  return negocio ?? null;
}

export async function consultarSuscripcionNegocio(
  negocioId: string,
): Promise<NextResponse> {
  const negocioPromise = obtenerNegocioParaSuscripcion(negocioId);
  const usagePromise = getSubscriptionUsage(negocioId);
  // Evita unhandledRejection si `negocioPromise` falla o devuelve null antes.
  void usagePromise.catch(() => undefined);

  const negocio = await negocioPromise;
  if (!negocio) {
    return apiError("No se encontró un negocio registrado para esta cuenta.", undefined, { status: 404 });
  }
  const usage = await usagePromise;

  // `useSuscripcion` lee { data }: no aplanar esta respuesta.
  return apiSuccess({ data: { negocio, ...usage } });
}

async function iniciarCheckoutStripe(
  req: NextRequest,
  params: {
    negocio: { id: string; nombre_comercial: string };
    userEmail: string;
    planNombre: PlanNombre;
    intervalo: IntervaloPlan;
    successUrl?: string;
    cancelUrl?: string;
  },
): Promise<NextResponse> {
  const planConfig = getPlanConfig(params.planNombre);
  if (
    !getPlanStripePriceId(planConfig, params.intervalo) &&
    getPlanPriceMxn(planConfig, params.intervalo) <= 0
  ) {
    return apiError(
      "El plan Business requiere cotización personalizada. Solicítalo mediante atención empresarial.",
      undefined,
      { status: 400, code: "ENTERPRISE_QUOTE_REQUIRED" },
    );
  }

  if (shouldEnforceRateLimit()) {
    const rateLimit = await checkRateLimit(req, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
      keyPrefix: `negocio:checkout:${params.negocio.id}`,
    });

    if (!rateLimit.success) {
      const retrySeconds = Math.max(1, Math.ceil((rateLimit.resetTime - Date.now()) / 1000));
      return NextResponse.json(
        {
          success: false,
          ok: false,
          error: `Demasiados intentos de pago. Por favor espera ${Math.ceil(retrySeconds / 60)} minuto(s).`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retrySeconds),
            "X-RateLimit-Limit": String(rateLimit.limit),
            "X-RateLimit-Remaining": String(rateLimit.remaining),
          },
        },
      );
    }
  }

  const origin = resolveRequestOrigin(req);
  const adapter = getPaymentAdapter("stripe");
  const { data: actual } = await createAdminClient()
    .from("suscripciones")
    .select("estado, trial_ends_at")
    .eq("negocio_id", params.negocio.id)
    .maybeSingle();
  const result = await adapter.createCheckoutSession({
    trialEnd: calcularTrialEnd(actual),
    negocioId: params.negocio.id,
    userEmail: params.userEmail,
    userName: params.negocio.nombre_comercial,
    planNombre: params.planNombre,
    intervalo: params.intervalo,
    successUrl: validateRedirectUrl(
      params.successUrl,
      origin,
      `${origin}/dashboard?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    ),
    cancelUrl: validateRedirectUrl(
      params.cancelUrl,
      origin,
      `${origin}/dashboard?checkout=cancelled`,
    ),
  });

  return apiSuccess({ checkoutUrl: result.url, sessionId: result.sessionId });
}

function parseCambioSuscripcionBody(rawBody: unknown) {
  const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)
    ? (rawBody as Record<string, unknown>)
    : {};
  const { plan_nombre, intervalo = "mensual", pasarela = "manual", notas_admin, successUrl, cancelUrl } = body;

  if (typeof plan_nombre !== "string" || !isValidPlan(plan_nombre)) {
    return apiError("Selecciona un plan válido: starter, pro o business.", undefined, { status: 400, code: "INVALID_PLAN" });
  }
  if (intervalo !== "mensual" && intervalo !== "anual") {
    return apiError("El periodo de cobro debe ser mensual o anual.", undefined, { status: 400, code: "INVALID_INTERVAL" });
  }
  if (typeof pasarela !== "string" || !PASARELAS_VALIDAS.includes(pasarela as PasarelaPago)) {
    return apiError(`Método de pago no válido. Opciones disponibles: ${PASARELAS_VALIDAS.join(", ")}.`, undefined, { status: 400, code: "INVALID_GATEWAY" });
  }
  if (notas_admin !== undefined && notas_admin !== null && (typeof notas_admin !== "string" || notas_admin.trim().length > 1000)) {
    return apiError("Las notas administrativas no pueden exceder 1000 caracteres.", undefined, { status: 400, code: "INVALID_NOTES" });
  }
  return {
    planNombre: plan_nombre as PlanNombre,
    intervalo: intervalo as IntervaloPlan,
    pasarela: pasarela as PasarelaPago,
    cleanNotas: typeof notas_admin === "string" ? notas_admin.trim() : "",
    successUrl: typeof successUrl === "string" ? successUrl : undefined,
    cancelUrl: typeof cancelUrl === "string" ? cancelUrl : undefined,
  };
}

export async function procesarCambioSuscripcionNegocio(
  req: NextRequest,
  params: { negocioId: string; userEmail: string },
): Promise<NextResponse> {
  const negocio = await obtenerNegocioParaSuscripcion(params.negocioId);
  if (!negocio) {
    return apiError("No se encontró un negocio registrado para esta cuenta.", undefined, { status: 404 });
  }

  const parsed = parseCambioSuscripcionBody(await req.json().catch(() => null));
  if (parsed instanceof NextResponse) return parsed;
  const { planNombre, intervalo, pasarela, cleanNotas, successUrl, cancelUrl } = parsed;

  if (pasarela === "stripe") {
    return iniciarCheckoutStripe(req, { negocio, userEmail: params.userEmail, planNombre, intervalo, successUrl, cancelUrl });
  }

  const origin = resolveRequestOrigin(req);
  const adapter = getPaymentAdapter(pasarela);
  const result = await adapter.createCheckoutSession({
    negocioId: negocio.id,
    userEmail: params.userEmail,
    userName: negocio.nombre_comercial,
    planNombre,
    intervalo,
    successUrl: validateRedirectUrl(successUrl, origin, `${origin}/dashboard?subscription=pending`),
    cancelUrl: validateRedirectUrl(cancelUrl, origin, `${origin}/dashboard`),
    metadata: { notas: cleanNotas || `Solicitud de pago pendiente (${pasarela})` },
  });

  return apiSuccess({
    message: `Solicitud de suscripción al plan ${planNombre} registrada. Pendiente de confirmación de pago vía ${pasarela}.`,
    sessionId: result.sessionId,
    redirectUrl: result.url,
    estado: "pending_confirmation",
  });
}
