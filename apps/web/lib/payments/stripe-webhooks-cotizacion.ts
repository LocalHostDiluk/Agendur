import type Stripe from "stripe";
import { adminClient } from "@/lib/supabase/admin";
import { aplicarLimitesPlan } from "./aplicar-limites-plan";
import { extractPlanMetadata, resolvePlanByPriceId } from "./plans";
import { extractSubscriptionPeriodDates } from "./stripe-client";
import type { WebhookProcessResult } from "./types";
import type { EstadoSuscripcion } from "@/lib/types";

const refId = (ref: string | { id: string } | null | undefined) => (typeof ref === "string" ? ref : ref?.id);

async function localizarNegocio(sub: Stripe.Subscription, stripe: Stripe, customerId?: string) {
  if (sub.metadata?.negocio_id) return { negocioId: sub.metadata.negocio_id, customer: null };
  if (customerId) {
    const { data, error } = await adminClient
      .from("suscripciones")
      .select("negocio_id")
      .eq("customer_external_id", customerId)
      .maybeSingle();
    if (error) throw new Error(`Error buscando suscripción por customer: ${error.message}`);
    if (data?.negocio_id) return { negocioId: data.negocio_id as string, customer: null };
    const customer = await stripe.customers.retrieve(customerId);
    if (!customer.deleted) return { negocioId: customer.metadata?.negocio_id || undefined, customer };
  }
  return { negocioId: undefined, customer: null };
}

/**
 * Liga una suscripción creada fuera de nuestro Checkout (p. ej. cotización Business) con su negocio
 * y la deja guardada. Idempotente: upsert por negocio_id.
 */
export async function manejarSuscripcionVinculada(
  event: Stripe.Event,
  stripe: Stripe,
  resolveStatus: (status: string) => EstadoSuscripcion,
): Promise<WebhookProcessResult> {
  const sub = event.data.object as Stripe.Subscription;
  const customerId = refId(sub.customer);
  const { negocioId, customer } = await localizarNegocio(sub, stripe, customerId);
  if (!negocioId) {
    return { received: true, event: event.type, handled: false, subscriptionId: sub.id, message: "Suscripción sin negocio localizable." };
  }

  const price = sub.items?.data?.[0]?.price;
  const porPrecio = resolvePlanByPriceId(price?.id);
  let meta: Record<string, string> | null = porPrecio ?? (sub.metadata?.plan_nombre ? sub.metadata : null);
  if (!meta && customerId) {
    const cliente = customer ?? (await stripe.customers.retrieve(customerId));
    // Cotización Business: el plan puede venir solo en la metadata del customer.
    if (!cliente.deleted && cliente.metadata?.plan_nombre === "business") meta = { plan_nombre: "business" };
  }
  const plan = extractPlanMetadata(meta);
  if (!plan.plan_nombre) {
    return { received: true, event: event.type, handled: false, negocioId, subscriptionId: sub.id, message: "Plan no resuelto; lo maneja checkout.session.completed." };
  }
  if (!plan.intervalo) plan.intervalo = price?.recurring?.interval === "year" ? "anual" : "mensual";

  const estado = resolveStatus(sub.status);
  const { periodStart, periodEnd } = extractSubscriptionPeriodDates(sub);
  const { data, error } = await adminClient
    .from("suscripciones")
    .upsert(
      {
        negocio_id: negocioId,
        estado,
        pasarela: "stripe",
        subscription_external_id: sub.id,
        ...(customerId && { customer_external_id: customerId }),
        ...plan,
        ...(periodStart && { current_period_start: periodStart }),
        ...(periodEnd && { current_period_end: periodEnd }),
        cancel_at_period_end: Boolean(sub.cancel_at_period_end),
        trial_ends_at: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
      },
      { onConflict: "negocio_id" },
    )
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(`Error vinculando suscripción en ${event.type}: ${error?.message ?? "cero filas afectadas"}`);
  }
  await aplicarLimitesPlan(negocioId);
  return { received: true, event: event.type, handled: true, negocioId, subscriptionId: sub.id, customerId, estado };
}
