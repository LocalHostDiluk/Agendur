import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { enviarPruebaNotificacion } from "@/lib/backend/notificaciones/configuracion-notificaciones";
import { checkRateLimit, shouldEnforceRateLimit } from "@/lib/security/rate-limit";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

const TEST_RATE_LIMIT = 5;
const TEST_RATE_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest | Request): Promise<NextResponse> {
  try {
    const access = await requireNegocioAccess("config:write");

    if (shouldEnforceRateLimit()) {
      const rateLimit = await checkRateLimit(request, {
        limit: TEST_RATE_LIMIT,
        windowMs: TEST_RATE_WINDOW_MS,
        keyPrefix: "negocio:notificaciones:prueba",
        identifier: access.negocioId,
      });
      if (!rateLimit.success) {
        const retrySeconds = Math.max(1, Math.ceil((rateLimit.resetTime - Date.now()) / 1000));
        return NextResponse.json(
          {
            success: false,
            ok: false,
            code: "RATE_LIMITED",
            error: "Has alcanzado el límite de envíos de prueba. Intenta en unos minutos.",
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

    const body: unknown = await request.json().catch(() => null);
    const result = await enviarPruebaNotificacion(access, body);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al enviar la notificación de prueba.", {
      extra: { route: "POST /api/negocio/notificaciones/prueba" },
    });
  }
}
