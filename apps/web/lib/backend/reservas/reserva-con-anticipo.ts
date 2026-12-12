import * as Sentry from "@sentry/nextjs";
import { adminClient } from "@/lib/supabase/admin";
import { crearCheckoutAnticipo } from "@/lib/payments/anticipo-checkout";
import { getStripeClient } from "@/lib/payments/stripe-client";
import { encryptManageToken } from "../notificaciones/token-crypto";
import { calcularMontoAnticipo, MONTO_MINIMO_ANTICIPO } from "@/lib/utils/anticipo";

export interface NegocioAnticipo {
  id: string;
  slug?: string | null;
  nombre_comercial?: string | null;
  moneda_principal?: string | null;
  anticipo_habilitado?: boolean | null;
  minutos_pago_anticipo?: number | null;
  porcentaje_anticipo_default?: number | null;
  stripe_account_id?: string | null;
  stripe_charges_enabled?: boolean | null;
}

export function aplicaAnticipo(negocio: NegocioAnticipo, precio: number): boolean {
  return Boolean(
    negocio.anticipo_habilitado && negocio.stripe_charges_enabled && negocio.stripe_account_id && Number(precio) >= MONTO_MINIMO_ANTICIPO,
  );
}

/** Cancela los apartados sin pago ya vencidos del profesional ese día: el índice de choques los sigue contando hasta entonces. */
export async function liberarAnticiposVencidos(profesionalId: string, fecha: string): Promise<void> {
  const { error } = await adminClient
    .from("citas")
    .update({ estado: "cancelada", estado_pago: "expirado" })
    .eq("profesional_id", profesionalId)
    .eq("fecha", fecha)
    .eq("estado", "pendiente_pago")
    .eq("estado_pago", "pendiente")
    .lt("anticipo_expira_at", new Date().toISOString());
  if (error) throw error;
}

function anticipoError(message: string, status: number, code: string) {
  return Object.assign(new Error(message), { status, code });
}

/** Marca la cita como pendiente de pago y crea el Checkout. Si Stripe falla, cancela la cita para no bloquear el horario. */
export async function iniciarAnticipoCita(args: {
  citaId: string;
  negocio: NegocioAnticipo;
  servicio: { nombre: string; precio: number };
  pagarTotal: boolean;
  gestionToken?: string;
  clienteEmail?: string | null;
}): Promise<{ checkoutUrl: string; anticipoExpiraAt: string }> {
  const { citaId, negocio, servicio, pagarTotal, gestionToken } = args;
  const minutos = negocio.minutos_pago_anticipo ?? 30;
  const expiraAt = new Date(Date.now() + minutos * 60_000);
  const monto = calcularMontoAnticipo(Number(servicio.precio), Number(negocio.porcentaje_anticipo_default ?? 0), pagarTotal);

  try {
    if (monto <= 0) throw new Error("El monto del anticipo debe ser mayor a cero.");
    const { error: pendErr } = await adminClient
      .from("citas")
      .update({ estado_pago: "pendiente", anticipo_expira_at: expiraAt.toISOString(), pago_en_linea_total: pagarTotal })
      .eq("id", citaId)
      .eq("negocio_id", negocio.id);
    if (pendErr) throw pendErr;

    const session = await crearCheckoutAnticipo({
      citaId,
      negocioId: negocio.id,
      negocioSlug: negocio.slug ?? "",
      negocioNombre: negocio.nombre_comercial ?? "",
      stripeAccountId: negocio.stripe_account_id as string,
      servicioNombre: servicio.nombre,
      moneda: negocio.moneda_principal,
      monto,
      pagarTotal,
      expiraAt,
      gestionToken,
      gestionTokenCifrado: gestionToken ? encryptManageToken(gestionToken) : null,
      clienteEmail: args.clienteEmail,
    });
    const { error: sesErr } = await adminClient
      .from("citas")
      .update({ stripe_checkout_session_id: session.id })
      .eq("id", citaId)
      .eq("negocio_id", negocio.id);
    if (sesErr) throw sesErr;
    return { checkoutUrl: session.url, anticipoExpiraAt: expiraAt.toISOString() };
  } catch (error) {
    Sentry.captureException(error, { extra: { context: "iniciarAnticipoCita", citaId } });
    await adminClient
      .from("citas")
      .update({ estado: "cancelada", estado_pago: "no_requerido", anticipo_expira_at: null })
      .eq("id", citaId)
      .eq("negocio_id", negocio.id);
    throw anticipoError("No pudimos iniciar el pago del anticipo. Intenta reservar de nuevo en unos minutos.", 502, "ANTICIPO_CHECKOUT_FAILED");
  }
}

/** Reintento idempotente: devuelve el enlace de pago de una cita con anticipo aún abierto. */
export async function checkoutAnticipoAbierto(
  cita: { estado_pago?: string | null; stripe_checkout_session_id?: string | null },
  stripeAccountId?: string | null,
): Promise<string | undefined> {
  if (cita.estado_pago !== "pendiente" || !cita.stripe_checkout_session_id || !stripeAccountId) return undefined;
  const session = await getStripeClient().checkout.sessions.retrieve(cita.stripe_checkout_session_id, undefined, { stripeAccount: stripeAccountId });
  return session.status === "open" ? (session.url ?? undefined) : undefined;
}
