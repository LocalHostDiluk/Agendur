import type Stripe from "stripe";
import { getStripeClient } from "./stripe-client";

export interface CheckoutAnticipoInput {
  citaId: string;
  negocioId: string;
  negocioSlug: string;
  negocioNombre: string;
  stripeAccountId: string;
  servicioNombre: string;
  moneda?: string | null;
  /** Monto en unidades de moneda (p. ej. pesos), ya calculado con `calcularMontoAnticipo`. */
  monto: number;
  pagarTotal: boolean;
  expiraAt: Date;
  gestionToken?: string;
  /** Token de gestión cifrado: el webhook lo usa para programar el aviso con el enlace correcto. */
  gestionTokenCifrado?: string | null;
  clienteEmail?: string | null;
}

const APP_URL_DEFAULT = "https://www.datesync.me";
// Stripe exige que expires_at quede entre 30 min y 24 h desde que recibe la petición.
const MARGEN_MIN_STRIPE_MS = 31 * 60 * 1000;
const MAX_STRIPE_MS = 23 * 60 * 60 * 1000;

export function resolverMoneda(moneda?: string | null): string {
  const m = (moneda ?? "").trim().toLowerCase();
  return /^[a-z]{3}$/.test(m) ? m : "mxn";
}

export function calcularExpiracionStripe(expiraAt: Date, ahora: number = Date.now()): number {
  const ms = Math.min(MAX_STRIPE_MS, Math.max(expiraAt.getTime() - ahora, MARGEN_MIN_STRIPE_MS));
  return Math.floor((ahora + ms) / 1000);
}

/** Crea la Checkout Session del anticipo como cargo directo en la cuenta conectada del negocio (sin application_fee). */
export async function crearCheckoutAnticipo(input: CheckoutAnticipoInput, stripe: Stripe = getStripeClient()): Promise<{ id: string; url: string }> {
  const base = (process.env.NEXT_PUBLIC_APP_URL || APP_URL_DEFAULT).replace(/\/$/, "");
  const pagina = `${base}/reserva/${input.negocioSlug}${input.gestionToken ? `/cita/${input.gestionToken}` : ""}`;
  const metadata: Record<string, string> = {
    cita_id: input.citaId,
    negocio_id: input.negocioId,
    tipo: "anticipo",
    ...(input.gestionTokenCifrado ? { gt: input.gestionTokenCifrado } : {}),
  };

  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: resolverMoneda(input.moneda),
          unit_amount: Math.round(input.monto * 100),
          product_data: {
            name: `${input.pagarTotal ? "Pago total" : "Anticipo"}: ${input.servicioNombre}`,
            description: input.negocioNombre,
          },
        },
      }],
      expires_at: calcularExpiracionStripe(input.expiraAt),
      metadata,
      payment_intent_data: { metadata },
      success_url: `${pagina}?pago=ok`,
      cancel_url: `${pagina}?pago=cancelado`,
      ...(input.clienteEmail ? { customer_email: input.clienteEmail } : {}),
    },
    { stripeAccount: input.stripeAccountId, idempotencyKey: `anticipo-${input.citaId}` },
  );
  if (!session.url) throw new Error("Stripe no devolvió la URL de pago del anticipo.");
  return { id: session.id, url: session.url };
}
