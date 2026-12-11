import { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { resolveRequestOrigin } from "@/lib/security/origin";
import {
  consultarEstadoConnect,
  crearEnlacePanelConnect,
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
 * body.accion = "onboarding" (por defecto): URL de alta/continuación en Stripe.
 * body.accion = "panel": URL de un solo uso al panel de Stripe del negocio.
 */
export async function POST(req: NextRequest) {
  try {
    const access = await requireNegocioAccess("billing:write");
    const body = (await req.json().catch(() => ({}))) as { accion?: unknown };
    const accion = body.accion ?? "onboarding";
    if (accion !== "onboarding" && accion !== "panel") {
      return apiError("Acción no válida.", undefined, { status: 400, code: "INVALID_ACTION" });
    }

    if (accion === "panel") {
      return apiSuccess({ url: await crearEnlacePanelConnect(access.negocioId) });
    }

    const origin = resolveRequestOrigin(req);
    const url = await iniciarOnboardingConnect({
      negocioId: access.negocioId,
      email: access.user.email ?? "",
      returnUrl: `${origin}/pagos?connect=return`,
      refreshUrl: `${origin}/pagos?connect=refresh`,
    });
    return apiSuccess({ url });
  } catch (error: unknown) {
    return accessError(error) ?? apiError(error, "No se pudo iniciar la conexión con Stripe.", {
      extra: { route: "POST /api/negocio/pagos/connect" },
    });
  }
}
