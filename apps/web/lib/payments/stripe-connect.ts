import type Stripe from "stripe";
import { adminClient } from "@/lib/supabase/admin";
import { getStripeClient } from "./stripe-client";
import type { EstadoConnect } from "./types";

export type { EstadoConnect };

const SIN_CUENTA: EstadoConnect = {
  conectado: false,
  cobrosHabilitados: false,
  pagosHabilitados: false,
  datosCompletos: false,
};

async function leerCuentaLocal(negocioId: string): Promise<string | null> {
  const { data, error } = await adminClient
    .from("negocios")
    .select("stripe_account_id")
    .eq("id", negocioId)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer la cuenta de Stripe del negocio: ${error.message}`);
  return (data?.stripe_account_id as string | null | undefined) ?? null;
}

/** Recupera la cuenta de Stripe y confirma que pertenece al negocio (evita vincular cuentas ajenas). */
async function recuperarCuentaPropia(stripe: Stripe, accountId: string, negocioId: string): Promise<Stripe.Account> {
  const account = await stripe.accounts.retrieve(accountId);
  if (account.metadata?.negocio_id !== negocioId) {
    throw new Error(`La cuenta ${accountId} no pertenece al negocio ${negocioId}.`);
  }
  return account;
}

/** Copia a `negocios` el estado de una cuenta conectada. Lo usan la consulta y el webhook account.updated. */
export async function sincronizarCuentaConnect(account: Stripe.Account): Promise<EstadoConnect> {
  const negocioId = account.metadata?.negocio_id;
  const estado: EstadoConnect = {
    conectado: true,
    cobrosHabilitados: Boolean(account.charges_enabled),
    pagosHabilitados: Boolean(account.payouts_enabled),
    datosCompletos: Boolean(account.details_submitted),
  };
  if (!negocioId) return estado;

  const { error } = await adminClient
    .from("negocios")
    .update({
      stripe_charges_enabled: estado.cobrosHabilitados,
      stripe_payouts_enabled: estado.pagosHabilitados,
      stripe_details_submitted: estado.datosCompletos,
    })
    .eq("id", negocioId)
    .eq("stripe_account_id", account.id);
  if (error) throw new Error(`No se pudo guardar el estado de Stripe Connect: ${error.message}`);
  return estado;
}

export async function consultarEstadoConnect(negocioId: string): Promise<EstadoConnect> {
  const accountId = await leerCuentaLocal(negocioId);
  if (!accountId) return SIN_CUENTA;
  const stripe = getStripeClient();
  return sincronizarCuentaConnect(await recuperarCuentaPropia(stripe, accountId, negocioId));
}

async function crearCuentaConnect(stripe: Stripe, negocioId: string, email: string): Promise<string> {
  const account = await stripe.accounts.create(
    {
      type: "express",
      country: "MX",
      email: email || undefined,
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      metadata: { negocio_id: negocioId },
    },
    { idempotencyKey: `connect-account-${negocioId}` },
  );

  // Solo se guarda si el negocio aún no tiene cuenta (dos clics simultáneos comparten la misma por idempotencia).
  const { error } = await adminClient
    .from("negocios")
    .update({ stripe_account_id: account.id })
    .eq("id", negocioId)
    .is("stripe_account_id", null);
  if (error) throw new Error(`No se pudo guardar la cuenta de Stripe Connect: ${error.message}`);

  const guardada = await leerCuentaLocal(negocioId);
  if (!guardada) throw new Error("No se pudo vincular la cuenta de Stripe Connect al negocio.");
  return guardada;
}

/** Devuelve la URL de onboarding alojado por Stripe; crea la cuenta conectada la primera vez. */
export async function iniciarOnboardingConnect(params: {
  negocioId: string;
  email: string;
  returnUrl: string;
  refreshUrl: string;
}): Promise<string> {
  const stripe = getStripeClient();
  const existente = await leerCuentaLocal(params.negocioId);
  const accountId = existente
    ? (await recuperarCuentaPropia(stripe, existente, params.negocioId)).id
    : await crearCuentaConnect(stripe, params.negocioId, params.email);

  const link = await stripe.accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    return_url: params.returnUrl,
    refresh_url: params.refreshUrl,
  });
  return link.url;
}

/** Enlace de un solo uso al panel Express del negocio (saldos, depósitos, datos bancarios). */
export async function crearEnlacePanelConnect(negocioId: string): Promise<string> {
  const accountId = await leerCuentaLocal(negocioId);
  if (!accountId) throw new Error("El negocio no tiene una cuenta de Stripe conectada.");
  const stripe = getStripeClient();
  await recuperarCuentaPropia(stripe, accountId, negocioId);
  const login = await stripe.accounts.createLoginLink(accountId);
  return login.url;
}
