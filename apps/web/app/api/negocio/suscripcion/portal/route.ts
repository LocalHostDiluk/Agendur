import { NextRequest, NextResponse } from "next/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { adminClient } from "@/lib/supabase/admin";
import { StripeGatewayAdapter } from "@/lib/payments/stripe-adapter";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";

/**
 * POST /api/negocio/suscripcion/portal
 * Genera una URL de Stripe Customer Billing Portal para que el dueño de negocio
 * gestione su suscripción, facturas descargables y métodos de pago.
 */
export async function POST(req: NextRequest) {
  try {
    const access = await requireNegocioAccess("billing:write");

    // Consultar el customer_external_id en suscripciones
    const { data: suscripcion, error: subError } = await adminClient
      .from("suscripciones")
      .select("customer_external_id, pasarela")
      .eq("negocio_id", access.negocioId)
      .maybeSingle();

    if (subError) {
      const err: unknown = subError;
      if (err instanceof Error) throw err;
      const msg =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message?: unknown }).message)
          : "Error desconocido";
      throw new Error(`No se pudo consultar la suscripción del negocio: ${msg}`, {
        cause: err,
      });
    }

    if (!suscripcion?.customer_external_id) {
      return NextResponse.json(
        {
          success: false,
          ok: false,
          error:
            "Este negocio aún no tiene un cliente de Stripe asociado. Realiza primero una suscripción con tarjeta.",
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const origin = req.nextUrl.origin;

    // Validate returnUrl against origin to prevent Open Redirect
    let returnUrl = `${origin}/dashboard`;
    if (body.returnUrl) {
      try {
        const parsed = new URL(body.returnUrl, origin);
        if (parsed.origin === origin) {
          returnUrl = parsed.href;
        }
      } catch {
        // Invalid URL, use default
      }
    }

    const stripeAdapter = new StripeGatewayAdapter();
    const portalSession = await stripeAdapter.createPortalSession({
      customerId: suscripcion.customer_external_id,
      returnUrl,
    });

    return apiSuccess({ portalUrl: portalSession.url });
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al procesar suscripción.", {
      extra: { route: "POST /api/negocio/suscripcion/portal" },
    });
  }
}
