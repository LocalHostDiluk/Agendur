import { NextRequest } from "next/server";
import { urlPagoPorToken } from "@/lib/backend/reservas/gestion-pago";
import {
  cancelarReservaPorToken,
  consultarReservaPorToken,
  isValidManageToken,
} from "@/lib/backend/reservas/gestion-publica";
import { enforceRateLimitResponse, getClientIp } from "@/lib/security/rate-limit";
import { shouldEnforceTurnstile, verifyTurnstileToken } from "@/lib/security/turnstile";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

interface RouteContext {
  params: Promise<{ token: string }>;
}

/**
 * GET /api/cliente/reservas/[token]
 * Retorna el comprobante público sanitizado de una cita mediante su token opaco.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const rateLimited = await enforceRateLimitResponse(
      request,
      { limit: 30, windowMs: 60 * 1000, keyPrefix: "cliente:reserva-token:get" },
      "Demasiadas consultas de comprobante. Intenta en un momento.",
    );
    if (rateLimited) return rateLimited;

    const { token } = await context.params;
    if (!isValidManageToken(token)) {
      return apiError("Enlace de cita no encontrado.", undefined, {
        status: 404,
        code: "APPOINTMENT_NOT_FOUND",
        capture: false,
      });
    }

    const slug = new URL(request.url).searchParams.get("slug")?.trim() || undefined;
    const comprobante = await consultarReservaPorToken(token, slug);
    if (!comprobante) {
      return apiError("No encontramos esta cita o el enlace ya no está disponible.", undefined, {
        status: 404,
        code: "APPOINTMENT_NOT_FOUND",
        capture: false,
      });
    }

    return apiSuccess({ data: comprobante });
  } catch (error: unknown) {
    return apiError(error, "No se pudo consultar el comprobante de tu cita.", {
      extra: { route: "GET /api/cliente/reservas/[token]" },
    });
  }
}

/**
 * PATCH /api/cliente/reservas/[token]
 * Cancela la cita autorizada por el token opaco respetando estado y horario futuro,
 * o con `{ accion: "pagar" }` devuelve la URL del Checkout abierto para completar el anticipo.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const rateLimited = await enforceRateLimitResponse(
      request,
      { limit: 10, windowMs: 10 * 60 * 1000, keyPrefix: "cliente:reserva-token:cancel" },
      "Demasiados intentos de cancelación. Intenta más tarde.",
    );
    if (rateLimited) return rateLimited;

    const { token } = await context.params;
    if (!isValidManageToken(token)) {
      return apiError("Enlace de cita inválido.", undefined, {
        status: 404,
        code: "APPOINTMENT_NOT_FOUND",
        capture: false,
      });
    }

    const body: unknown = await request.json().catch(() => ({}));
    const payload = body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

    if (payload.accion !== undefined && payload.accion !== "cancelar" && payload.accion !== "pagar") {
      return apiError("Acción no soportada en este enlace.", undefined, {
        status: 400,
        code: "UNSUPPORTED_MANAGE_ACTION",
        capture: false,
      });
    }

    // Solo lee el enlace de pago de la cita autorizada por el token: no exige Turnstile.
    if (payload.accion === "pagar") return apiSuccess({ data: { checkoutUrl: await urlPagoPorToken(token) } });

    if (shouldEnforceTurnstile()) {
      const rawTurnstile = payload.turnstileToken;
      const verified = await verifyTurnstileToken(
        typeof rawTurnstile === "string" ? rawTurnstile : undefined,
        getClientIp(request),
      );
      if (!verified.success) {
        const isUnavailable =
          verified.error?.includes("no disponible") || verified.error?.includes("comunicarse");
        return apiError(
          verified.error || "Por favor completa la verificación anti-spam.",
          undefined,
          { status: isUnavailable ? 503 : 400, code: "TURNSTILE_FAILED", capture: false },
        );
      }
    }

    const comprobante = await cancelarReservaPorToken(token);
    return apiSuccess({ data: comprobante });
  } catch (error: unknown) {
    return apiError(error, "No se pudo cancelar la cita.", {
      extra: { route: "PATCH /api/cliente/reservas/[token]" },
    });
  }
}
