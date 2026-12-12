import { describe, it, expect } from "bun:test";
import type Stripe from "stripe";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import { aplicarEventoVerificado } from "@/lib/payments/stripe-webhooks";
import { resolvePlanByPriceId } from "@/lib/payments/plans";

const PRICE_ENV = {
  STRIPE_PRICE_STARTER_MENSUAL: "price_starter_m",
  STRIPE_PRICE_PRO_ANUAL: "price_pro_a",
};

async function withEnv(run: () => Promise<void>) {
  const prev = Object.fromEntries(Object.keys(PRICE_ENV).map((k) => [k, process.env[k]]));
  Object.assign(process.env, PRICE_ENV);
  try {
    await run();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

function mockSuscripciones() {
  const client = supabaseAdminModule.getAdminClient() as unknown as Record<string, unknown>;
  const originalFrom = client.from;
  const originalRpc = client.rpc;
  client.rpc = async () => ({ data: {}, error: null });
  const writes: Record<string, unknown>[] = [];
  const done = { data: { id: "row-1" }, error: null };
  client.from = () => ({
    update: (payload: Record<string, unknown>) => {
      writes.push(payload);
      return { eq: () => ({ select: () => ({ maybeSingle: async () => done }) }) };
    },
    upsert: (payload: Record<string, unknown>) => {
      writes.push(payload);
      return { select: () => ({ single: async () => done }) };
    },
  });
  return { writes, restore: () => { client.from = originalFrom; client.rpc = originalRpc; } };
}

const evento = (type: string, object: unknown) => ({ id: `evt_${type}`, type, data: { object } }) as unknown as Stripe.Event;

describe("Sincronización de plan con Stripe", () => {
  it("resolvePlanByPriceId mapea price_id configurado a plan e intervalo", async () => {
    await withEnv(async () => {
      expect(resolvePlanByPriceId("price_pro_a")).toEqual({ plan_nombre: "pro", intervalo: "anual" });
      expect(resolvePlanByPriceId("price_starter_m")).toEqual({ plan_nombre: "starter", intervalo: "mensual" });
      expect(resolvePlanByPriceId("price_desconocido")).toBeNull();
      expect(resolvePlanByPriceId(undefined)).toBeNull();
    });
  });

  it("customer.subscription.updated toma el plan del precio aunque la metadata siga con el plan anterior", async () => {
    await withEnv(async () => {
      const { writes, restore } = mockSuscripciones();
      try {
        await aplicarEventoVerificado(
          evento("customer.subscription.updated", {
            id: "sub_1",
            status: "active",
            metadata: { plan_nombre: "starter", intervalo: "mensual" },
            items: { data: [{ price: { id: "price_pro_a" } }] },
          }),
          {} as Stripe,
        );
        expect(writes[0]).toMatchObject({ plan_nombre: "pro", intervalo: "anual", limite_sucursales: 3, limite_profesionales: 10 });
      } finally {
        restore();
      }
    });
  });

  it("checkout.session.completed limpia trial_ends_at cuando la suscripción no tiene prueba", async () => {
    const { writes, restore } = mockSuscripciones();
    try {
      const stripe = {
        subscriptions: { retrieve: async () => ({ id: "sub_2", status: "active", trial_end: null, items: { data: [] } }) },
      } as unknown as Stripe;
      await aplicarEventoVerificado(
        evento("checkout.session.completed", {
          payment_status: "paid",
          subscription: "sub_2",
          customer: "cus_2",
          metadata: { negocio_id: "neg-2", plan_nombre: "starter", intervalo: "mensual" },
        }),
        stripe,
      );
      expect(writes[0]).toHaveProperty("trial_ends_at", null);
    } finally {
      restore();
    }
  });
});
