import React from "react";
import { describe, it, expect, spyOn } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { StripeGatewayAdapter, isSubscriptionActive, DIAS_GRACIA_PAGO } from "@/lib/payments";
import { calcularTrialEnd } from "@/lib/payments/trial";
import * as stripeClient from "@/lib/payments/stripe-client";
import { SuscripcionPagoAviso } from "@/components/negocio/shell/SuscripcionPagoBanner";
import { getDashboardBannerDetails } from "@/lib/utils/dashboard-details";
import type { Suscripcion } from "@/lib/types";

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
const enMs = (ms: number) => new Date(Date.now() + ms).toISOString();

describe("T7 - trial_end en Checkout", () => {
  it("calcularTrialEnd: con >= 48 h devuelve segundos Unix; con menos o fuera de prueba, undefined", () => {
    const fin = enMs(5 * DIA);
    expect(calcularTrialEnd({ estado: "trialing", trial_ends_at: fin })).toBe(Math.floor(new Date(fin).getTime() / 1000));
    expect(calcularTrialEnd({ estado: "trialing", trial_ends_at: enMs(47 * HORA) })).toBeUndefined();
    expect(calcularTrialEnd({ estado: "trialing", trial_ends_at: enMs(-HORA) })).toBeUndefined();
    expect(calcularTrialEnd({ estado: "active", trial_ends_at: fin })).toBeUndefined();
    expect(calcularTrialEnd({ estado: "trialing", trial_ends_at: null })).toBeUndefined();
    expect(calcularTrialEnd(null)).toBeUndefined();
    const ahora = Date.now();
    expect(calcularTrialEnd({ estado: "trialing", trial_ends_at: new Date(ahora + 71 * 24 * HORA).toISOString() }, ahora))
      .toBe(Math.floor((ahora + 14 * 24 * HORA) / 1000));
  });

  it("el adaptador manda subscription_data.trial_end solo cuando recibe trialEnd", async () => {
    const calls: Array<{ subscription_data: { trial_end?: number } }> = [];
    const create = async (args: unknown) => { calls.push(args as (typeof calls)[number]); return { id: "cs_1", url: "https://stripe.test/c" }; };
    const s1 = spyOn(stripeClient, "getStripeClient").mockReturnValue({ checkout: { sessions: { create } } } as never);
    const s2 = spyOn(stripeClient, "resolveOrCreateStripeCustomer").mockResolvedValue("cus_1");
    const s3 = spyOn(stripeClient, "buildSubscriptionCheckoutLineItem").mockReturnValue({ price: "price_1", quantity: 1 });
    try {
      const base = { negocioId: "n1", userEmail: "a@b.c", planNombre: "pro" as const, intervalo: "mensual" as const, successUrl: "http://x/ok", cancelUrl: "http://x/no" };
      await new StripeGatewayAdapter().createCheckoutSession({ ...base, trialEnd: 1893456000 });
      await new StripeGatewayAdapter().createCheckoutSession(base);
      expect(calls[0].subscription_data.trial_end).toBe(1893456000);
      expect(calls[1].subscription_data.trial_end).toBeUndefined();
    } finally {
      s1.mockRestore(); s2.mockRestore(); s3.mockRestore();
    }
  });
});

describe("T8 - gracia por pago fallido", () => {
  // Tras un cobro fallido Stripe ya avanzó el periodo: la gracia cuenta desde current_period_start.
  const sub = (estado: Suscripcion["estado"], inicio: string) =>
    ({ estado, current_period_start: inicio, current_period_end: enMs(25 * DIA), trial_ends_at: null }) as Suscripcion;

  it("past_due conserva acceso hasta current_period_start + 7 días (no current_period_end)", () => {
    expect(DIAS_GRACIA_PAGO).toBe(7);
    expect(isSubscriptionActive(sub("past_due", enMs(-3 * DIA)))).toBe(true);
    expect(isSubscriptionActive(sub("past_due", enMs(-6.9 * DIA)))).toBe(true);
    expect(isSubscriptionActive(sub("past_due", enMs(-7.1 * DIA)))).toBe(false);
  });

  it("el panel no marca vencida una suscripción past_due dentro de la gracia", () => {
    const base = { auth: undefined, sucursalesList: [] };
    expect(getDashboardBannerDetails({ ...base, suscripcion: sub("past_due", enMs(-2 * DIA)) }).estaVencida).toBe(false);
    expect(getDashboardBannerDetails({ ...base, suscripcion: sub("past_due", enMs(-8 * DIA)) }).estaVencida).toBe(true);
  });

  it("el aviso muestra el mensaje con la fecha límite y el botón del portal", () => {
    const html = renderToStaticMarkup(<SuscripcionPagoAviso fechaLimite={new Date("2027-01-15T12:00:00Z")} onOpenPortal={() => {}} />);
    expect(html).toContain("No pudimos cobrar tu suscripción.");
    expect(html).toContain("15 de enero de 2027");
    expect(html).toContain("para no perder el acceso");
    expect(html).toContain("Actualizar método de pago");
  });
});
