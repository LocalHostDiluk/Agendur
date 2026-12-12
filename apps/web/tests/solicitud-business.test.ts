import { describe, it, expect, spyOn, beforeAll } from "bun:test";
import type { NextRequest } from "next/server";
import type Stripe from "stripe";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import * as emailService from "@/lib/backend/notificaciones/email-service";
import { getStripeClient } from "@/lib/payments/stripe-client";
import { crearSolicitudBusiness, parseSolicitudBusiness } from "@/lib/payments/solicitud-business";
import { aplicarEventoVerificado } from "@/lib/payments/stripe-webhooks";
import { POST } from "@/app/api/negocio/suscripcion/business/route";

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY ||= "sk_test_dummy";
});

const peticion = (body: unknown) =>
  new Request("http://localhost/api/negocio/suscripcion/business", { method: "POST", body: JSON.stringify(body) }) as unknown as NextRequest;
const valida = { sucursales: 5, profesionales: 20, comentario: "Somos una cadena" };
const params = { negocioId: "neg-1", userEmail: "dueno@test.com" };

/** Simula negocios, suscripciones y solicitudes_business; registra escrituras. */
function mockDb(customerExistente: string | null = null, subs: Record<string, unknown> | null = null) {
  const client = supabaseAdminModule.getAdminClient() as unknown as Record<string, unknown>;
  const originalFrom = client.from;
  const log = { solicitudes: [] as Record<string, unknown>[], subUpdates: [] as Record<string, unknown>[], upserts: [] as Record<string, unknown>[] };
  client.from = (table: string) => {
    if (table === "negocios") return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { nombre_comercial: "Spa Luna" }, error: null }) }) }) };
    if (table === "solicitudes_business") {
      return { insert: (row: Record<string, unknown>) => (log.solicitudes.push(row), { select: () => ({ single: async () => ({ data: { id: "sol-1" }, error: null }) }) }) };
    }
    return {
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: subs ?? (customerExistente ? { customer_external_id: customerExistente } : null), error: null }) }) }),
      update: (payload: Record<string, unknown>) => (log.subUpdates.push(payload), { eq: async () => ({ error: null }) }),
      upsert: (payload: Record<string, unknown>) => (log.upserts.push(payload), { select: () => ({ single: async () => ({ data: { id: "row-1" }, error: null }) }) }),
    };
  };
  return { log, restore: () => { client.from = originalFrom; } };
}

describe("T9 - solicitud Business", () => {
  it("parseSolicitudBusiness valida enteros 1-999 y comentario <= 1000", () => {
    expect(parseSolicitudBusiness(valida)).toEqual(valida);
    expect(parseSolicitudBusiness({ sucursales: 1, profesionales: 999 })).toEqual({ sucursales: 1, profesionales: 999, comentario: "" });
    for (const malo of [null, [], { ...valida, sucursales: 0 }, { ...valida, profesionales: 1000 }, { ...valida, sucursales: 1.5 }, { ...valida, sucursales: "3" }, { ...valida, comentario: "x".repeat(1001) }]) {
      expect(parseSolicitudBusiness(malo)).toBeNull();
    }
  });

  it("solicitud inválida responde 400 y no guarda nada", async () => {
    const { log, restore } = mockDb();
    try {
      const res = await crearSolicitudBusiness(peticion({ sucursales: 0, profesionales: 2 }), params);
      expect(res.status).toBe(400);
      expect(log.solicitudes).toHaveLength(0);
    } finally {
      restore();
    }
  });

  it("sin sesión/permiso la ruta rechaza y no crea nada", async () => {
    const { log, restore } = mockDb();
    try {
      const res = await POST(peticion(valida));
      expect([401, 403]).toContain(res.status);
      expect(log.solicitudes).toHaveLength(0);
    } finally {
      restore();
    }
  });

  it("guarda la solicitud, crea el customer con idempotencyKey y avisa por correo", async () => {
    const { log, restore } = mockDb();
    const create = spyOn(getStripeClient().customers, "create").mockResolvedValue({ id: "cus_new" } as never);
    const correo = spyOn(emailService, "enviarNotificacionEmail").mockResolvedValue({ enviado: true, idMensaje: "m1", proveedor: "resend" });
    try {
      const res = await crearSolicitudBusiness(peticion(valida), params);
      expect(res.status).toBe(200);
      expect(log.solicitudes[0]).toMatchObject({ negocio_id: "neg-1", sucursales_estimadas: 5, profesionales_estimados: 20, comentario: "Somos una cadena" });
      expect(create).toHaveBeenCalledWith(
        { email: "dueno@test.com", name: "Spa Luna", metadata: { negocio_id: "neg-1" } },
        { idempotencyKey: "customer-neg-1" },
      );
      expect(log.subUpdates).toEqual([{ customer_external_id: "cus_new" }]);
      const mail = correo.mock.calls[0][0];
      expect(mail.to).toBe("datesync@datesync.me");
      expect(mail.text).toContain("cus_new");
      expect(mail.text).toContain("sol-1");
      expect(mail.text).toContain("dueno@test.com");
      expect(mail.text).toContain("plan_nombre=business");
    } finally {
      create.mockRestore(); correo.mockRestore(); restore();
    }
  });

  it("si el negocio ya tiene customer no crea otro en Stripe", async () => {
    const { log, restore } = mockDb("cus_existente");
    const create = spyOn(getStripeClient().customers, "create").mockResolvedValue({ id: "cus_x" } as never);
    const correo = spyOn(emailService, "enviarNotificacionEmail").mockResolvedValue({ enviado: true, idMensaje: "m1", proveedor: "resend" });
    try {
      await crearSolicitudBusiness(peticion(valida), params);
      expect(create).not.toHaveBeenCalled();
      expect(log.subUpdates).toHaveLength(0);
      expect(correo.mock.calls[0][0].text).toContain("cus_existente");
    } finally {
      create.mockRestore(); correo.mockRestore(); restore();
    }
  });

  it("un fallo del correo no pierde la solicitud", async () => {
    const { log, restore } = mockDb("cus_existente");
    const correo = spyOn(emailService, "enviarNotificacionEmail").mockResolvedValue({ enviado: false, idMensaje: "", proveedor: "resend", error: "Resend caído" });
    try {
      const res = await crearSolicitudBusiness(peticion(valida), params);
      expect(res.status).toBe(200);
      expect(log.solicitudes).toHaveLength(1);
    } finally {
      correo.mockRestore(); restore();
    }
  });
});

describe("T9 - webhook customer.subscription.created (cotización Business)", () => {
  const evento = (type: string, object: unknown) => ({ id: `evt_${type}`, type, data: { object } }) as unknown as Stripe.Event;
  const sub = (extra: Record<string, unknown> = {}) => ({
    id: "sub_biz", status: "active", customer: "cus_1", metadata: {}, trial_end: null, cancel_at_period_end: false,
    items: { data: [{ price: { id: "price_cotizada", recurring: { interval: "month" } }, current_period_start: 1800000000, current_period_end: 1802592000 }] },
    ...extra,
  });

  it("metadata plan_nombre=business y negocio_id activa business con sus límites", async () => {
    const { log, restore } = mockDb();
    try {
      const res = await aplicarEventoVerificado(evento("customer.subscription.created", sub({ metadata: { negocio_id: "neg-1", plan_nombre: "business" } })), {} as Stripe);
      expect(res).toMatchObject({ handled: true, negocioId: "neg-1", estado: "active" });
      expect(log.upserts[0]).toMatchObject({
        negocio_id: "neg-1", estado: "active", pasarela: "stripe", subscription_external_id: "sub_biz", customer_external_id: "cus_1",
        plan_nombre: "business", intervalo: "mensual", limite_sucursales: 999, limite_profesionales: 999,
      });
    } finally {
      restore();
    }
  });

  it("localiza el negocio por customer_external_id guardado y por metadata del customer", async () => {
    const porCustomer = mockDb(null, { negocio_id: "neg-9" });
    try {
      const res = await aplicarEventoVerificado(evento("customer.subscription.created", sub({ metadata: { plan_nombre: "business" } })), {} as Stripe);
      expect(res).toMatchObject({ handled: true, negocioId: "neg-9" });
    } finally {
      porCustomer.restore();
    }
    const porMetadata = mockDb();
    const stripe = { customers: { retrieve: async () => ({ id: "cus_1", metadata: { negocio_id: "neg-7", plan_nombre: "business" } }) } } as unknown as Stripe;
    try {
      const res = await aplicarEventoVerificado(evento("customer.subscription.created", sub()), stripe);
      expect(res).toMatchObject({ handled: true, negocioId: "neg-7" });
      expect(porMetadata.log.upserts[0]).toMatchObject({ plan_nombre: "business" });
    } finally {
      porMetadata.restore();
    }
  });

  it("customer.subscription.updated sin fila ligada también la vincula", async () => {
    const client = supabaseAdminModule.getAdminClient() as unknown as Record<string, unknown>;
    const { log, restore } = mockDb();
    const base = client.from as (t: string) => Record<string, unknown>;
    client.from = (t: string) => ({
      ...base(t),
      update: () => ({ eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    });
    try {
      const res = await aplicarEventoVerificado(evento("customer.subscription.updated", sub({ metadata: { negocio_id: "neg-1", plan_nombre: "business" } })), {} as Stripe);
      expect(res.handled).toBe(true);
      expect(log.upserts[0]).toMatchObject({ plan_nombre: "business", subscription_external_id: "sub_biz" });
    } finally {
      restore();
    }
  });

  it("sin negocio localizable devuelve handled:false sin error ni escrituras", async () => {
    const { log, restore } = mockDb();
    const stripe = { customers: { retrieve: async () => ({ id: "cus_1", metadata: {} }) } } as unknown as Stripe;
    try {
      const res = await aplicarEventoVerificado(evento("customer.subscription.created", sub()), stripe);
      expect(res).toMatchObject({ handled: false });
      expect(log.upserts).toHaveLength(0);
    } finally {
      restore();
    }
  });
});
