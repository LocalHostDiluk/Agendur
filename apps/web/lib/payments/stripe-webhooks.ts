import Stripe from "stripe";
import * as Sentry from "@sentry/nextjs";
import { adminClient } from "@/lib/supabase/admin";
import { extractPlanMetadata, resolvePlanByPriceId } from "./plans";
import { sincronizarCuentaConnect } from "./stripe-connect";
import { esSesionAnticipo, manejarAnticipoExpirado, manejarAnticipoPagado, manejarReembolsoCobro } from "./stripe-webhooks-anticipos";
import {
  getStripeClient,
  construirEventoStripe,
  extractSubscriptionPeriodDates,
  extractInvoiceSubscriptionId,
  mapStripeStatus,
} from "./stripe-client";
import type { WebhookProcessResult } from "./types";
import type { EstadoSuscripcion } from "@/lib/types";

export interface StripeWebhookHandlers {
  mapStatus?: (status: string) => EstadoSuscripcion;
  extractSubId?: (invoice: Stripe.Invoice) => string | null;
}

const extractRefId = (ref: string | { id: string } | null | undefined) =>
  typeof ref === "string" ? ref : ref?.id;

async function claimWebhookEvent(event: Stripe.Event): Promise<WebhookProcessResult | null> {
  const { error } = await adminClient
    .from("stripe_webhook_events")
    .insert({ event_id: event.id, event_type: event.type });

  if (!error) return null;
  if (error.code === "23505") {
    return { received: true, event: event.type, handled: false, message: "Evento ya procesado previamente." };
  }
  throw new Error(`No se pudo verificar la idempotencia del evento Stripe: ${error.message}`);
}

async function releaseWebhookClaim(eventId: string, eventType: string): Promise<void> {
  const { error } = await adminClient.from("stripe_webhook_events").delete().eq("event_id", eventId);
  if (error) {
    Sentry.captureException(new Error(`No se pudo liberar el reclamo del evento Stripe ${eventId}: ${error.message}`), {
      extra: { context: "stripe.idempotencia.release", eventType },
    });
  }
}

async function updateSubscriptionByExternalId(
  subscriptionId: string,
  payload: Record<string, unknown>,
  eventType: string,
): Promise<void> {
  const { data, error } = await adminClient
    .from("suscripciones")
    .update(payload)
    .eq("subscription_external_id", subscriptionId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    throw new Error(`Error actualizando suscripción en ${eventType}: ${error?.message ?? "suscripción no encontrada"}`);
  }
}

async function handleCheckoutCompleted(
  event: Stripe.Event,
  stripe: Stripe,
  resolveStatus: (status: string) => EstadoSuscripcion,
): Promise<WebhookProcessResult> {
  const session = event.data.object as Stripe.Checkout.Session;
  const negocioId = session.metadata?.negocio_id || session.client_reference_id;
  if (!negocioId) {
    return { received: true, event: event.type, handled: false, message: "Evento sin negocio_id asociado." };
  }
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    return {
      received: true,
      event: event.type,
      handled: false,
      negocioId,
      message: `Checkout sin pago confirmado (${session.payment_status ?? "desconocido"}).`,
    };
  }

  const subscriptionId = extractRefId(session.subscription);
  const customerId = extractRefId(session.customer);
  let estado: EstadoSuscripcion = "active";
  let periodStart: string | undefined;
  let periodEnd: string | undefined;
  let trialEndsAt: string | null | undefined;

  if (subscriptionId) {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    ({ periodStart, periodEnd } = extractSubscriptionPeriodDates(sub));
    estado = resolveStatus(sub.status);
    trialEndsAt = sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null;
  }

  const { data: filaActiva, error: dbError } = await adminClient
    .from("suscripciones")
    .upsert(
      {
        negocio_id: negocioId,
        estado,
        pasarela: "stripe",
        customer_external_id: customerId || null,
        subscription_external_id: subscriptionId || null,
        ...extractPlanMetadata(session.metadata),
        ...(periodStart && { current_period_start: periodStart }),
        ...(periodEnd && { current_period_end: periodEnd }),
        ...(trialEndsAt !== undefined && { trial_ends_at: trialEndsAt }),
      },
      { onConflict: "negocio_id" },
    )
    .select("id")
    .single();

  if (dbError || !filaActiva) {
    throw new Error(`Error actualizando suscripción en checkout.session.completed: ${dbError?.message ?? "cero filas afectadas"}`);
  }

  return { received: true, event: event.type, handled: true, negocioId, subscriptionId, customerId, estado };
}

async function handleInvoiceStatusEvent(
  event: Stripe.Event,
  resolveInvoiceSubId: (invoice: Stripe.Invoice) => string | null,
  targetEstado: "active" | "past_due",
): Promise<WebhookProcessResult> {
  const invoice = event.data.object as Stripe.Invoice;
  const subId = resolveInvoiceSubId(invoice);
  if (!subId) {
    return { received: true, event: event.type, handled: false, message: "Factura sin suscripción asociada." };
  }

  await updateSubscriptionByExternalId(subId, { estado: targetEstado }, event.type);
  return { received: true, event: event.type, handled: true, subscriptionId: subId, estado: targetEstado };
}

/**
 * Procesa eventos de webhooks de Stripe validando la firma criptográfica
 * y aplicando control de idempotencia atómico en `stripe_webhook_events`.
 */
export async function processStripeWebhookEvent(
  payload: string | Buffer,
  signature: string,
  handlers?: StripeWebhookHandlers,
): Promise<WebhookProcessResult> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    const allowUnverified =
      (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") &&
      process.env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS === "true";
    if (allowUnverified) {
      return {
        received: true,
        event: "unverified",
        handled: false,
        message: "STRIPE_WEBHOOK_SECRET no configurado. Evento omitido de forma segura en desarrollo.",
      };
    }
    throw new Error("STRIPE_WEBHOOK_SECRET no está configurado.");
  }

  const stripe = getStripeClient();
  let event: Stripe.Event;
  try {
    event = await construirEventoStripe(stripe, payload, signature, webhookSecret);
  } catch (err: unknown) {
    const errorMsg = `Firma de webhook de Stripe inválida: ${err instanceof Error ? err.message : String(err)}`;
    Sentry.captureException(err, { extra: { context: "constructEvent" } });
    throw new Error(errorMsg, { cause: err });
  }

  const alreadyProcessed = await claimWebhookEvent(event);
  if (alreadyProcessed) return alreadyProcessed;

  try {
    return await aplicarEventoVerificado(event, stripe, handlers);
  } catch (err: unknown) {
    await releaseWebhookClaim(event.id, event.type);
    throw err;
  }
}

/**
 * Aplica el efecto de un evento cuya firma ya fue verificada.
 */
export async function aplicarEventoVerificado(
  event: Stripe.Event,
  stripe: Stripe,
  handlers?: StripeWebhookHandlers,
): Promise<WebhookProcessResult> {
  const resolveStatus = handlers?.mapStatus ?? mapStripeStatus;
  const resolveInvoiceSubId = handlers?.extractSubId ?? extractInvoiceSubscriptionId;

  try {
    switch (event.type) {
      case "checkout.session.completed":
        if (esSesionAnticipo(event)) return await manejarAnticipoPagado(event, stripe);
        return await handleCheckoutCompleted(event, stripe, resolveStatus);

      case "checkout.session.expired":
        return esSesionAnticipo(event) ? await manejarAnticipoExpirado(event) : { received: true, event: event.type, handled: false, message: "Sesión de suscripción expirada; sin acción." };
      case "charge.refunded":
        return await manejarReembolsoCobro(event);

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const estado = resolveStatus(sub.status);
        const { periodStart: formattedStart, periodEnd: formattedEnd } = extractSubscriptionPeriodDates(sub);
        await updateSubscriptionByExternalId(
          sub.id,
          {
            estado,
            cancel_at_period_end: Boolean(sub.cancel_at_period_end),
            ...(formattedStart && { current_period_start: formattedStart }),
            ...(formattedEnd && { current_period_end: formattedEnd }),
            ...extractPlanMetadata(resolvePlanByPriceId(sub.items?.data?.[0]?.price?.id) ?? sub.metadata),
          },
          event.type,
        );
        return { received: true, event: event.type, handled: true, subscriptionId: sub.id, estado };
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await updateSubscriptionByExternalId(sub.id, { estado: "canceled", cancel_at_period_end: false }, event.type);
        return { received: true, event: event.type, handled: true, subscriptionId: sub.id, estado: "canceled" };
      }

      case "account.updated": {
        const account = event.data.object as Stripe.Account;
        await sincronizarCuentaConnect(account);
        return { received: true, event: event.type, handled: Boolean(account.metadata?.negocio_id) };
      }

      case "invoice.payment_failed":
        return await handleInvoiceStatusEvent(event, resolveInvoiceSubId, "past_due");

      case "invoice.paid":
      case "invoice.payment_succeeded":
        return await handleInvoiceStatusEvent(event, resolveInvoiceSubId, "active");

      default:
        return { received: true, event: event.type, handled: false, message: `Evento ${event.type} no requiere acción directa.` };
    }
  } catch (error) {
    Sentry.captureException(error, { extra: { context: "StripeGatewayAdapter.handleWebhookEvent", eventType: event.type } });
    throw error;
  }
}
