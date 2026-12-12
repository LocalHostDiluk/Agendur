import type Stripe from "stripe";
import * as Sentry from "@sentry/nextjs";
import { adminClient } from "@/lib/supabase/admin";
import { programarNotificacionesCitaCreada } from "@/lib/backend/notificaciones/programar-notificaciones";
import { decryptManageToken } from "@/lib/backend/notificaciones/token-crypto";
import { reembolsarYMarcar } from "./anticipo-reembolso";
import type { WebhookProcessResult } from "./types";

type Resultado = WebhookProcessResult;
interface CitaAnticipo {
  id: string;
  cliente_id: string | null;
  sucursal_id: string;
  fecha: string;
  hora_inicio: string;
  estado: string;
  estado_pago: string;
  cliente?: { telefono?: string | null; email?: string | null } | Array<{ telefono?: string | null; email?: string | null }> | null;
}

/** Sesión de Checkout de un anticipo de cita (no de una suscripción). */
export function esSesionAnticipo(event: Stripe.Event): boolean {
  const session = event.data.object as Stripe.Checkout.Session;
  return session.mode === "payment" && session.metadata?.tipo === "anticipo" && Boolean(session.metadata?.cita_id);
}

const refId = (ref: string | { id: string } | null | undefined) => (typeof ref === "string" ? ref : ref?.id);
const sinAccion = (event: Stripe.Event, message: string, negocioId?: string): Resultado =>
  ({ received: true, event: event.type, handled: false, negocioId, message });

/** Carga la cita y comprueba que el evento viene de la cuenta conectada del negocio dueño de la cita. */
type ContextoAnticipo =
  | { ok: false; error: string }
  | { ok: true; cita: CitaAnticipo; negocioId: string; cuenta: string; zonaNegocio: string | null };

async function cargarCitaDelEvento(event: Stripe.Event, session: Stripe.Checkout.Session): Promise<ContextoAnticipo> {
  const citaId = session.metadata?.cita_id as string;
  const negocioId = session.metadata?.negocio_id as string | undefined;
  if (!negocioId) return { ok: false, error: "Anticipo sin negocio_id." };

  const [citaRes, negocioRes] = await Promise.all([
    adminClient.from("citas")
      .select("id, cliente_id, sucursal_id, fecha, hora_inicio, estado, estado_pago, cliente:clientes!citas_cliente_negocio_fkey(telefono, email)")
      .eq("id", citaId).eq("negocio_id", negocioId).maybeSingle(),
    adminClient.from("negocios").select("stripe_account_id, zona_horaria").eq("id", negocioId).maybeSingle(),
  ]);
  if (citaRes.error) throw new Error(`No se pudo leer la cita del anticipo: ${citaRes.error.message}`);
  if (negocioRes.error) throw new Error(`No se pudo leer el negocio del anticipo: ${negocioRes.error.message}`);
  const cuenta = negocioRes.data?.stripe_account_id as string | null | undefined;
  if (!citaRes.data || !cuenta || event.account !== cuenta) {
    Sentry.captureMessage("Evento de anticipo ignorado: cita inexistente o cuenta conectada distinta.", {
      extra: { eventId: event.id, citaId, account: event.account },
    });
    return { ok: false, error: "Cita o cuenta conectada no coinciden." };
  }
  return { ok: true, cita: citaRes.data as unknown as CitaAnticipo, negocioId, cuenta, zonaNegocio: negocioRes.data?.zona_horaria as string | null };
}

async function notificarAnticipoConfirmado(cita: CitaAnticipo, negocioId: string, session: Stripe.Checkout.Session, zonaNegocio: string | null) {
  try {
    const { data: sucursal } = await adminClient.from("sucursales").select("zona_horaria").eq("id", cita.sucursal_id).maybeSingle();
    const cliente = Array.isArray(cita.cliente) ? cita.cliente[0] : cita.cliente;
    const cifrado = session.metadata?.gt;
    await programarNotificacionesCitaCreada({
      citaId: cita.id, negocioId, clienteId: cita.cliente_id, fecha: cita.fecha, horaInicio: cita.hora_inicio,
      zonaHoraria: (sucursal?.zona_horaria as string | null) || zonaNegocio,
      clienteEmail: cliente?.email, clienteTelefono: cliente?.telefono,
      gestionToken: (cifrado && decryptManageToken(cifrado)) || undefined,
    });
  } catch (error) {
    Sentry.captureException(error, { extra: { context: "anticipo.notificaciones", citaId: cita.id } });
  }
}

/** Pago llegó cuando la cita ya no esperaba pago: devuelve el total y deja la cita como reembolsada. */
async function reembolsarPagoTardio(stripe: Stripe, session: Stripe.Checkout.Session, cita: CitaAnticipo, negocioId: string, cuenta: string) {
  const paymentIntent = refId(session.payment_intent);
  if (!paymentIntent) throw new Error("Pago tardío sin payment_intent: no se puede reembolsar.");
  await reembolsarYMarcar({
    stripe, citaId: cita.id, negocioId, paymentIntent, stripeAccountId: cuenta, idempotencyKey: `reembolso-tardio-${session.id}`,
    extra: { stripe_payment_intent_id: paymentIntent, stripe_checkout_session_id: session.id },
  });
}

export async function manejarAnticipoPagado(event: Stripe.Event, stripe: Stripe): Promise<Resultado> {
  const session = event.data.object as Stripe.Checkout.Session;
  if (session.payment_status !== "paid") return sinAccion(event, `Anticipo sin pago confirmado (${session.payment_status}).`);
  const ctx = await cargarCitaDelEvento(event, session);
  if (!ctx.ok) return sinAccion(event, ctx.error);
  const { cita, negocioId, cuenta } = ctx;

  if (cita.estado_pago === "pagado" || cita.estado_pago === "reembolsado") {
    return sinAccion(event, "Anticipo ya registrado.", negocioId);
  }
  const { data: confirmada, error } = await adminClient.from("citas")
    .update({
      estado: "confirmada", estado_pago: "pagado", metodo_pago_anticipo: "stripe",
      monto_anticipo_pagado: (session.amount_total ?? 0) / 100,
      stripe_payment_intent_id: refId(session.payment_intent) ?? null, stripe_checkout_session_id: session.id,
    })
    .eq("id", cita.id).eq("negocio_id", negocioId).eq("estado_pago", "pendiente").in("estado", ["pendiente_pago", "confirmada"])
    .select("id").maybeSingle();
  if (error) throw new Error(`No se pudo confirmar la cita con anticipo: ${error.message}`);

  if (confirmada) {
    await notificarAnticipoConfirmado(cita, negocioId, session, ctx.zonaNegocio);
    return { received: true, event: event.type, handled: true, negocioId };
  }
  await reembolsarPagoTardio(stripe, session, cita, negocioId, cuenta);
  return { received: true, event: event.type, handled: true, negocioId, message: "Pago tardío reembolsado." };
}

export async function manejarAnticipoExpirado(event: Stripe.Event): Promise<Resultado> {
  const session = event.data.object as Stripe.Checkout.Session;
  const ctx = await cargarCitaDelEvento(event, session);
  if (!ctx.ok) return sinAccion(event, ctx.error);
  const { error } = await adminClient.from("citas")
    .update({ estado: "cancelada", estado_pago: "expirado" })
    .eq("id", ctx.cita.id).eq("negocio_id", ctx.negocioId).eq("estado", "pendiente_pago").eq("estado_pago", "pendiente");
  if (error) throw new Error(`No se pudo expirar el anticipo: ${error.message}`);
  return { received: true, event: event.type, handled: true, negocioId: ctx.negocioId };
}

/** `charge.refunded` de Connect: cubre reembolsos hechos desde el panel de Stripe. Solo marca reembolsos totales. */
export async function manejarReembolsoCobro(event: Stripe.Event): Promise<Resultado> {
  const charge = event.data.object as Stripe.Charge;
  const paymentIntent = refId(charge.payment_intent);
  if (!event.account || !paymentIntent) return sinAccion(event, "Reembolso sin cuenta conectada o payment_intent.");
  if (!charge.refunded) return sinAccion(event, "Reembolso parcial: la cita conserva su estado de pago.");

  const { data: negocio, error: negocioErr } = await adminClient.from("negocios").select("id").eq("stripe_account_id", event.account).maybeSingle();
  if (negocioErr) throw new Error(`No se pudo leer el negocio del reembolso: ${negocioErr.message}`);
  if (!negocio) return sinAccion(event, "Cuenta conectada sin negocio asociado.");
  const { data: cita, error } = await adminClient.from("citas")
    .update({ estado_pago: "reembolsado" })
    .eq("negocio_id", negocio.id as string).eq("stripe_payment_intent_id", paymentIntent)
    .select("id").maybeSingle();
  if (error) throw new Error(`No se pudo registrar el reembolso: ${error.message}`);
  return { received: true, event: event.type, handled: Boolean(cita), negocioId: negocio.id as string };
}
