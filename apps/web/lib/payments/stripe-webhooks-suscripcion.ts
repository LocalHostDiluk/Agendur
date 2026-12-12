import type Stripe from "stripe";
import { adminClient } from "@/lib/supabase/admin";
import { aplicarLimitesPlan } from "./aplicar-limites-plan";
import type { WebhookProcessResult } from "./types";

export async function updateSubscriptionByExternalId(
  subscriptionId: string,
  payload: Record<string, unknown>,
  eventType: string,
  required = true,
): Promise<boolean> {
  const { data, error } = await adminClient
    .from("suscripciones")
    .update(payload)
    .eq("subscription_external_id", subscriptionId)
    .select("id, negocio_id")
    .maybeSingle();

  if (error || (!data && required)) {
    throw new Error(`Error actualizando suscripción en ${eventType}: ${error?.message ?? "suscripción no encontrada"}`);
  }
  // Cambió el plan (límites) o la suscripción volvió a estar activa: ajusta lo activo a los límites vigentes.
  if (data && ("limite_profesionales" in payload || payload.estado === "active")) await aplicarLimitesPlan(data.negocio_id);
  return Boolean(data);
}

export async function handleInvoiceStatusEvent(
  event: Stripe.Event,
  resolveInvoiceSubId: (invoice: Stripe.Invoice) => string | null,
  targetEstado: "active" | "past_due",
): Promise<WebhookProcessResult> {
  const invoice = event.data.object as Stripe.Invoice;
  const subId = resolveInvoiceSubId(invoice);
  if (!subId) {
    return { received: true, event: event.type, handled: false, message: "Factura sin suscripción asociada." };
  }
  // La factura de $0 al iniciar una prueba no debe convertirla en 'active'; customer.subscription.updated trae el estado real.
  if (targetEstado === "active" && invoice.amount_paid === 0) {
    return { received: true, event: event.type, handled: false, subscriptionId: subId, message: "Factura de $0; el estado lo define customer.subscription.updated." };
  }

  await updateSubscriptionByExternalId(subId, { estado: targetEstado }, event.type);
  return { received: true, event: event.type, handled: true, subscriptionId: subId, estado: targetEstado };
}
