import type Stripe from "stripe";
import * as Sentry from "@sentry/nextjs";
import { adminClient } from "@/lib/supabase/admin";
import { reembolsoClienteAplica } from "@/lib/utils/anticipo";
import type { PoliticaReembolso } from "@/lib/types";
import { getStripeClient } from "./stripe-client";

export type ResultadoReembolso = "reembolsado" | "sin_reembolso" | "no_aplica" | "fallido";

/** Quién cancela: el negocio siempre reembolsa; el cliente según la política y el tiempo que falta. */
export type MotivoCancelacion = { motivo: "negocio" } | { motivo: "cliente"; politica?: PoliticaReembolso | null; minutosRestantes: number | null };

/** Reembolso completo como cargo directo en la cuenta conectada y marca la cita como reembolsada. Lanza si algo falla. */
export async function reembolsarYMarcar(args: {
  citaId: string;
  negocioId: string;
  paymentIntent: string;
  stripeAccountId: string;
  idempotencyKey?: string;
  extra?: Record<string, unknown>;
  stripe?: Stripe;
}): Promise<void> {
  const { citaId, negocioId, paymentIntent, stripeAccountId, stripe = getStripeClient() } = args;
  await stripe.refunds.create(
    { payment_intent: paymentIntent },
    { stripeAccount: stripeAccountId, idempotencyKey: args.idempotencyKey ?? `reembolso-${citaId}` },
  );
  const { error } = await adminClient
    .from("citas")
    .update({ estado_pago: "reembolsado", ...args.extra })
    .eq("id", citaId)
    .eq("negocio_id", negocioId);
  if (error) throw new Error(`Reembolso emitido pero no se pudo registrar: ${error.message}`);
}

/**
 * Tras cancelar una cita pagada en línea decide y emite el reembolso. Nunca lanza: si falla se registra en Sentry
 * y devuelve "fallido" para que la cancelación proceda con un aviso. El no-show no pasa por aquí (no se reembolsa).
 */
export async function reembolsarCitaCancelada(
  args: { citaId: string; negocioId: string; stripe?: Stripe } & MotivoCancelacion,
): Promise<ResultadoReembolso> {
  const { citaId, negocioId } = args;
  try {
    const [citaRes, negocioRes] = await Promise.all([
      adminClient.from("citas").select("estado_pago, stripe_payment_intent_id").eq("id", citaId).eq("negocio_id", negocioId).maybeSingle(),
      adminClient.from("negocios").select("stripe_account_id").eq("id", negocioId).maybeSingle(),
    ]);
    if (citaRes.error) throw citaRes.error;
    if (negocioRes.error) throw negocioRes.error;
    const paymentIntent = citaRes.data?.stripe_payment_intent_id as string | null | undefined;
    if (citaRes.data?.estado_pago !== "pagado" || !paymentIntent) return "no_aplica";
    if (args.motivo === "cliente" && !reembolsoClienteAplica(args.politica, args.minutosRestantes)) return "sin_reembolso";

    const stripeAccountId = negocioRes.data?.stripe_account_id as string | null | undefined;
    if (!stripeAccountId) throw new Error("El negocio no tiene cuenta de Stripe conectada para reembolsar.");
    await reembolsarYMarcar({ citaId, negocioId, paymentIntent, stripeAccountId, stripe: args.stripe });
    return "reembolsado";
  } catch (error) {
    Sentry.captureException(error, { extra: { context: "reembolsarCitaCancelada", citaId, negocioId, motivo: args.motivo } });
    return "fallido";
  }
}
