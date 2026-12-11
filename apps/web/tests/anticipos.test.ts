import { describe, it, expect, beforeAll, mock, spyOn } from "bun:test";
import type Stripe from "stripe";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import { getStripeClient, construirEventoStripe } from "@/lib/payments/stripe-client";
import { aplicarEventoVerificado } from "@/lib/payments/stripe-webhooks";
import { calcularExpiracionStripe, crearCheckoutAnticipo } from "@/lib/payments/anticipo-checkout";
import { aplicaAnticipo, iniciarAnticipoCita } from "@/lib/backend/reservas/reserva-con-anticipo";
import { anticipoVencido, calcularMontoAnticipo, describirEstadoPago } from "@/lib/utils/anticipo";

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY ||= "sk_test_dummy";
});

type Fila = Record<string, unknown>;

/** Tablas en memoria: citas, negocios y sucursales; registra los updates sobre citas. */
function mockTablas(cita: Fila, negocio: Fila = { stripe_account_id: "acct_1", zona_horaria: "America/Mexico_City" }) {
  const client = supabaseAdminModule.getAdminClient() as unknown as Record<string, unknown>;
  const originalFrom = client.from;
  const updates: Fila[] = [];
  client.from = (tabla: string) => {
    if (tabla === "citas") {
      return {
        select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...cita }, error: null }) }) }) }),
        update: (payload: Fila) => {
          const filtros: Array<[string, string, unknown]> = [];
          const aplicar = () => {
            const coincide = filtros.every(([op, c, v]) => (op === "eq" ? cita[c] === v : (v as unknown[]).includes(cita[c])));
            if (coincide) { updates.push(payload); Object.assign(cita, payload); }
            return coincide;
          };
          const chain = {
            eq: (c: string, v: unknown) => (filtros.push(["eq", c, v]), chain),
            in: (c: string, v: unknown) => (filtros.push(["in", c, v]), chain),
            select: () => chain,
            maybeSingle: async () => ({ data: aplicar() ? { id: cita.id } : null, error: null }),
            then: (resolve: (v: unknown) => void) => { aplicar(); resolve({ error: null }); },
          };
          return chain;
        },
      };
    }
    const data = tabla === "negocios" ? negocio : { zona_horaria: "America/Mexico_City" };
    return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data, error: null }) }) }) };
  };
  return { updates, restore: () => { client.from = originalFrom; } };
}

const evento = (type: string, session: Partial<Stripe.Checkout.Session>, account: string | undefined = "acct_1") =>
  ({
    id: `evt_${type}`, type, account,
    data: { object: { id: "cs_1", mode: "payment", payment_status: "paid", amount_total: 15000, payment_intent: "pi_1",
      metadata: { cita_id: "cita-1", negocio_id: "neg-1", tipo: "anticipo" }, ...session } },
  }) as unknown as Stripe.Event;

const citaPendiente = (): Fila => ({
  id: "cita-1", negocio_id: "neg-1", cliente_id: null, sucursal_id: "suc-1", fecha: "2098-01-01", hora_inicio: "10:00:00",
  estado: "pendiente_pago", estado_pago: "pendiente", cliente: null,
});

const stripeFalso = () => {
  const refund = mock(async () => ({ id: "re_1" }));
  return { stripe: { refunds: { create: refund } } as unknown as Stripe, refund };
};

describe("Anticipos — cálculo y utilidades", () => {
  it("calcula anticipo por porcentaje, total y casos límite", () => {
    expect(calcularMontoAnticipo(500, 30, false)).toBe(150);
    expect(calcularMontoAnticipo(333.33, 30, false)).toBe(100);
    expect(calcularMontoAnticipo(500, 30, true)).toBe(500);
    expect(calcularMontoAnticipo(500, 150, false)).toBe(500);
    expect(calcularMontoAnticipo(0, 30, true)).toBe(0);
  });

  it("aplica anticipo solo con cobros habilitados, cuenta y precio mayor a cero", () => {
    const base = { id: "n", anticipo_habilitado: true, stripe_charges_enabled: true, stripe_account_id: "acct_1" };
    expect(aplicaAnticipo(base, 100)).toBe(true);
    expect(aplicaAnticipo(base, 0)).toBe(false);
    expect(aplicaAnticipo({ ...base, stripe_charges_enabled: false }, 100)).toBe(false);
    expect(aplicaAnticipo({ ...base, stripe_account_id: null }, 100)).toBe(false);
    expect(aplicaAnticipo({ ...base, anticipo_habilitado: false }, 100)).toBe(false);
  });

  it("detecta apartados vencidos y describe el estado de pago", () => {
    const ahora = Date.parse("2098-01-01T12:00:00Z");
    expect(anticipoVencido({ estado_pago: "pendiente", anticipo_expira_at: "2098-01-01T11:59:00Z" }, ahora)).toBe(true);
    expect(anticipoVencido({ estado_pago: "pendiente", anticipo_expira_at: "2098-01-01T12:30:00Z" }, ahora)).toBe(false);
    expect(anticipoVencido({ estado_pago: "pagado", anticipo_expira_at: "2098-01-01T11:00:00Z" }, ahora)).toBe(false);
    expect(describirEstadoPago({ estado_pago: "pendiente", anticipo_expira_at: "2098-01-01T18:30:00Z" }, "America/Mexico_City")).toBe("Pago pendiente — tienes hasta las 12:30");
    expect(describirEstadoPago({ estado_pago: "pagado" })).toBe("Pagado");
    expect(describirEstadoPago({ estado_pago: "no_requerido" })).toBeNull();
  });

  it("expires_at de Stripe respeta el mínimo de 30 min y el máximo de 24 h", () => {
    const ahora = 1_000_000_000_000;
    expect(calcularExpiracionStripe(new Date(ahora + 30 * 60_000), ahora)).toBeGreaterThanOrEqual((ahora + 31 * 60_000) / 1000 - 1);
    expect(calcularExpiracionStripe(new Date(ahora + 120 * 60_000), ahora)).toBe(Math.floor((ahora + 120 * 60_000) / 1000));
    expect(calcularExpiracionStripe(new Date(ahora + 72 * 3_600_000), ahora)).toBeLessThanOrEqual((ahora + 24 * 3_600_000) / 1000);
  });
});

describe("Anticipos — Checkout Session", () => {
  it("crea cargo directo en la cuenta conectada, sin application_fee, con metadata y expiración", async () => {
    const create = mock(async () => ({ id: "cs_1", url: "https://checkout.stripe.com/c/pay/cs_1" }));
    const stripe = { checkout: { sessions: { create } } } as unknown as Stripe;
    const expiraAt = new Date(Date.now() + 60 * 60_000);

    const res = await crearCheckoutAnticipo({
      citaId: "cita-1", negocioId: "neg-1", negocioSlug: "salon", negocioNombre: "Salón", stripeAccountId: "acct_1",
      servicioNombre: "Corte", moneda: "MXN", monto: 150, pagarTotal: false, expiraAt, gestionToken: "tok_abc", clienteEmail: "a@b.co",
    }, stripe);

    expect(res).toEqual({ id: "cs_1", url: "https://checkout.stripe.com/c/pay/cs_1" });
    const [params, options] = create.mock.calls[0] as unknown as [Stripe.Checkout.SessionCreateParams, Stripe.RequestOptions];
    expect(options).toEqual({ stripeAccount: "acct_1", idempotencyKey: "anticipo-cita-1" });
    expect(params.mode).toBe("payment");
    expect(params.line_items?.[0].price_data).toMatchObject({ currency: "mxn", unit_amount: 15000 });
    expect(params.metadata).toMatchObject({ cita_id: "cita-1", negocio_id: "neg-1", tipo: "anticipo" });
    expect(params.payment_intent_data?.metadata).toMatchObject({ tipo: "anticipo" });
    expect(params.payment_intent_data).not.toHaveProperty("application_fee_amount");
    expect(params.expires_at).toBe(Math.floor(expiraAt.getTime() / 1000));
    expect(params.success_url).toContain("/reserva/salon/cita/tok_abc?pago=ok");
    expect(params.cancel_url).toContain("?pago=cancelado");
  });
});

describe("Anticipos — webhook", () => {
  it("checkout.session.completed confirma la cita y guarda el pago", async () => {
    const cita = citaPendiente();
    const { updates, restore } = mockTablas(cita);
    try {
      const res = await aplicarEventoVerificado(evento("checkout.session.completed", {}), stripeFalso().stripe);
      expect(res.handled).toBe(true);
      expect(cita).toMatchObject({
        estado: "confirmada", estado_pago: "pagado", monto_anticipo_pagado: 150, metodo_pago_anticipo: "stripe",
        stripe_payment_intent_id: "pi_1",
      });
      expect(updates).toHaveLength(1);
    } finally { restore(); }
  });

  it("pago tardío sobre una cita cancelada/expirada se reembolsa por completo en la cuenta conectada", async () => {
    const cita = { ...citaPendiente(), estado: "cancelada", estado_pago: "expirado" };
    const { restore } = mockTablas(cita);
    const { stripe, refund } = stripeFalso();
    try {
      const res = await aplicarEventoVerificado(evento("checkout.session.completed", {}), stripe);
      expect(res.message).toContain("reembolsado");
      expect(refund).toHaveBeenCalledWith({ payment_intent: "pi_1" }, { stripeAccount: "acct_1", idempotencyKey: "reembolso-tardio-cs_1" });
      expect(cita).toMatchObject({ estado: "cancelada", estado_pago: "reembolsado" });
    } finally { restore(); }
  });

  it("un evento repetido de una cita ya pagada no reembolsa ni modifica", async () => {
    const cita = { ...citaPendiente(), estado: "confirmada", estado_pago: "pagado" };
    const { updates, restore } = mockTablas(cita);
    const { stripe, refund } = stripeFalso();
    try {
      const res = await aplicarEventoVerificado(evento("checkout.session.completed", {}), stripe);
      expect(res.handled).toBe(false);
      expect(refund).not.toHaveBeenCalled();
      expect(updates).toHaveLength(0);
    } finally { restore(); }
  });

  it("ignora eventos cuya cuenta conectada no es la del negocio de la cita", async () => {
    const cita = citaPendiente();
    const { updates, restore } = mockTablas(cita);
    const { stripe, refund } = stripeFalso();
    try {
      const res = await aplicarEventoVerificado(evento("checkout.session.completed", {}, "acct_ajena"), stripe);
      expect(res.handled).toBe(false);
      expect(refund).not.toHaveBeenCalled();
      expect(updates).toHaveLength(0);
      expect(cita.estado).toBe("pendiente_pago");
    } finally { restore(); }
  });

  it("checkout.session.expired cancela la cita pendiente y marca el pago como expirado", async () => {
    const cita = citaPendiente();
    const { restore } = mockTablas(cita);
    try {
      const res = await aplicarEventoVerificado(evento("checkout.session.expired", { payment_status: "unpaid" }), stripeFalso().stripe);
      expect(res.handled).toBe(true);
      expect(cita).toMatchObject({ estado: "cancelada", estado_pago: "expirado" });
    } finally { restore(); }
  });

  it("checkout.session.expired no toca una cita ya pagada", async () => {
    const cita = { ...citaPendiente(), estado: "confirmada", estado_pago: "pagado" };
    const { restore } = mockTablas(cita);
    try {
      await aplicarEventoVerificado(evento("checkout.session.expired", { payment_status: "unpaid" }), stripeFalso().stripe);
      expect(cita).toMatchObject({ estado: "confirmada", estado_pago: "pagado" });
    } finally { restore(); }
  });

  it("verifica la firma con STRIPE_CONNECT_WEBHOOK_SECRET cuando falla el secreto de la plataforma", async () => {
    const stripe = getStripeClient();
    const payload = JSON.stringify({ id: "evt_c", object: "event", type: "checkout.session.expired", account: "acct_1", data: { object: {} } });
    const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: "whsec_connect" });
    const previo = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
    try {
      process.env.STRIPE_CONNECT_WEBHOOK_SECRET = "whsec_connect";
      const ev = await construirEventoStripe(stripe, payload, header, "whsec_plataforma");
      expect(ev.id).toBe("evt_c");
      delete process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
      await expect(construirEventoStripe(stripe, payload, header, "whsec_plataforma")).rejects.toThrow();
    } finally {
      if (previo === undefined) delete process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
      else process.env.STRIPE_CONNECT_WEBHOOK_SECRET = previo;
    }
  });
});

describe("Anticipos — reserva", () => {
  const negocio = { id: "neg-1", slug: "salon", anticipo_habilitado: true, stripe_charges_enabled: true, stripe_account_id: "acct_1", porcentaje_anticipo_default: 30, minutos_pago_anticipo: 60 };

  it("si Stripe falla cancela la cita para no bloquear el horario y devuelve un error claro", async () => {
    const cita = { ...citaPendiente() };
    const { restore } = mockTablas(cita);
    const create = spyOn(getStripeClient().checkout.sessions, "create").mockRejectedValue(new Error("stripe caído"));
    try {
      await expect(iniciarAnticipoCita({ citaId: "cita-1", negocio, servicio: { nombre: "Corte", precio: 500 }, pagarTotal: false }))
        .rejects.toMatchObject({ code: "ANTICIPO_CHECKOUT_FAILED", status: 502 });
      expect(cita).toMatchObject({ estado: "cancelada", estado_pago: "no_requerido" });
    } finally { create.mockRestore(); restore(); }
  });

  it("marca la cita pendiente de pago y guarda la sesión de Checkout", async () => {
    const cita = { ...citaPendiente(), estado_pago: "no_requerido" };
    const { restore } = mockTablas(cita);
    const create = spyOn(getStripeClient().checkout.sessions, "create").mockResolvedValue({ id: "cs_9", url: "https://checkout.stripe.com/c/pay/cs_9" } as never);
    try {
      const res = await iniciarAnticipoCita({ citaId: "cita-1", negocio, servicio: { nombre: "Corte", precio: 500 }, pagarTotal: true });
      expect(res.checkoutUrl).toContain("cs_9");
      expect(cita).toMatchObject({ estado_pago: "pendiente", pago_en_linea_total: true, stripe_checkout_session_id: "cs_9" });
      const [params] = create.mock.calls[0] as unknown as [Stripe.Checkout.SessionCreateParams];
      expect(params.line_items?.[0].price_data?.unit_amount).toBe(50000);
    } finally { create.mockRestore(); restore(); }
  });
});
