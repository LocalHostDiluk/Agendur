import { describe, it, expect, spyOn, beforeAll } from "bun:test";
import type Stripe from "stripe";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/payments/stripe-client";
import {
  consultarEstadoConnect,
  iniciarOnboardingConnect,
  sincronizarCuentaConnect,
} from "@/lib/payments/stripe-connect";
import { aplicarEventoVerificado, processStripeWebhookEvent } from "@/lib/payments/stripe-webhooks";

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY ||= "sk_test_dummy";
});

/** Simula la tabla negocios con una fila en memoria. */
function mockNegocios(fila: Record<string, unknown>) {
  const client = supabaseAdminModule.getAdminClient() as unknown as Record<string, unknown>;
  const originalFrom = client.from;
  const updates: Record<string, unknown>[] = [];
  client.from = () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...fila }, error: null }) }) }),
    update: (payload: Record<string, unknown>) => {
      const filtros: [string, unknown][] = [];
      const aplicar = async () => {
        if (filtros.every(([col, val]) => (fila[col] ?? null) === val)) Object.assign(fila, payload);
        updates.push(payload);
        return { error: null };
      };
      const chain = {
        eq: (col: string, val: unknown) => (filtros.push([col, val]), chain),
        is: (col: string, val: unknown) => (filtros.push([col, val]), chain),
        then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => aplicar().then(resolve, reject),
      };
      return chain;
    },
  });
  return { updates, restore: () => { client.from = originalFrom; } };
}

const cuenta = (overrides: Partial<Stripe.Account> = {}) =>
  ({ id: "acct_1", metadata: { negocio_id: "neg-1" }, charges_enabled: true, payouts_enabled: false, details_submitted: true, ...overrides }) as Stripe.Account;

describe("Stripe Connect — cuentas de cobro de anticipos", () => {
  it("sincronizarCuentaConnect copia el estado solo a la fila con esa cuenta", async () => {
    const fila = { id: "neg-1", stripe_account_id: "acct_1" };
    const { restore } = mockNegocios(fila);
    try {
      const estado = await sincronizarCuentaConnect(cuenta());
      expect(estado).toEqual({ conectado: true, cobrosHabilitados: true, pagosHabilitados: false, datosCompletos: true });
      expect(fila).toMatchObject({ stripe_charges_enabled: true, stripe_payouts_enabled: false, stripe_details_submitted: true });
    } finally {
      restore();
    }
  });

  it("consultarEstadoConnect rechaza una cuenta cuya metadata es de otro negocio", async () => {
    const { restore } = mockNegocios({ id: "neg-1", stripe_account_id: "acct_ajena" });
    const retrieve = spyOn(getStripeClient().accounts, "retrieve").mockResolvedValue(
      cuenta({ id: "acct_ajena", metadata: { negocio_id: "neg-2" } }) as never,
    );
    try {
      await expect(consultarEstadoConnect("neg-1")).rejects.toThrow("no pertenece al negocio");
    } finally {
      retrieve.mockRestore();
      restore();
    }
  });

  it("consultarEstadoConnect sin cuenta no llama a Stripe", async () => {
    const { restore } = mockNegocios({ id: "neg-1", stripe_account_id: null });
    const retrieve = spyOn(getStripeClient().accounts, "retrieve");
    try {
      expect((await consultarEstadoConnect("neg-1")).conectado).toBe(false);
      expect(retrieve).not.toHaveBeenCalled();
    } finally {
      retrieve.mockRestore();
      restore();
    }
  });

  it("iniciarOnboardingConnect crea la cuenta con clave de idempotencia, la guarda y pide el enlace", async () => {
    const fila: Record<string, unknown> = { id: "neg-1", stripe_account_id: null };
    const { restore } = mockNegocios(fila);
    const stripe = getStripeClient();
    const create = spyOn(stripe.accounts, "create").mockResolvedValue(cuenta({ id: "acct_nueva" }) as never);
    const link = spyOn(stripe.accountLinks, "create").mockResolvedValue({ url: "https://connect.stripe.com/x" } as never);
    try {
      const url = await iniciarOnboardingConnect({ negocioId: "neg-1", email: "a@b.mx", returnUrl: "https://app/r", refreshUrl: "https://app/f" });
      expect(url).toBe("https://connect.stripe.com/x");
      expect(create.mock.calls[0]?.[0]).toMatchObject({
        country: "MX",
        controller: {
          fees: { payer: "account" },
          losses: { payments: "stripe" },
          requirement_collection: "stripe",
          stripe_dashboard: { type: "full" },
        },
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        metadata: { negocio_id: "neg-1" },
      });
      expect(create.mock.calls[0]?.[0]).not.toHaveProperty("type");
      expect(create.mock.calls[0]?.[1]).toEqual({ idempotencyKey: "connect-account-neg-1" });
      expect(fila.stripe_account_id).toBe("acct_nueva");
      expect(link.mock.calls[0]?.[0]).toMatchObject({ account: "acct_nueva", type: "account_onboarding" });
    } finally {
      create.mockRestore();
      link.mockRestore();
      restore();
    }
  });

  it("account.updated en el webhook sincroniza la cuenta", async () => {
    const fila = { id: "neg-1", stripe_account_id: "acct_1" };
    const { restore } = mockNegocios(fila);
    try {
      const event = { id: "evt_acc", type: "account.updated", data: { object: cuenta({ payouts_enabled: true }) } } as unknown as Stripe.Event;
      const res = await aplicarEventoVerificado(event, {} as Stripe);
      expect(res).toEqual({ received: true, event: "account.updated", handled: true });
      expect(fila).toMatchObject({ stripe_payouts_enabled: true });
    } finally {
      restore();
    }
  });

  it("acepta la firma del destino de Connect cuando no coincide con la de la plataforma", async () => {
    const prev = { main: process.env.STRIPE_WEBHOOK_SECRET, connect: process.env.STRIPE_CONNECT_WEBHOOK_SECRET };
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_plataforma";
    process.env.STRIPE_CONNECT_WEBHOOK_SECRET = "whsec_connect";
    const client = supabaseAdminModule.getAdminClient() as unknown as Record<string, unknown>;
    const originalFrom = client.from;
    client.from = () => ({ insert: async () => ({ error: null }) });
    try {
      const stripe = getStripeClient();
      const payload = JSON.stringify({ id: "evt_otro", type: "customer.created", data: { object: {} } });
      const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: "whsec_connect" });
      const res = await processStripeWebhookEvent(payload, header);
      expect(res.event).toBe("customer.created");
      const malo = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: "whsec_otro" });
      await expect(processStripeWebhookEvent(payload, malo)).rejects.toThrow("Firma de webhook de Stripe inválida");
    } finally {
      client.from = originalFrom;
      for (const [k, v] of [["STRIPE_WEBHOOK_SECRET", prev.main], ["STRIPE_CONNECT_WEBHOOK_SECRET", prev.connect]] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
