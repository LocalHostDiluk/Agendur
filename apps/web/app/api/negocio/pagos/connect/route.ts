import { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { resolveRequestOrigin } from "@/lib/security/origin";
import {
  consultarEstadoConnect,
  iniciarOnboardingConnect,
} from "@/lib/payments/stripe-connect";

function accessError(error: unknown) {
  return error instanceof NegocioAccessError
    ? apiError(error.message, undefined, { status: error.status, code: error.code })
    : null;
}

/**
 * GET /api/negocio/pagos/connect
 * Estado de la cuenta de Stripe Connect del negocio (cobros y depósitos habilitados).
 */
export async function GET() {
  try {
    const access = await requireNegocioAccess("billing:read");
    return apiSuccess(await consultarEstadoConnect(access.negocioId));
  } catch (error: unknown) {
    return accessError(error) ?? apiError(error, "No se pudo consultar la cuenta de cobros.", {
      extra: { route: "GET /api/negocio/pagos/connect" },
    });
  }
}

/**
 * POST /api/negocio/pagos/connect
 * Devuelve la URL de alta/continuación del registro en Stripe.
 */
export async function POST(req: NextRequest) {
  try {
    const access = await requireNegocioAccess("billing:write");
    const origin = resolveRequestOrigin(req);
    const url = await iniciarOnboardingConnect({
      negocioId: access.negocioId,
      email: access.user.email ?? "",
      returnUrl: `${origin}/configuracion?tab=politicas&connect=return`,
      refreshUrl: `${origin}/configuracion?tab=politicas&connect=refresh`,
    });
    return apiSuccess({ url });
  } catch (error: unknown) {
    return accessError(error) ?? apiError(error, "No se pudo iniciar la conexión con Stripe.", {
      extra: { route: "POST /api/negocio/pagos/connect" },
    });
  }
}
