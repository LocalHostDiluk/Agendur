import { describe, it, expect, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import {
  getPlanConfig,
  isValidPlan,
  getPaymentAdapter,
  getSubscriptionUsage,
  ManualGatewayAdapter,
  StripeGatewayAdapter,
  isSubscriptionActive,
  SubscriptionExpiredError,
  EnterpriseQuoteRequiredError,
} from "@/lib/payments";
import {
  buildSubscriptionCheckoutLineItem,
  getStripeClient,
} from "@/lib/payments/stripe-client";
import * as Sentry from "@sentry/nextjs";
import * as negocioAccessModule from "@/lib/auth/negocio-access";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import * as guardsModule from "@/lib/payments/guards";
import { apiError, isValidResourceId, isValidUuid } from "@/lib/utils/api-error";
import nextConfig from "@/next.config";
import {
  GET as getSuscripcionHandler,
  POST as postSuscripcionHandler,
} from "@/app/api/negocio/suscripcion/route";
import { POST as portalHandler } from "@/app/api/negocio/suscripcion/portal/route";
import { POST as postClienteReservaHandler } from "@/app/api/cliente/reservas/route";
import {
  GET as getCitasHandler,
  PATCH as patchCitasHandler,
  POST as postCitasHandler,
} from "@/app/api/negocio/citas/route";
import {
  DELETE as deleteSucursalHandler,
  PATCH as patchSucursalHandler,
  POST as postSucursalHandler,
} from "@/app/api/negocio/sucursales/route";
import { POST as webhookHandler } from "@/app/api/webhooks/stripe/route";
import type { PlanNombre, Suscripcion } from "@/lib/types";

describe("Motor de Pagos y Suscripciones - Adaptadores y Dominio", () => {
  describe("Configuración de Planes y Límites", () => {
    it("debería validar correctamente los nombres de planes válidos", () => {
      expect(isValidPlan("starter")).toBe(true);
      expect(isValidPlan("pro")).toBe(true);
      expect(isValidPlan("business")).toBe(true);
      expect(isValidPlan("emprendedor")).toBe(false);
      expect(isValidPlan("pyme")).toBe(false);
      expect(isValidPlan("enterprise")).toBe(false);
      expect(isValidPlan("custom")).toBe(false);
      expect(isValidPlan("plan_inexistente")).toBe(false);
      expect(isValidPlan("")).toBe(false);
    });

    it("debería retornar los límites correctos para el plan starter (1 sucursal, 3 profesionales)", () => {
      const config = getPlanConfig("starter");
      expect(config.limite_sucursales).toBe(1);
      expect(config.limite_profesionales).toBe(3);
      expect(config.precio_mensual_mxn).toBe(199);
      expect(config.precio_anual_mxn).toBe(1908);
    });

    it("debería retornar los límites correctos para el plan pro (3 sucursales, 10 profesionales)", () => {
      const config = getPlanConfig("pro");
      expect(config.limite_sucursales).toBe(3);
      expect(config.limite_profesionales).toBe(10);
      expect(config.precio_mensual_mxn).toBe(399);
      expect(config.precio_anual_mxn).toBe(3828);
    });

    it("debería retornar los límites correctos para el plan business (ilimitadas sucursales y profesionales)", () => {
      const config = getPlanConfig("business");
      expect(config.limite_sucursales).toBe(999);
      expect(config.limite_profesionales).toBe(999);
      expect(config.precio_mensual_mxn).toBe(0);
      expect(config.precio_anual_mxn).toBe(0);
    });

    it("debería retornar plan starter como fallback para planes no reconocidos", () => {
      const config = getPlanConfig("desconocido" as PlanNombre);
      expect(config.nombre).toBe("starter");
    });
  });

  describe("Fábrica de Pasarelas (getPaymentAdapter)", () => {
    it("debería instanciar StripeGatewayAdapter cuando la pasarela es stripe", () => {
      const adapter = getPaymentAdapter("stripe");
      expect(adapter).toBeInstanceOf(StripeGatewayAdapter);
      expect(adapter.name).toBe("stripe");
    });

    it("debería instanciar ManualGatewayAdapter para métodos de cobro directo/offline", () => {
      const adapterManual = getPaymentAdapter("manual");
      expect(adapterManual).toBeInstanceOf(ManualGatewayAdapter);
      expect(adapterManual.name).toBe("manual");

      const adapterTransf = getPaymentAdapter("transferencia");
      expect(adapterTransf).toBeInstanceOf(ManualGatewayAdapter);
      expect(adapterTransf.name).toBe("transferencia");

      const adapterEfectivo = getPaymentAdapter("efectivo");
      expect(adapterEfectivo).toBeInstanceOf(ManualGatewayAdapter);
      expect(adapterEfectivo.name).toBe("efectivo");
    });
  });

  describe("Stripe Gateway Adapter - Manejo Defensivo", () => {
    it("debería mapear estados de suscripción de Stripe con fail-closed por defecto", () => {
      const adapter = new StripeGatewayAdapter();
      expect(adapter.mapStripeStatus("active")).toBe("active");
      expect(adapter.mapStripeStatus("trialing")).toBe("trialing");
      expect(adapter.mapStripeStatus("past_due")).toBe("past_due");
      expect(adapter.mapStripeStatus("unpaid")).toBe("past_due");
      expect(adapter.mapStripeStatus("canceled")).toBe("canceled");
      expect(adapter.mapStripeStatus("paused")).toBe("paused");
      expect(adapter.mapStripeStatus("unknown_status")).toBe("past_due");
      expect(adapter.mapStripeStatus("incomplete")).toBe("past_due");
      expect(adapter.mapStripeStatus("incomplete_expired")).toBe("canceled");
    });

    it("debería fallar cerrado si falta STRIPE_WEBHOOK_SECRET por defecto y devolver HTTP 500 en el endpoint", async () => {
      const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;
      const originalAllow = process.env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS;
      delete process.env.STRIPE_WEBHOOK_SECRET;
      delete process.env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS;

      try {
        const adapter = new StripeGatewayAdapter();
        await expect(
          adapter.handleWebhookEvent("{}", "dummy-signature"),
        ).rejects.toThrow("STRIPE_WEBHOOK_SECRET no está configurado.");

        const res = await webhookHandler(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            headers: { "stripe-signature": "dummy-signature" },
            body: "{}",
          }),
        );
        expect(res.status).toBe(500);
      } finally {
        if (originalSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
        else process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
        if (originalAllow === undefined) delete process.env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS;
        else process.env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS = originalAllow;
      }
    });

    it("debería omitir verificación sin secret únicamente en test/development con ALLOW_UNVERIFIED_STRIPE_WEBHOOKS=true, nunca en production", async () => {
      const env = process.env as Record<string, string | undefined>;
      const originalSecret = env.STRIPE_WEBHOOK_SECRET;
      const originalAllow = env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS;
      const originalNodeEnv = env.NODE_ENV;
      delete env.STRIPE_WEBHOOK_SECRET;
      env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS = "true";

      try {
        const adapter = new StripeGatewayAdapter();
        const result = await adapter.handleWebhookEvent("{}", "dummy-signature");
        expect(result.received).toBe(true);
        expect(result.event).toBe("unverified");
        expect(result.handled).toBe(false);
        expect(result.message).toContain("STRIPE_WEBHOOK_SECRET no configurado");

        env.NODE_ENV = "production";
        await expect(
          adapter.handleWebhookEvent("{}", "dummy-signature"),
        ).rejects.toThrow("STRIPE_WEBHOOK_SECRET no está configurado.");
      } finally {
        if (originalSecret === undefined) delete env.STRIPE_WEBHOOK_SECRET;
        else env.STRIPE_WEBHOOK_SECRET = originalSecret;
        if (originalAllow === undefined) delete env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS;
        else env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS = originalAllow;
        if (originalNodeEnv === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = originalNodeEnv;
      }
    });

    it("debería lanzar un error descriptivo si STRIPE_SECRET_KEY no está configurada", () => {
      const originalKey = process.env.STRIPE_SECRET_KEY;
      delete process.env.STRIPE_SECRET_KEY;

      const adapter = new StripeGatewayAdapter();
      expect(
        adapter.createCheckoutSession({
          negocioId: "negocio-test",
          userEmail: "test@example.com",
          planNombre: "starter",
          intervalo: "mensual",
          successUrl: "http://localhost:3000/success",
          cancelUrl: "http://localhost:3000/cancel",
        })
      ).rejects.toThrow("STRIPE_SECRET_KEY");

      process.env.STRIPE_SECRET_KEY = originalKey;
    });
  });
});

describe("Endpoints de Suscripción y Webhook - Seguridad y Validaciones", () => {
  describe("GET /api/negocio/suscripcion", () => {
    it("debería retornar 401 si no hay usuario autenticado en la sesión", async () => {
      const response = await getSuscripcionHandler();
      const json = await response.json();
      expect(response.status).toBe(401);
      expect(json.ok).toBe(false);
      expect(json.error).toContain("No autorizado");
    });
  });

  describe("POST /api/negocio/suscripcion", () => {
    it("debería retornar 401 si no hay sesión activa", async () => {
      const req = new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_nombre: "pro",
          intervalo: "mensual",
          pasarela: "manual",
        }),
      });

      const response = await postSuscripcionHandler(req);
      expect(response.status).toBe(401);

      const json = await response.json();
      expect(json.ok).toBe(false);
    });
  });

  describe("POST /api/negocio/suscripcion/portal", () => {
    it("debería retornar 401 si se intenta solicitar portal sin autenticación", async () => {
      const req = new NextRequest(
        "http://localhost:3000/api/negocio/suscripcion/portal",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ returnUrl: "http://localhost:3000/dashboard" }),
        }
      );

      const response = await portalHandler(req);
      expect(response.status).toBe(401);

      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json.error).toContain("No autorizado");
    });
  });

  describe("POST /api/webhooks/stripe", () => {
    it("debería retornar 400 si falta el encabezado stripe-signature", async () => {
      const req = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "checkout.session.completed" }),
      });

      const response = await webhookHandler(req);
      expect(response.status).toBe(400);

      const json = await response.json();
      expect(json.error).toContain("stripe-signature");
    });
  });

  describe("Guardias de Suscripción (assertActiveSubscription & isSubscriptionActive)", () => {
    it("debería considerar activa una suscripción trialing con fecha futura", () => {
      const sub = {
        id: "sub-1",
        negocio_id: "neg-1",
        estado: "trialing" as const,
        plan_nombre: "starter",
        intervalo: "mensual" as const,
        limite_sucursales: 1,
        limite_profesionales: 3,
        pasarela: "manual",
        trial_ends_at: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
        cancel_at_period_end: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      expect(isSubscriptionActive(sub)).toBe(true);
    });

    it("debería considerar vencida una suscripción trialing con trial_ends_at en el pasado", () => {
      const sub = {
        id: "sub-1",
        negocio_id: "neg-1",
        estado: "trialing" as const,
        plan_nombre: "starter",
        intervalo: "mensual" as const,
        limite_sucursales: 1,
        limite_profesionales: 3,
        pasarela: "manual",
        trial_ends_at: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
        cancel_at_period_end: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      expect(isSubscriptionActive(sub)).toBe(false);
    });

    it("debería considerar vencidas canceled y past_due fuera de la gracia", () => {
      const subCanceled = {
        id: "sub-1",
        negocio_id: "neg-1",
        estado: "canceled" as const,
        plan_nombre: "starter",
        intervalo: "mensual" as const,
        limite_sucursales: 1,
        limite_profesionales: 3,
        pasarela: "manual",
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
        cancel_at_period_end: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const subPastDue = {
        ...subCanceled,
        estado: "past_due" as const,
      };

      expect(isSubscriptionActive(subCanceled)).toBe(false);
      // past_due conserva acceso 7 días desde current_period_start (gracia): aquí el periodo empezó ahora.
      expect(isSubscriptionActive(subPastDue)).toBe(true);
      expect(
        isSubscriptionActive({
          ...subPastDue,
          current_period_start: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
        }),
      ).toBe(false);
    });

    it("debería rechazar una suscripción vencida incluso si plan_nombre es free (sin bypass freemium)", () => {
      const subFree = {
        id: "sub-free",
        negocio_id: "neg-1",
        estado: "active" as const,
        plan_nombre: "free",
        intervalo: "mensual" as const,
        limite_sucursales: 1,
        limite_profesionales: 1,
        pasarela: "manual",
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(0).toISOString(),
        cancel_at_period_end: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      expect(isSubscriptionActive(subFree)).toBe(false);
    });

    it("SubscriptionExpiredError debería tener status 402 y código SUBSCRIPTION_EXPIRED", () => {
      const err = new SubscriptionExpiredError();
      expect(err.status).toBe(402);
      expect(err.code).toBe("SUBSCRIPTION_EXPIRED");
      expect(err.message).toContain("expirado");
    });
  });

  describe("apiError - Extracción de Códigos de Error", () => {
    it("debería extraer automáticamente el código de error de SubscriptionExpiredError y retornar 402", async () => {
      const err = new SubscriptionExpiredError();
      const res = apiError(err);
      const json = await res.json();

      expect(res.status).toBe(402);
      expect(json.success).toBe(false);
      expect(json.ok).toBe(false);
      expect(json.code).toBe("SUBSCRIPTION_EXPIRED");
      expect(json.error).toContain("expirado");
    });

    it("debería permitir código manual vía options.code", async () => {
      const res = apiError(new Error("Acceso denegado"), undefined, {
        status: 403,
        code: "FORBIDDEN_ACTION",
      });
      const json = await res.json();

      expect(res.status).toBe(403);
      expect(json.code).toBe("FORBIDDEN_ACTION");
    });
  });

  describe("Cabeceras de Seguridad en next.config.ts", () => {
    it("debería configurar cabeceras de seguridad requeridas (OWASP / Security Headers)", async () => {
      expect(typeof nextConfig.headers).toBe("function");
      const headersConfig = await nextConfig.headers!();
      expect(Array.isArray(headersConfig)).toBe(true);

      const rootRoute = headersConfig.find((h) => h.source === "/(.*)");
      expect(rootRoute).toBeDefined();

      const headerMap: Record<string, string> = {};
      rootRoute!.headers.forEach((h) => {
        headerMap[h.key] = h.value;
      });

      expect(nextConfig.poweredByHeader).toBe(false);
      expect(headerMap["X-Frame-Options"]).toBe("DENY");
      expect(headerMap["X-Content-Type-Options"]).toBe("nosniff");
      expect(headerMap["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
      expect(headerMap["Strict-Transport-Security"]).toBe(
        "max-age=31536000; includeSubDomains"
      );
      expect(headerMap["Permissions-Policy"]).toBe(
        "camera=(), microphone=(), geolocation=(), interest-cohort=()"
      );
      expect(headerMap["Content-Security-Policy"]).toContain("default-src 'self'");
      expect(headerMap["Content-Security-Policy"]).toContain(
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://js.stripe.com"
      );
      expect(headerMap["Content-Security-Policy"]).toContain("https://*.supabase.co wss://*.supabase.co");
      expect(headerMap["Content-Security-Policy"]).toContain("https://*.ingest.sentry.io https://*.ingest.us.sentry.io");
      expect(headerMap["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
      expect(headerMap["Content-Security-Policy"]).toContain("base-uri 'self'");
      expect(headerMap["Content-Security-Policy"]).toContain("form-action 'self' https://checkout.stripe.com");
    });
  });

  describe("createSucursal - Control de Matrices y Límites", () => {
    const mockHorariosSucursalTable = () => ({
      select: () => ({
        eq: async () => ({ data: [], error: null }),
      }),
      insert: async () => ({ data: null, error: null }),
    });

    it("debería forzar es_matriz a false si ya existe otra matriz en el negocio", async () => {
      const { createSucursal } = await import("@/lib/backend/sucursales/servicio");
      const { getAdminClient } = await import("@/lib/supabase/admin");
      const client = getAdminClient();
      const originalFrom = client.from;

      try {
        let insertedPayload: Record<string, unknown> | null = null;
        (client as unknown as Record<string, unknown>).from = (table: string) => {
          if (table === "suscripciones") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "sub-1",
                      negocio_id: "neg-1",
                      estado: "active",
                      plan_nombre: "pro",
                      limite_sucursales: 3,
                      limite_profesionales: 10,
                      current_period_end: new Date(Date.now() + 1000000).toISOString(),
                    },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "sucursales") {
            return {
              select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
                if (opts?.head) {
                  return {
                    eq: () => ({
                      eq: (column: string) => ({ count: column === "activa" ? 0 : 1 }),
                      in: () => ({ count: 1 }),
                      count: 1,
                    }),
                    in: () => ({ count: 1 }),
                  };
                }
                return {
                  eq: () => ({
                    single: async () => ({
                      data: { id: "suc-1", negocio_id: "neg-1" },
                      error: null,
                    }),
                    data: [{ id: "suc-1" }],
                  }),
                };
              },
              insert: (payload: Record<string, unknown>) => {
                insertedPayload = payload;
                return {
                  select: () => ({
                    single: async () => ({
                      data: { id: "suc-2", ...payload },
                      error: null,
                    }),
                  }),
                };
              },
            };
          }
          if (table === "profesionales") {
            return {
              select: () => ({
                in: () => ({
                  eq: () => ({ count: 0 }),
                }),
              }),
            };
          }
          if (table === "horarios_sucursal") {
            return mockHorariosSucursalTable();
          }
          return (originalFrom as unknown as (t: string) => unknown).call(client, table);
        };

        await createSucursal("neg-1", {
          nombre: "Segunda Sucursal",
          es_matriz: true,
          direccion: "Calle Secundaria 456",
          ciudad: "CDMX",
          telefono: "+525511223344",
          zona_horaria: "America/Mexico_City",
          activa: true,
          estado_provincia: "CDMX",
          codigo_postal: "11000",
        });

        expect(insertedPayload).toBeDefined();
        expect(insertedPayload!.es_matriz).toBe(false);
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
      }
    });

    it("rechaza crear una sucursal inactiva si ya se alcanzó el total de sucursales del plan", async () => {
      const { createSucursal } = await import("@/lib/backend/sucursales/servicio");
      const { getAdminClient } = await import("@/lib/supabase/admin");
      const client = getAdminClient();
      const originalFrom = client.from;
      let inserted = false;

      try {
        (client as unknown as Record<string, unknown>).from = (table: string) => {
          if (table === "suscripciones") {
            return { select: () => ({ eq: () => ({ maybeSingle: async () => ({
              data: { id: "sub-1", negocio_id: "neg-1", estado: "active", plan_nombre: "starter", limite_sucursales: 1, limite_profesionales: 3, current_period_end: new Date(Date.now() + 1000000).toISOString() },
              error: null,
            }) }) }) };
          }
          if (table === "sucursales") {
            return {
              // 1 sucursal creada, 0 activas: antes solo se validaban las activas.
              select: () => ({ eq: async () => ({ data: [{ id: "suc-1", activa: false }], error: null }) }),
              insert: () => { inserted = true; return { select: () => ({ single: async () => ({ data: null, error: null }) }) }; },
            };
          }
          if (table === "profesionales") return { select: () => ({ in: () => ({ eq: () => ({ count: 0 }) }) }) };
          return (originalFrom as unknown as (t: string) => unknown).call(client, table);
        };

        await expect(createSucursal("neg-1", {
          nombre: "Inactiva", es_matriz: false, direccion: "Calle 1", ciudad: "CDMX",
          telefono: "+525511223344", activa: false,
        })).rejects.toThrow("Límite de sucursales alcanzado");
        expect(inserted).toBe(false);
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
      }
    });

    it("debería asignar es_matriz a true si es la primera sucursal creada del negocio", async () => {
      const { createSucursal } = await import("@/lib/backend/sucursales/servicio");
      const { getAdminClient } = await import("@/lib/supabase/admin");
      const client = getAdminClient();
      const originalFrom = client.from;

      try {
        let insertedPayload: Record<string, unknown> | null = null;
        (client as unknown as Record<string, unknown>).from = (table: string) => {
          if (table === "suscripciones") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "sub-1",
                      negocio_id: "neg-1",
                      estado: "active",
                      plan_nombre: "starter",
                      limite_sucursales: 1,
                      limite_profesionales: 3,
                      current_period_end: new Date(Date.now() + 1000000).toISOString(),
                    },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "sucursales") {
            return {
              select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
                if (opts?.head) {
                  return {
                    eq: () => ({
                      count: 0, // 0 sucursales creadas
                      eq: () => ({ count: 0 }),
                    }),
                    in: () => ({ count: 0 }),
                  };
                }
                return {
                  eq: () => ({
                    single: async () => ({ data: null, error: null }),
                    data: [],
                  }),
                };
              },
              insert: (payload: Record<string, unknown>) => {
                insertedPayload = payload;
                return {
                  select: () => ({
                    single: async () => ({
                      data: { id: "suc-1", ...payload },
                      error: null,
                    }),
                  }),
                };
              },
            };
          }
          if (table === "profesionales") {
            return {
              select: () => ({
                in: () => ({
                  eq: () => ({ count: 0 }),
                }),
              }),
            };
          }
          if (table === "horarios_sucursal") {
            return mockHorariosSucursalTable();
          }
          return (originalFrom as unknown as (t: string) => unknown).call(client, table);
        };

        await createSucursal("neg-1", {
          nombre: "Primera Sucursal Matriz",
          es_matriz: false, // Incluso si venía false, la primera sucursal debe ser matriz
          direccion: "Calle Principal 123",
          ciudad: "CDMX",
          telefono: "+525500112233",
          zona_horaria: "America/Mexico_City",
          activa: true,
          estado_provincia: "CDMX",
          codigo_postal: "11000",
        });

        expect(insertedPayload).toBeDefined();
        expect(insertedPayload!.es_matriz).toBe(true);
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
      }
    });
  });
});

describe("Bloque A — privacidad en telemetría y clasificación de errores", () => {
  it("assertActiveSubscription distingue un fallo de PostgREST (error interno) de una suscripción ausente (402)", async () => {
    const { assertActiveSubscription } = await import("@/lib/payments/guards");
    const { getAdminClient } = await import("@/lib/supabase/admin");

    const client = getAdminClient();
    const originalFrom = client.from;
    try {
      (client as unknown as Record<string, unknown>).from = () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: null,
              error: { code: "PGRST000", message: "connection failure" },
            }),
          }),
        }),
      });

      const fallo = await assertActiveSubscription("neg-1").catch((e) => e);
      expect(fallo).toBeInstanceOf(Error);
      expect(fallo).not.toBeInstanceOf(SubscriptionExpiredError);
      expect((fallo as { status?: number }).status).toBeUndefined();

      (client as unknown as Record<string, unknown>).from = () => ({
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      });

      const ausente = await assertActiveSubscription("neg-1").catch((e) => e);
      expect(ausente).toBeInstanceOf(SubscriptionExpiredError);
      expect((ausente as SubscriptionExpiredError).status).toBe(402);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });

  it("el stub de WhatsApp no escribe el teléfono ni el mensaje del cliente en consola", async () => {
    const { enviarNotificacionWhatsApp } = await import(
      "@/lib/backend/notificaciones/whatsapp-service"
    );

    const salida: unknown[] = [];
    const originalLog = console.log;
    const originalInfo = console.info;
    const originalWarn = console.warn;
    console.log = (...args: unknown[]) => salida.push(...args);
    console.info = (...args: unknown[]) => salida.push(...args);
    console.warn = (...args: unknown[]) => salida.push(...args);

    try {
      const res = await enviarNotificacionWhatsApp({
        telefono: "+525512345678",
        mensaje: "¡Hola Juan! Tu cita para \"Corte\" fue agendada.",
        negocioNombre: "Barbería Test",
      });
      expect(res.enviado).toBe(false);
      expect(res.idMensaje).toBe("");
    } finally {
      console.log = originalLog;
      console.info = originalInfo;
      console.warn = originalWarn;
    }

    expect(salida).toHaveLength(0);
  });
});

describe("Bloque B — gate de Stripe: fila local e idempotencia", () => {
  const firmar = async (payload: string, secret: string) => {
    const { createHmac } = await import("node:crypto");
    const t = Math.floor(Date.now() / 1000);
    const v1 = createHmac("sha256", secret)
      .update(`${t}.${payload}`)
      .digest("hex");
    return `t=${t},v1=${v1}`;
  };

  it("rechaza una firma incorrecta por HTTP sin consultar ni escribir la base", async () => {
    const { getAdminClient } = await import("@/lib/supabase/admin");
    const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const originalKey = process.env.STRIPE_SECRET_KEY;
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_valid";
    process.env.STRIPE_SECRET_KEY = originalKey ?? "sk_test_dummy";
    const client = getAdminClient();
    const originalFrom = client.from;
    let queries = 0;
    try {
      (client as unknown as Record<string, unknown>).from = () => { queries++; throw new Error("DB must not be consulted"); };
      const payload = JSON.stringify({ id: "evt_bad_signature", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
      const signature = await firmar(payload, "whsec_different");
      const response = await webhookHandler(new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST", body: payload, headers: { "stripe-signature": signature },
      }));
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Firma de webhook inválida o alterada." });
      expect(queries).toBe(0);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
      if (originalSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
      if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = originalKey;
    }
  });

  it("conserva efectos de suscripción y factura firmados; un error DB o cero filas libera el reclamo para reintento", async () => {
    const { getAdminClient } = await import("@/lib/supabase/admin");
    const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const originalKey = process.env.STRIPE_SECRET_KEY;
    const secret = "whsec_test_effects";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    process.env.STRIPE_SECRET_KEY = originalKey ?? "sk_test_dummy";
    const client = getAdminClient();
    const originalFrom = client.from;
    const writes: Array<{ payload: Record<string, unknown>; filter: [string, string] }> = [];
    const order: string[] = [];
    const claimedEvents = new Set<string>();
    let dbError: { message: string } | null = null;
    let simulateZeroRows = false;
    try {
      (client as unknown as Record<string, unknown>).from = (table: string) =>
        table === "stripe_webhook_events"
          ? {
              insert: async (row: { event_id: string }) => {
                order.push("claim");
                if (claimedEvents.has(row.event_id)) {
                  return { error: { code: "23505", message: "duplicate key" } };
                }
                claimedEvents.add(row.event_id);
                return { error: null };
              },
              delete: () => ({
                eq: async (_col: string, eventId: string) => {
                  order.push("release");
                  claimedEvents.delete(eventId);
                  return { error: null };
                },
              }),
            }
          : {
              update: (payload: Record<string, unknown>) => ({
                eq: (column: string, value: string) => ({
                  select: () => ({
                    maybeSingle: async () => {
                      order.push("effect");
                      if (dbError) return { data: null, error: dbError };
                      if (simulateZeroRows) return { data: null, error: null };
                      writes.push({ payload, filter: [column, value] });
                      return { data: { id: "sub-row-1" }, error: null };
                    },
                  }),
                }),
              }),
            };
      const cases = [
        { type: "customer.subscription.updated", object: { id: "sub_d", status: "unpaid", cancel_at_period_end: true }, expected: { estado: "past_due", cancel_at_period_end: true } },
        { type: "customer.subscription.deleted", object: { id: "sub_d" }, expected: { estado: "canceled", cancel_at_period_end: false } },
        { type: "invoice.payment_failed", object: { parent: { subscription_details: { subscription: { id: "sub_d" } } } }, expected: { estado: "past_due" } },
        { type: "invoice.payment_failed", object: { subscription: "sub_d" }, expected: { estado: "past_due" } },
        { type: "invoice.paid", object: { parent: { subscription_details: { subscription: "sub_d" } } }, expected: { estado: "active" } },
        { type: "invoice.payment_succeeded", object: { subscription: "sub_d" }, expected: { estado: "active" } },
      ] as const;
      const adapter = new StripeGatewayAdapter();
      for (const [index, item] of cases.entries()) {
        const payload = JSON.stringify({ id: `evt_effect_${index}`, type: item.type, data: { object: item.object } });
        const response = await adapter.handleWebhookEvent(payload, await firmar(payload, secret));
        expect(response).toEqual({ received: true, event: item.type, handled: true, subscriptionId: "sub_d", estado: item.expected.estado });
        expect(writes[index]).toEqual({ payload: item.expected, filter: ["subscription_external_id", "sub_d"] });
        expect(order.slice(index * 2)).toEqual(["claim", "effect"]);
      }

      dbError = { message: "database unavailable" };
      const payload = JSON.stringify({ id: "evt_failed_effect", type: cases[0].type, data: { object: cases[0].object } });
      await expect(adapter.handleWebhookEvent(payload, await firmar(payload, secret))).rejects.toThrow("Error actualizando suscripción en customer.subscription.updated: database unavailable");
      expect(claimedEvents.has("evt_failed_effect")).toBe(false);
      expect(order.slice(-3)).toEqual(["claim", "effect", "release"]);

      dbError = null;
      const retry = await adapter.handleWebhookEvent(payload, await firmar(payload, secret));
      expect(retry.handled).toBe(true);
      expect(order.slice(-2)).toEqual(["claim", "effect"]);

      simulateZeroRows = true;
      const outOfOrderPayload = JSON.stringify({ id: "evt_out_of_order", type: "invoice.paid", data: { object: { subscription: "sub_missing" } } });
      await expect(adapter.handleWebhookEvent(outOfOrderPayload, await firmar(outOfOrderPayload, secret))).rejects.toThrow("suscripción no encontrada");
      expect(claimedEvents.has("evt_out_of_order")).toBe(false);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
      if (originalSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
      if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = originalKey;
    }
  });

  it("aplica el efecto una sola vez de forma atómica (23505) ante reintento o concurrencia del mismo event.id", async () => {
    const { StripeGatewayAdapter } = await import("@/lib/payments");
    const { getAdminClient } = await import("@/lib/supabase/admin");

    const secret = "whsec_test_idempotencia";
    const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const originalKey = process.env.STRIPE_SECRET_KEY;
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY ?? "sk_test_dummy";

    const client = getAdminClient();
    const originalFrom = client.from;

    const eventosRegistrados: string[] = [];
    const actualizaciones: Record<string, unknown>[] = [];

    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        if (table === "stripe_webhook_events") {
          return {
            insert: async (fila: { event_id: string }) => {
              if (eventosRegistrados.includes(fila.event_id)) {
                return { error: { code: "23505", message: "duplicate key value violates unique constraint" } };
              }
              eventosRegistrados.push(fila.event_id);
              return { error: null };
            },
            delete: () => ({
              eq: async (_col: string, valor: string) => {
                const idx = eventosRegistrados.indexOf(valor);
                if (idx >= 0) eventosRegistrados.splice(idx, 1);
                return { error: null };
              },
            }),
          };
        }
        return {
          update: (payload: Record<string, unknown>) => ({
            eq: () => ({
              select: () => ({
                single: async () => {
                  actualizaciones.push(payload);
                  return { data: { id: "sub-1" }, error: null };
                },
              }),
            }),
          }),
          upsert: (payload: Record<string, unknown>) => ({
            select: () => ({
              single: async () => {
                actualizaciones.push(payload);
                return { data: { id: "sub-1" }, error: null };
              },
            }),
          }),
        };
      };

      const payload = JSON.stringify({
        id: "evt_test_1",
        type: "checkout.session.completed",
        data: {
          object: {
            payment_status: "paid",
            metadata: { negocio_id: "neg-1", plan_nombre: "starter", intervalo: "mensual" },
            customer: "cus_1",
          },
        },
      });
      const signature = await firmar(payload, secret);
      const adapter = new StripeGatewayAdapter();

      const [primero, segundo] = await Promise.all([
        adapter.handleWebhookEvent(payload, signature),
        adapter.handleWebhookEvent(payload, signature),
      ]);
      const resultados = [primero, segundo];
      expect(resultados.filter((r) => r.handled)).toHaveLength(1);
      expect(resultados.find((r) => !r.handled)?.message).toContain("ya procesado");
      expect(actualizaciones).toHaveLength(1);
      expect(eventosRegistrados).toEqual(["evt_test_1"]);

      const reintento = await adapter.handleWebhookEvent(payload, signature);
      expect(reintento.received).toBe(true);
      expect(reintento.handled).toBe(false);
      expect(reintento.message).toContain("ya procesado");
      expect(actualizaciones).toHaveLength(1);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
      if (originalSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
      if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = originalKey;
    }
  });

  it("checkout.session.completed exige payment_status confirmado, negocio_id y estado real de Stripe Subscription", async () => {
    const { getAdminClient } = await import("@/lib/supabase/admin");
    const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const originalKey = process.env.STRIPE_SECRET_KEY;
    const secret = "whsec_test_checkout_validation";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    process.env.STRIPE_SECRET_KEY = originalKey ?? "sk_test_dummy";

    const client = getAdminClient();
    const originalFrom = client.from;
    const stripe = getStripeClient();
    const retrieveSpy = spyOn(stripe.subscriptions, "retrieve");
    const claimed = new Set<string>();
    const updates: Array<Record<string, unknown>> = [];

    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        if (table === "stripe_webhook_events") {
          return {
            insert: async (row: { event_id: string }) => {
              if (claimed.has(row.event_id)) return { error: { code: "23505", message: "duplicate" } };
              claimed.add(row.event_id);
              return { error: null };
            },
            delete: () => ({
              eq: async (_col: string, id: string) => {
                claimed.delete(id);
                return { error: null };
              },
            }),
          };
        }
        return {
          update: (payload: Record<string, unknown>) => ({
            eq: () => ({
              select: () => ({
                single: async () => {
                  updates.push(payload);
                  return { data: { id: "sub-row-1" }, error: null };
                },
              }),
            }),
          }),
          upsert: (payload: Record<string, unknown>) => ({
            select: () => ({
              single: async () => {
                updates.push(payload);
                return { data: { id: "sub-row-1" }, error: null };
              },
            }),
          }),
        };
      };

      const adapter = new StripeGatewayAdapter();

      // 1. payment_status unpaid -> no activa suscripción
      const unpaidPayload = JSON.stringify({
        id: "evt_unpaid",
        type: "checkout.session.completed",
        data: { object: { payment_status: "unpaid", metadata: { negocio_id: "neg-1" } } },
      });
      const unpaidRes = await adapter.handleWebhookEvent(unpaidPayload, await firmar(unpaidPayload, secret));
      expect(unpaidRes.handled).toBe(false);
      expect(updates).toHaveLength(0);

      // 2. Sin negocio_id -> handled: false con mensaje explícito
      const noNegocioPayload = JSON.stringify({
        id: "evt_no_neg",
        type: "checkout.session.completed",
        data: { object: { payment_status: "paid", metadata: {} } },
      });
      const noNegRes = await adapter.handleWebhookEvent(noNegocioPayload, await firmar(noNegocioPayload, secret));
      expect(noNegRes.handled).toBe(false);
      expect(noNegRes.message).toBe("Evento sin negocio_id asociado.");

      // 3. Suscripción en trial -> respeta estado "trialing" de Stripe
      retrieveSpy.mockResolvedValueOnce({
        id: "sub_trial_1",
        status: "trialing",
        trial_end: Math.floor(Date.now() / 1000) + 86400 * 7,
        items: { data: [{ current_period_start: 1700000000, current_period_end: 1702592000 }] },
      } as unknown as Awaited<ReturnType<typeof stripe.subscriptions.retrieve>>);

      const trialPayload = JSON.stringify({
        id: "evt_trial",
        type: "checkout.session.completed",
        data: {
          object: {
            payment_status: "no_payment_required",
            subscription: "sub_trial_1",
            customer: "cus_trial",
            metadata: { negocio_id: "neg-1", plan_nombre: "pro", intervalo: "mensual" },
          },
        },
      });
      const trialRes = await adapter.handleWebhookEvent(trialPayload, await firmar(trialPayload, secret));
      expect(trialRes.handled).toBe(true);
      expect(trialRes.estado).toBe("trialing");
      expect(updates[0]?.estado).toBe("trialing");

      // 4. Fallo en stripe.subscriptions.retrieve -> relanza error y libera el reclamo
      retrieveSpy.mockRejectedValueOnce(new Error("Stripe retrieve failed"));
      const failRetrievePayload = JSON.stringify({
        id: "evt_retrieve_fail",
        type: "checkout.session.completed",
        data: {
          object: {
            payment_status: "paid",
            subscription: "sub_broken",
            metadata: { negocio_id: "neg-1" },
          },
        },
      });
      await expect(
        adapter.handleWebhookEvent(failRetrievePayload, await firmar(failRetrievePayload, secret)),
      ).rejects.toThrow("Stripe retrieve failed");
      expect(claimed.has("evt_retrieve_fail")).toBe(false);
    } finally {
      retrieveSpy.mockRestore();
      (client as unknown as Record<string, unknown>).from = originalFrom;
      if (originalSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
      if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = originalKey;
    }
  });

  it("no crea recursos en Stripe si el negocio no tiene fila local de suscripción", async () => {
    const { StripeGatewayAdapter } = await import("@/lib/payments");
    const { getAdminClient } = await import("@/lib/supabase/admin");

    const originalKey = process.env.STRIPE_SECRET_KEY;
    process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY ?? "sk_test_dummy";

    const client = getAdminClient();
    const originalFrom = client.from;

    try {
      (client as unknown as Record<string, unknown>).from = () => ({
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      });

      const adapter = new StripeGatewayAdapter();
      await expect(
        adapter.createCheckoutSession({
          negocioId: "neg-sin-fila",
          userEmail: "dueño@ejemplo.com",
          planNombre: "starter",
          intervalo: "mensual",
          successUrl: "http://localhost:3000/ok",
          cancelUrl: "http://localhost:3000/no",
        }),
      ).rejects.toThrow("No existe una suscripción local");
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
      if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = originalKey;
    }
  });
});

describe("URG-03 — Blindaje de Plan Business, ManualGatewayAdapter y Errores DB", () => {
  it("rechaza buildSubscriptionCheckoutLineItem para business cuando no hay STRIPE_PRICE_BUSINESS_* configurado", () => {
    const origMonthly = process.env.STRIPE_PRICE_BUSINESS_MENSUAL;
    const origEntMonthly = process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL;
    delete process.env.STRIPE_PRICE_BUSINESS_MENSUAL;
    delete process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL;

    try {
      expect(() =>
        buildSubscriptionCheckoutLineItem(getPlanConfig("business"), "mensual"),
      ).toThrow(EnterpriseQuoteRequiredError);

      try {
        buildSubscriptionCheckoutLineItem(getPlanConfig("business"), "mensual");
      } catch (err) {
        expect((err as EnterpriseQuoteRequiredError).status).toBe(400);
        expect((err as EnterpriseQuoteRequiredError).code).toBe("ENTERPRISE_QUOTE_REQUIRED");
      }

      process.env.STRIPE_PRICE_BUSINESS_MENSUAL = "price_biz_monthly";
      const lineItem = buildSubscriptionCheckoutLineItem(getPlanConfig("business"), "mensual");
      expect(lineItem).toEqual({ price: "price_biz_monthly", quantity: 1 });
    } finally {
      if (origMonthly === undefined) delete process.env.STRIPE_PRICE_BUSINESS_MENSUAL;
      else process.env.STRIPE_PRICE_BUSINESS_MENSUAL = origMonthly;
      if (origEntMonthly === undefined) delete process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL;
      else process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL = origEntMonthly;
    }
  });

  it("POST /api/negocio/suscripcion responde 400 ENTERPRISE_QUOTE_REQUIRED para business con Stripe sin price_id", async () => {
    const origMonthly = process.env.STRIPE_PRICE_BUSINESS_MENSUAL;
    const origEntMonthly = process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL;
    delete process.env.STRIPE_PRICE_BUSINESS_MENSUAL;
    delete process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL;

    const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue({
      user: { id: "u-1", email: "owner@example.com" },
      negocioId: "neg-1",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });
    const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "neg-1", nombre_comercial: "Mi Clínica", slug: "mi-clinica" },
              error: null,
            }),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>);

    try {
      const req = new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_nombre: "business", intervalo: "mensual", pasarela: "stripe" }),
      });
      const res = await postSuscripcionHandler(req);
      const json = await res.json();
      expect(res.status).toBe(400);
      expect(json.ok).toBe(false);
      expect(json.code).toBe("ENTERPRISE_QUOTE_REQUIRED");
    } finally {
      accessSpy.mockRestore();
      adminSpy.mockRestore();
      if (origMonthly === undefined) delete process.env.STRIPE_PRICE_BUSINESS_MENSUAL;
      else process.env.STRIPE_PRICE_BUSINESS_MENSUAL = origMonthly;
      if (origEntMonthly === undefined) delete process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL;
      else process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL = origEntMonthly;
    }
  });

  it("ManualGatewayAdapter.registrarSolicitudPago preserva estado active/trialing vigente y usa paused solo si venció o no existe", async () => {
    const client = supabaseAdminModule.getAdminClient();
    const originalFrom = client.from;
    const futureDate = new Date(Date.now() + 86400 * 1000 * 10).toISOString();
    const pastDate = new Date(Date.now() - 86400 * 1000).toISOString();

    let currentSub: Suscripcion | null = {
      id: "sub-trial",
      negocio_id: "neg-1",
      plan_nombre: "starter",
      intervalo: "mensual",
      limite_sucursales: 1,
      limite_profesionales: 3,
      estado: "trialing",
      pasarela: "manual",
      trial_ends_at: futureDate,
      current_period_start: new Date().toISOString(),
      current_period_end: futureDate,
      cancel_at_period_end: false,
      notas_admin: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    let lastUpdatePayload: Record<string, unknown> | null = null;
    let lastUpsertPayload: Record<string, unknown> | null = null;

    try {
      (client as unknown as Record<string, unknown>).from = () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: currentSub, error: null }),
          }),
        }),
        update: (payload: Record<string, unknown>) => {
          lastUpdatePayload = payload;
          return {
            eq: () => ({
              select: () => ({
                single: async () => ({
                  data: { ...currentSub!, ...payload },
                  error: null,
                }),
              }),
            }),
          };
        },
        upsert: (payload: Record<string, unknown>) => {
          lastUpsertPayload = payload;
          return {
            select: () => ({
              single: async () => ({
                data: { id: "sub-new", ...payload },
                error: null,
              }),
            }),
          };
        },
      });

      const adapter = new ManualGatewayAdapter("transferencia");
      const preserved = await adapter.registrarSolicitudPago({
        negocioId: "neg-1",
        planNombre: "pro",
        intervalo: "anual",
        metodo: "transferencia",
      });

      expect(lastUpsertPayload).toBeNull();
      expect(lastUpdatePayload).toBeDefined();
      expect(Object.keys(lastUpdatePayload!)).toEqual(["notas_admin"]);
      expect(preserved.estado).toBe("trialing");
      expect(preserved.plan_nombre).toBe("starter");
      expect(preserved.limite_sucursales).toBe(1);
      expect(preserved.limite_profesionales).toBe(3);
      expect(preserved.notas_admin).toContain("Solicitud pendiente para plan pro (anual) vía transferencia");

      // Si la suscripción ya venció, sí marca paused al registrar pago manual
      lastUpdatePayload = null;
      currentSub = { ...currentSub, estado: "canceled", current_period_end: pastDate };
      const paused = await adapter.registrarSolicitudPago({
        negocioId: "neg-1",
        planNombre: "pro",
        intervalo: "mensual",
        metodo: "manual",
      });
      expect(lastUpsertPayload).toBeDefined();
      expect(paused.estado).toBe("paused");
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });

  it("getSubscriptionUsage propaga errores de consulta en sucursales o conteo de profesionales", async () => {
    const client = supabaseAdminModule.getAdminClient();
    const originalFrom = client.from;
    let failSucList = true;
    let failProfCount = false;

    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        if (table === "suscripciones") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "sub-1",
                    negocio_id: "neg-1",
                    estado: "active",
                    plan_nombre: "starter",
                    limite_sucursales: 1,
                    limite_profesionales: 3,
                    current_period_end: new Date(Date.now() + 86400000).toISOString(),
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "sucursales") {
          return {
            select: (_cols: string, opts?: { head?: boolean }) => {
              if (opts?.head) {
                return {
                  eq: () => ({
                    count: 1,
                    error: null,
                    eq: () => ({ count: 1, error: null }),
                  }),
                };
              }
              return {
                eq: async () =>
                  failSucList
                    ? { data: null, error: { message: "sucursales timeout" } }
                    : { data: [{ id: "suc-1" }], error: null },
              };
            },
          };
        }
        return {
          select: () => ({
            in: () => ({
              eq: async () =>
                failProfCount
                  ? { count: null, error: { message: "profesionales timeout" } }
                  : { count: 2, error: null },
            }),
          }),
        };
      };

      await expect(getSubscriptionUsage("neg-1")).rejects.toThrow("sucursales timeout");

      failSucList = false;
      failProfCount = true;
      await expect(getSubscriptionUsage("neg-1")).rejects.toThrow("profesionales timeout");
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });

  it("getSubscriptionUsage unifica esta_vencida con isSubscriptionActive y fuerza dias_restantes=0 en trial o active expirados", async () => {
    const client = supabaseAdminModule.getAdminClient();
    const originalFrom = client.from;
    const pastDate = new Date(Date.now() - 86400 * 1000 * 2).toISOString();
    const futureDate = new Date(Date.now() + 86400 * 1000 * 5).toISOString();
    let mockSubRow: Record<string, unknown> = {
      id: "sub-1",
      negocio_id: "neg-1",
      estado: "trialing",
      plan_nombre: "starter",
      intervalo: "mensual",
      limite_sucursales: 1,
      limite_profesionales: 3,
      pasarela: "manual",
      trial_ends_at: pastDate,
      current_period_start: pastDate,
      current_period_end: futureDate,
    };

    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        if (table === "suscripciones") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: mockSubRow, error: null }),
              }),
            }),
          };
        }
        if (table === "sucursales") {
          return {
            select: (_cols: string, opts?: { head?: boolean }) => {
              if (opts?.head) {
                return {
                  eq: () => ({
                    count: 1,
                    error: null,
                    eq: () => ({ count: 1, error: null }),
                  }),
                };
              }
              return {
                eq: async () => ({ data: [{ id: "suc-1" }], error: null }),
              };
            },
          };
        }
        return {
          select: () => ({
            in: () => ({
              eq: async () => ({ count: 2, error: null }),
            }),
          }),
        };
      };

      // 1. trialing con trial_ends_at vencido (incluso si current_period_end es futuro)
      const expiredTrialUsage = await getSubscriptionUsage("neg-1");
      expect(expiredTrialUsage.esta_vencida).toBe(true);
      expect(expiredTrialUsage.dias_restantes).toBe(0);

      // 2. active con current_period_end vencido
      mockSubRow = {
        ...mockSubRow,
        estado: "active",
        trial_ends_at: null,
        current_period_end: pastDate,
      };
      const expiredActiveUsage = await getSubscriptionUsage("neg-1");
      expect(expiredActiveUsage.esta_vencida).toBe(true);
      expect(expiredActiveUsage.dias_restantes).toBe(0);

      // 3. trialing vigente con trial_ends_at futuro
      mockSubRow = {
        ...mockSubRow,
        estado: "trialing",
        trial_ends_at: futureDate,
        current_period_end: futureDate,
      };
      const activeTrialUsage = await getSubscriptionUsage("neg-1");
      expect(activeTrialUsage.esta_vencida).toBe(false);
      expect(activeTrialUsage.dias_restantes).toBeGreaterThan(0);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });

  it("GET /api/negocio/suscripcion y POST /api/negocio/suscripcion/portal propagan errores DB con 500 y uniformizan respuestas", async () => {
    const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue({
      user: { id: "u-1", email: "owner@example.com" },
      negocioId: "neg-1",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });
    const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: { message: "db down" } }),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>);

    const client = supabaseAdminModule.getAdminClient();
    const originalFrom = client.from;
    const portalSpy = spyOn(StripeGatewayAdapter.prototype, "createPortalSession").mockResolvedValue({
      url: "https://billing.stripe.com/session/test_123",
    });

    try {
      const getRes = await getSuscripcionHandler();
      expect(getRes.status).toBe(500);

      // Portal DB error -> 500
      (client as unknown as Record<string, unknown>).from = () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: { message: "db error" } }),
          }),
        }),
      });
      const portalErrRes = await portalHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", { method: "POST" }),
      );
      expect(portalErrRes.status).toBe(500);

      // Portal sin customer_external_id -> 400 con success: false y ok: false
      (client as unknown as Record<string, unknown>).from = () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { customer_external_id: null, pasarela: "manual" }, error: null }),
          }),
        }),
      });
      const portal400 = await portalHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", { method: "POST" }),
      );
      const json400 = await portal400.json();
      expect(portal400.status).toBe(400);
      expect(json400.success).toBe(false);
      expect(json400.ok).toBe(false);

      // Portal exitoso -> 200 con success: true y ok: true
      (client as unknown as Record<string, unknown>).from = () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { customer_external_id: "cus_123", pasarela: "stripe" }, error: null }),
          }),
        }),
      });
      const portal200 = await portalHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ returnUrl: "http://localhost:3000/configuracion" }),
        }),
      );
      const json200 = await portal200.json();
      expect(portal200.status).toBe(200);
      expect(json200).toEqual({
        success: true,
        ok: true,
        portalUrl: "https://billing.stripe.com/session/test_123",
      });
    } finally {
      portalSpy.mockRestore();
      accessSpy.mockRestore();
      adminSpy.mockRestore();
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });
});

describe("MEJ-09 / MEJ-10 / MEJ-01 — Validación UUID/22P02, E.164 Sucursales, notas_admin y Rate Limit 429", () => {
  it("isValidUuid e isValidResourceId validan UUIDs, fixtures en test y rechazan entradas malformadas", () => {
    const validUuid = "11111111-1111-4111-8111-111111111111";
    expect(isValidUuid(validUuid)).toBe(true);
    expect(isValidUuid(` ${validUuid} `)).toBe(true);
    expect(isValidUuid("suc-1")).toBe(false);
    expect(isValidUuid("no-es-uuid")).toBe(false);
    expect(isValidUuid("")).toBe(false);
    expect(isValidUuid(null)).toBe(false);

    expect(isValidResourceId(validUuid)).toBe(true);
    expect(isValidResourceId("suc-1")).toBe(true);
    expect(isValidResourceId("branch-2")).toBe(true);
    expect(isValidResourceId("foreign")).toBe(true);
    for (const bad of ["no-es-uuid", "123", "invalid!", "   ", "suc 1", "suc-1; DROP TABLE", 123]) {
      expect(isValidResourceId(bad)).toBe(false);
    }

    const env = process.env as Record<string, string | undefined>;
    const originalNodeEnv = env.NODE_ENV;
    env.NODE_ENV = "production";
    try {
      expect(isValidResourceId("suc-1")).toBe(false);
      expect(isValidResourceId(validUuid)).toBe(true);
    } finally {
      if (originalNodeEnv === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = originalNodeEnv;
    }
  });

  it("apiError mapea código PostgreSQL 22P02 a HTTP 400 INVALID_UUID sin reportar a Sentry", async () => {
    const current = (Sentry as unknown as { captureException?: (...args: unknown[]) => unknown }).captureException;
    const captureCalls: unknown[][] = [];
    const replacement = (...args: unknown[]) => {
      captureCalls.push(args);
      return "";
    };

    let restore: () => void = () => undefined;
    if (current && typeof (current as { mockImplementation?: unknown }).mockImplementation === "function") {
      const mocked = current as unknown as {
        mockImplementation: (fn: (...args: unknown[]) => unknown) => unknown;
        mockRestore?: () => void;
        mockClear?: () => void;
      };
      mocked.mockClear?.();
      mocked.mockImplementation(replacement);
      restore = () => {
        mocked.mockRestore?.();
      };
    } else {
      const spy = spyOn(Sentry, "captureException").mockImplementation(replacement as never);
      restore = () => spy.mockRestore();
    }

    try {
      const res = apiError({ code: "22P02", message: "invalid input syntax for type uuid" });
      const json = await res.json();
      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.ok).toBe(false);
      expect(json.code).toBe("INVALID_UUID");
      expect(captureCalls).toHaveLength(0);

      const customRes = apiError({ code: "22P02" }, "Ruta inválida.", {
        status: 400,
        code: "INVALID_PATH",
      });
      expect(customRes.status).toBe(400);
      expect((await customRes.json()).code).toBe("INVALID_PATH");
    } finally {
      restore();
    }
  });

  it("rechaza IDs malformados antes de consultar Supabase en citas, sucursales y cliente/reservas", async () => {
    const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue({
      user: { id: "u-1", email: "owner@example.com" },
      negocioId: "11111111-1111-4111-8111-111111111111",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });
    const subSpy = spyOn(guardsModule, "assertActiveSubscription").mockResolvedValue({
      id: "sub-1",
      negocio_id: "11111111-1111-4111-8111-111111111111",
      estado: "active",
      plan_nombre: "pro",
    } as never);
    const dbTrap = {
      from: () => {
        throw new Error("DB must not be consulted with invalid resource ID");
      },
    };
    const createAdminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue(dbTrap as never);
    const getAdminSpy = spyOn(supabaseAdminModule, "getAdminClient").mockReturnValue(dbTrap as never);

    try {
      const getCitasBad = await getCitasHandler(
        new NextRequest("http://localhost:3000/api/negocio/citas?sucursalId=no-es-uuid"),
      );
      expect(getCitasBad.status).toBe(400);
      expect((await getCitasBad.json()).code).toBe("INVALID_UUID");

      const patchCitaBad = await patchCitasHandler(
        new NextRequest("http://localhost:3000/api/negocio/citas", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ citaId: "no-es-uuid", nuevoEstado: "confirmada" }),
        }),
      );
      expect(patchCitaBad.status).toBe(400);
      expect((await patchCitaBad.json()).code).toBe("INVALID_UUID");

      const postCitaBad = await postCitasHandler(
        new NextRequest("http://localhost:3000/api/negocio/citas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sucursalId: "no-es-uuid",
            servicioId: "serv-1",
            profesionalId: "prof-1",
            fecha: "2098-01-01",
            hora: "10:00",
            clienteNombre: "Ana",
            clienteApellido: "Ruiz",
          }),
        }),
      );
      expect(postCitaBad.status).toBe(400);
      expect((await postCitaBad.json()).code).toBe("INVALID_UUID");

      const delSucBad = await deleteSucursalHandler(
        new NextRequest("http://localhost:3000/api/negocio/sucursales?id=no-es-uuid", { method: "DELETE" }),
      );
      expect(delSucBad.status).toBe(400);
      expect((await delSucBad.json()).code).toBe("INVALID_UUID");

      const patchSucBad = await patchSucursalHandler(
        new NextRequest("http://localhost:3000/api/negocio/sucursales", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: "no-es-uuid", nombre: "Sucursal" }),
        }),
      );
      expect(patchSucBad.status).toBe(400);
      expect((await patchSucBad.json()).code).toBe("INVALID_UUID");

      const clienteReservaBad = await postClienteReservaHandler(
        new NextRequest("http://localhost:3000/api/cliente/reservas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sucursalId: "no-es-uuid",
            servicioId: "serv-1",
            profesionalId: "prof-1",
            clienteNombre: "Ana",
            clienteApellido: "Ruiz",
            clientePhone: "+525512345678",
            fecha: "2098-01-01",
            hora: "10:00",
            aceptaPrivacidad: true,
          }),
        }),
      );
      expect(clienteReservaBad.status).toBe(400);
      expect((await clienteReservaBad.json()).code).toBe("INVALID_BOOKING_DATA");
    } finally {
      getAdminSpy.mockRestore();
      createAdminSpy.mockRestore();
      subSpy.mockRestore();
      accessSpy.mockRestore();
    }
  });

  it("rechaza con 400 INVALID_NOTES cuando notas_admin supera 1000 chars y respeta resolveRequestOrigin en suscripción", async () => {
    const env = process.env as Record<string, string | undefined>;
    const originalTrustProxy = env.TRUST_PROXY_HEADERS;
    env.TRUST_PROXY_HEADERS = "true";

    const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue({
      user: { id: "u-1", email: "owner@example.com" },
      negocioId: "neg-notes-1",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });
    const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "neg-notes-1", nombre_comercial: "Mi Negocio", slug: "mi-negocio" },
              error: null,
            }),
          }),
        }),
      }),
    } as never);
    const getAdminSpy = spyOn(supabaseAdminModule, "getAdminClient").mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        upsert: () => ({
          select: () => ({
            single: async () => ({ data: { id: "sub-manual-1" }, error: null }),
          }),
        }),
      }),
    } as never);

    try {
      const tooLongRes = await postSuscripcionHandler(
        new NextRequest("http://127.0.0.1:3000/api/negocio/suscripcion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan_nombre: "pro",
            intervalo: "mensual",
            pasarela: "manual",
            notas_admin: "x".repeat(1001),
          }),
        }),
      );
      expect(tooLongRes.status).toBe(400);
      expect((await tooLongRes.json()).code).toBe("INVALID_NOTES");

      const nonStringRes = await postSuscripcionHandler(
        new NextRequest("http://127.0.0.1:3000/api/negocio/suscripcion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan_nombre: "pro",
            intervalo: "mensual",
            pasarela: "manual",
            notas_admin: 12345,
          }),
        }),
      );
      expect(nonStringRes.status).toBe(400);
      expect((await nonStringRes.json()).code).toBe("INVALID_NOTES");

      const proxyOkRes = await postSuscripcionHandler(
        new NextRequest("http://127.0.0.1:3000/api/negocio/suscripcion", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-host": "app.agendur.com",
            "x-forwarded-proto": "https",
          },
          body: JSON.stringify({
            plan_nombre: "pro",
            intervalo: "mensual",
            pasarela: "manual",
            notas_admin: "  Pago SPEI válido  ",
            successUrl: "https://app.agendur.com/pagos?ok=1",
          }),
        }),
      );
      const proxyJson = await proxyOkRes.json();
      expect(proxyOkRes.status).toBe(200);
      expect(proxyJson.redirectUrl).toBe("https://app.agendur.com/pagos?ok=1");
    } finally {
      getAdminSpy.mockRestore();
      adminSpy.mockRestore();
      accessSpy.mockRestore();
      if (originalTrustProxy === undefined) delete env.TRUST_PROXY_HEADERS;
      else env.TRUST_PROXY_HEADERS = originalTrustProxy;
    }
  });

  it("exige teléfono E.164 en sucursal secundaria y PATCH con 400 INVALID_PHONE, y normaliza espacios", async () => {
    const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue({
      user: { id: "u-1", email: "owner@example.com" },
      negocioId: "neg-1",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });
    let insertedPhone: unknown = null;
    const getAdminSpy = spyOn(supabaseAdminModule, "getAdminClient").mockReturnValue({
      from: (table: string) => {
        if (table === "suscripciones") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "sub-1",
                    negocio_id: "neg-1",
                    estado: "active",
                    plan_nombre: "pro",
                    limite_sucursales: 3,
                    limite_profesionales: 10,
                    current_period_end: new Date(Date.now() + 86400000).toISOString(),
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "sucursales") {
          return {
            select: (_cols?: string, opts?: { head?: boolean }) => {
              if (opts?.head) {
                return {
                  eq: () => ({
                    count: 1,
                    error: null,
                    eq: () => ({ count: 1, error: null }),
                  }),
                };
              }
              return {
                eq: () => ({
                  data: [{ id: "branch-1" }],
                  error: null,
                }),
              };
            },
            insert: (payload: Record<string, unknown>) => {
              insertedPhone = payload.telefono;
              return {
                select: () => ({
                  single: async () => ({ data: { id: "branch-2", ...payload }, error: null }),
                }),
              };
            },
          };
        }
        if (table === "profesionales") {
          return {
            select: () => ({
              in: () => ({
                eq: async () => ({ count: 0, error: null }),
              }),
            }),
          };
        }
        if (table === "horarios_sucursal") {
          return {
            select: () => ({ eq: async () => ({ data: [], error: null }) }),
            insert: async () => ({ data: null, error: null }),
          };
        }
        throw new Error(`Tabla inesperada: ${table}`);
      },
    } as never);

    try {
      const badSecondaryRes = await postSucursalHandler(
        new NextRequest("http://localhost:3000/api/negocio/sucursales", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: "Sede Norte",
            direccion: "Av. Norte 200",
            ciudad: "Monterrey",
            telefono: "5512345678",
          }),
        }),
      );
      expect(badSecondaryRes.status).toBe(400);
      expect((await badSecondaryRes.json()).code).toBe("INVALID_PHONE");

      const badPatchRes = await patchSucursalHandler(
        new NextRequest("http://localhost:3000/api/negocio/sucursales", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: "branch-2", telefono: "12345" }),
        }),
      );
      expect(badPatchRes.status).toBe(400);
      expect((await badPatchRes.json()).code).toBe("INVALID_PHONE");

      const okSecondaryRes = await postSucursalHandler(
        new NextRequest("http://localhost:3000/api/negocio/sucursales", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: "Sede Norte",
            direccion: "Av. Norte 200",
            ciudad: "Monterrey",
            telefono: "+52 (55) 1234-5678",
          }),
        }),
      );
      expect(okSecondaryRes.status).toBe(201);
      expect(insertedPhone).toBe("+525512345678");
    } finally {
      getAdminSpy.mockRestore();
      accessSpy.mockRestore();
    }
  });

  it("aplica rate-limit 429 en POST /api/negocio/suscripcion y POST /api/cliente/reservas con AGENDUR_ENFORCE_RATE_LIMIT=true", async () => {
    const env = process.env as Record<string, string | undefined>;
    const origEnforce = env.AGENDUR_ENFORCE_RATE_LIMIT;
    const origStripeKey = env.STRIPE_SECRET_KEY;
    env.AGENDUR_ENFORCE_RATE_LIMIT = "true";
    env.STRIPE_SECRET_KEY = origStripeKey ?? "sk_test_ratelimit";

    const uniqueNegocioId = `neg-rl-${Date.now()}`;
    const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue({
      user: { id: "u-rl", email: "owner@example.com" },
      negocioId: uniqueNegocioId,
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });
    const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: uniqueNegocioId, nombre_comercial: "Negocio RL", slug: "negocio-rl" },
              error: null,
            }),
          }),
        }),
      }),
    } as never);
    const getAdminSpy = spyOn(supabaseAdminModule, "getAdminClient").mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "sub-rl", customer_external_id: "cus_rl" },
              error: null,
            }),
          }),
        }),
      }),
    } as never);
    const stripe = getStripeClient();
    const stripeSpy = spyOn(stripe.checkout.sessions, "create").mockResolvedValue({
      id: "cs_rl_1",
      url: "https://checkout.stripe.com/c/pay/cs_rl_1",
    } as never);

    try {
      for (let i = 0; i < 5; i += 1) {
        const res = await postSuscripcionHandler(
          new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.240" },
            body: JSON.stringify({ plan_nombre: "pro", intervalo: "mensual", pasarela: "stripe" }),
          }),
        );
        expect(res.status).toBe(200);
      }

      const sub429 = await postSuscripcionHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.240" },
          body: JSON.stringify({ plan_nombre: "pro", intervalo: "mensual", pasarela: "stripe" }),
        }),
      );
      expect(sub429.status).toBe(429);
      expect(Number(sub429.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
      expect(sub429.headers.get("X-RateLimit-Limit")).toBe("5");
      expect(sub429.headers.get("X-RateLimit-Remaining")).toBe("0");

      const bookingIp = `198.51.100.${(Date.now() % 200) + 10}`;
      for (let i = 0; i < 20; i += 1) {
        const res = await postClienteReservaHandler(
          new NextRequest("http://localhost:3000/api/cliente/reservas", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": bookingIp },
            body: JSON.stringify({}),
          }),
        );
        expect(res.status).toBe(400);
      }

      const booking429 = await postClienteReservaHandler(
        new NextRequest("http://localhost:3000/api/cliente/reservas", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-real-ip": bookingIp },
          body: JSON.stringify({}),
        }),
      );
      expect(booking429.status).toBe(429);
      expect((await booking429.json()).code).toBe("RATE_LIMITED");
      expect(Number(booking429.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
      expect(booking429.headers.get("X-RateLimit-Limit")).toBe("20");
      expect(booking429.headers.get("X-RateLimit-Remaining")).toBe("0");
    } finally {
      stripeSpy.mockRestore();
      getAdminSpy.mockRestore();
      adminSpy.mockRestore();
      accessSpy.mockRestore();
      if (origEnforce === undefined) delete env.AGENDUR_ENFORCE_RATE_LIMIT;
      else env.AGENDUR_ENFORCE_RATE_LIMIT = origEnforce;
      if (origStripeKey === undefined) delete env.STRIPE_SECRET_KEY;
      else env.STRIPE_SECRET_KEY = origStripeKey;
    }
  });
});
