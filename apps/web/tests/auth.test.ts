/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase fluent-client test doubles intentionally mirror dynamic SDK chains. */
import { describe, it, expect, spyOn } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { POST as registerHandler } from "@/app/api/auth/register/route";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { GET as meHandler } from "@/app/api/auth/me/route";
import { POST as logoutHandler } from "@/app/api/auth/logout/route";
import { GET as callbackHandler } from "@/app/api/auth/callback/route";
import { DELETE as deleteAccountHandler } from "@/app/api/auth/account/route";
import { POST as switchBusinessHandler } from "@/app/api/auth/business/route";
import { PUT as updateProfileHandler } from "@/app/api/auth/profile/route";
import * as nextHeaders from "next/headers";
import * as supabaseServer from "@/lib/supabase/server";
import * as supabaseAdmin from "@/lib/supabase/admin";
import * as ssr from "@supabase/ssr";
import { getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import {
  assertTrustedOrigin,
  isTrustedOrigin,
  resolveRequestOrigin,
} from "@/lib/security/origin";
import { validateRegisterStep3 } from "@/lib/utils/register-validation";
import TurnstileWidget from "@/components/security/TurnstileWidget";
import { resolveNegocioAccess } from "@/lib/auth/negocio-access";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

describe("Auth Route Handlers - Validaciones y Manejo de Errores", () => {
  describe("POST /api/auth/register", () => {
    const validRegistration = {
      email: "admin@example.com",
      password: "una-clave-segura-123",
      confirmarPassword: "una-clave-segura-123",
      nombres: "Ana",
      apellidos: "López",
      nombreComercial: "Mi Negocio",
      giroComercial: "Barbería",
      telefono: "+52 55 1234 5678",
      rol: "Dueño",
      sucursales: "2–3",
      ciudad: "Ciudad de México",
      aceptaTerminos: true,
      aceptaPrivacidad: true,
      termsVersionAccepted: "v1",
      privacyVersionAccepted: "v2",
    };

    const registrationRequest = (body: Record<string, unknown>) =>
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

    it("exige identidad, confirmación de contraseña y ambos consentimientos", async () => {
      const cases = [
        [{ nombres: " " }, "nombres"],
        [{ apellidos: " " }, "apellidos"],
        [{ telefono: "5512345678" }, "teléfono internacional"],
        [{ rol: "Administrador global" }, "rol de registro"],
        [{ sucursales: "muchas" }, "sucursales"],
        [{ ciudad: " " }, "ciudad"],
        [{ password: "12345678901", confirmarPassword: "12345678901" }, "12 caracteres"],
        [{ confirmarPassword: "otra-clave-segura-123" }, "coinciden"],
        [{ aceptaTerminos: false }, "Términos"],
        [{ aceptaPrivacidad: false }, "Privacidad"],
      ] as const;

      for (const [change, message] of cases) {
        const response = await registerHandler(registrationRequest({ ...validRegistration, ...change }));
        expect(response.status).toBe(400);
        expect((await response.json()).error).toContain(message);
      }
    });

    it("crea perfil, dos consentimientos y negocio sin sucursal ficticia", async () => {
      const keys = [
        "NEXT_PUBLIC_TERMS_URL", "NEXT_PUBLIC_TERMS_VERSION",
        "NEXT_PUBLIC_PRIVACY_URL", "NEXT_PUBLIC_PRIVACY_VERSION",
      ] as const;
      const previous = keys.map((key) => process.env[key]);
      process.env.NEXT_PUBLIC_TERMS_URL = "https://example.test/terms/v1";
      process.env.NEXT_PUBLIC_TERMS_VERSION = "v1";
      process.env.NEXT_PUBLIC_PRIVACY_URL = "https://example.test/privacy/v2";
      process.env.NEXT_PUBLIC_PRIVACY_VERSION = "v2";

      const inserts: Array<{ table: string; rows: unknown }> = [];
      let callbackUrl = "";
      let signUpCalls = 0;
      let subscriptionFails = false;
      let provisioningFails: "perfiles_usuario" | "consentimientos_usuario" | null = null;
      let businessCleanupFails = false;
      let deleteCalls = 0;
      const cleanupOrder: string[] = [];
      let obfuscated = false;
      let existingUnconfirmed = false;
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          signUp: async ({ options }: { options: { emailRedirectTo: string; data: { registration_nonce: string } } }) => {
            signUpCalls++;
            callbackUrl = options.emailRedirectTo;
            return { data: { user: { id: "user-1", email: "admin@example.com", user_metadata: existingUnconfirmed ? {} : { registration_nonce: options.data?.registration_nonce }, identities: obfuscated ? [] : [{ provider: "email", user_id: "user-1" }] }, session: null }, error: null };
          },
        },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);
      const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockImplementation(() => ({
        auth: { admin: { deleteUser: async () => { cleanupOrder.push("auth"); deleteCalls++; return { error: null }; } } },
        from: (table: string) => ({
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
          }),
          insert: (rows: unknown) => {
            inserts.push({ table, rows });
            if (table === provisioningFails) return Promise.resolve({ error: { message: "provisioning failed" } });
            if (table === "suscripciones" && subscriptionFails) {
              return Promise.resolve({ error: { message: "trial failed" } });
            }
            return table === "negocios"
              ? { select: () => ({ single: async () => ({ data: { id: "negocio-1", nombre_comercial: "Mi Negocio", slug: "mi-negocio", giro_comercial: "Barbería" }, error: null }) }) }
              : Promise.resolve({ error: null });
          },
          delete: () => ({
            eq: () => ({
              eq: async () => {
                cleanupOrder.push("negocio");
                return { error: businessCleanupFails ? { message: "cleanup failed" } : null };
              },
            }),
          }),
        }),
      }) as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>);

      try {
        const staleDocument = await registerHandler(registrationRequest({
          ...validRegistration,
          privacyVersionAccepted: "v1",
        }));
        expect(staleDocument.status).toBe(409);
        expect(signUpCalls).toBe(0);

        obfuscated = true;
        const existingAccount = await registerHandler(registrationRequest(validRegistration));
        expect(existingAccount.status).toBe(400);
        expect(deleteCalls).toBe(0);
        obfuscated = false;

        existingUnconfirmed = true;
        const existingUnconfirmedAccount = await registerHandler(registrationRequest(validRegistration));
        expect(existingUnconfirmedAccount.status).toBe(400);
        expect(deleteCalls).toBe(0);
        expect(inserts).toHaveLength(0);
        existingUnconfirmed = false;

        const response = await registerHandler(registrationRequest(validRegistration));
        expect(response.status).toBe(201);
        const data = await response.json();
        expect(data.onboardingStatus).toBe("required");
        expect(data.needsEmailConfirmation).toBe(true);
        expect(inserts.map((entry) => entry.table)).toEqual([
          "perfiles_usuario", "consentimientos_usuario", "negocios", "suscripciones",
        ]);
        expect(inserts[0].rows).toEqual({
          usuario_id: "user-1",
          nombres: "Ana",
          apellidos: "López",
          telefono: "+525512345678",
        });
        expect(inserts[1].rows).toEqual([
          { usuario_id: "user-1", documento: "terminos_servicio", version: "v1" },
          { usuario_id: "user-1", documento: "aviso_privacidad", version: "v2" },
        ]);
        expect(inserts[2].rows).toMatchObject({
          ciudad: "Ciudad de México",
          sucursales_estimadas: "2–3",
        });
        expect(inserts[3].rows).toMatchObject({
          plan_nombre: "pro",
          estado: "trialing",
          limite_sucursales: 3,
          limite_profesionales: 10,
          pasarela: "manual",
        });
        expect(callbackUrl).toBe("http://localhost:3000/api/auth/callback");
        expect(signUpCalls).toBe(3);

        for (const table of ["perfiles_usuario", "consentimientos_usuario"] as const) {
          provisioningFails = table;
          const before = inserts.length;
          const previousDeletes = deleteCalls;
          cleanupOrder.length = 0;
          const failed = await registerHandler(registrationRequest(validRegistration));
          expect(failed.status).toBe(500);
          expect(await failed.json()).toEqual({ success: false, ok: false,
            error: "No se pudo completar el registro. Por favor intenta de nuevo." });
          expect(inserts.slice(before).map(entry => entry.table)).toEqual(table === "perfiles_usuario"
            ? ["perfiles_usuario"] : ["perfiles_usuario", "consentimientos_usuario"]);
          expect(cleanupOrder).toEqual(["auth"]);
          expect(deleteCalls).toBe(previousDeletes + 1);
        }
        provisioningFails = null;
        deleteCalls = 0;
        cleanupOrder.length = 0;

        subscriptionFails = true;
        const failedTrial = await registerHandler(registrationRequest(validRegistration));
        expect(failedTrial.status).toBe(500);
        expect(deleteCalls).toBe(1);

        subscriptionFails = false;
        keys.forEach((key) => delete process.env[key]);
        const fallbackLegal = await registerHandler(registrationRequest({
          ...validRegistration,
          termsVersionAccepted: "v1",
          privacyVersionAccepted: "v1",
        }));
        expect(fallbackLegal.status).toBe(201);
        expect(cleanupOrder).toEqual(["negocio", "auth"]);

        cleanupOrder.length = 0;
        businessCleanupFails = true;
        subscriptionFails = true;
        const failedCleanup = await registerHandler(registrationRequest({ ...validRegistration, privacyVersionAccepted: "v1" }));
        expect(failedCleanup.status).toBe(500);
        expect(cleanupOrder).toEqual(["negocio"]);
        expect(deleteCalls).toBe(1);
      } finally {
        adminSpy.mockRestore();
        serverSpy.mockRestore();
        keys.forEach((key, index) => {
          if (previous[index] === undefined) delete process.env[key];
          else process.env[key] = previous[index];
        });
      }
    });
    it("debería retornar 400 si el email es inválido o no existe", async () => {
      const request = new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "email-invalido",
          password: "password123",
          nombreComercial: "Mi Negocio",
          giroComercial: "Barbería",
        }),
      });

      const response = await registerHandler(request);
      expect(response.status).toBe(400);

      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error).toContain("correo electrónico válido");
    });

    it("debería retornar 400 si la contraseña tiene menos de 12 caracteres", async () => {
      const request = new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "test@example.com",
          password: "123",
          nombreComercial: "Mi Negocio",
          giroComercial: "Barbería",
        }),
      });

      const response = await registerHandler(request);
      expect(response.status).toBe(400);

      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error).toContain("al menos 12 caracteres");
    });

    it("debería retornar 400 si falta el nombre comercial", async () => {
      const request = new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "test@example.com",
          password: "password123456",
          nombreComercial: "",
          giroComercial: "Barbería",
        }),
      });

      const response = await registerHandler(request);
      expect(response.status).toBe(400);

      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error).toContain("nombre comercial");
    });

    it("debería retornar 400 si falta el giro comercial", async () => {
      const request = new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "test@example.com",
          password: "password123456",
          nombreComercial: "Mi Negocio",
          giroComercial: "",
        }),
      });

      const response = await registerHandler(request);
      expect(response.status).toBe(400);

      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error).toContain("giro comercial");
    });
  });

  describe("POST /api/auth/login", () => {
    it("debería retornar 400 si faltan credenciales (email o password)", async () => {
      const request = new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "test@example.com",
          // password omitido
        }),
      });

      const response = await loginHandler(request);
      expect(response.status).toBe(400);

      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error).toContain("obligatorios");

      // Cuerpo malformado y tipos no-string: 400, no 500 con captura en Sentry.
      const malformado = await loginHandler(new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "no-es-json",
      }));
      expect(malformado.status).toBe(400);

      const noString = await loginHandler(new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: { $ne: null }, password: 123 }),
      }));
      expect(noString.status).toBe(400);
    });

    it("debería retornar respuesta formateada con apiError cuando ocurre un error inesperado", async () => {
      const spy = spyOn(supabaseServer, "createClient").mockRejectedValue(
        new Error("Database connection failure"),
      );

      try {
        const request = new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "test@example.com",
            password: "validpassword123",
          }),
        });

        const response = await loginHandler(request);
        expect(response.status).toBe(500);

        const json = await response.json();
        expect(json.success).toBe(false);
        expect(json.ok).toBe(false);
        expect(json.error).toBeDefined();
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe("GET /api/auth/me", () => {
    it("debería retornar 401 si no hay usuario autenticado en la sesión", async () => {
      const response = await meHandler();
      // Sin cookies de sesión válidas en test, debe responder 401
      expect(response.status).toBe(401);

      const json = await response.json();
      expect(json.success).toBe(false);
    });
  });

  describe("POST /api/auth/logout", () => {
    it("debería procesar la solicitud de cierre de sesión y expirar agendur_business", async () => {
      const deletedCookies: string[] = [];
      const spyHeaders = spyOn(nextHeaders, "cookies").mockResolvedValue({
        getAll: () => [
          { name: "sb-access-token", value: "tok" },
          { name: "agendur_business", value: "negocio-1" },
        ],
        delete: (name: string) => {
          deletedCookies.push(name);
        },
      } as unknown as Awaited<ReturnType<typeof nextHeaders.cookies>>);

      try {
        const response = await logoutHandler();
        expect(response.status).toBe(200);

        const json = await response.json();
        expect(json.success).toBe(true);
        expect(deletedCookies).toContain("agendur_business");

        const businessCookie = response.cookies.get("agendur_business");
        expect(businessCookie).toBeDefined();
        expect(businessCookie?.value).toBe("");
        expect(businessCookie?.maxAge).toBe(0);
      } finally {
        spyHeaders.mockRestore();
      }
    });
  });

  describe("GET /api/auth/callback", () => {
    it("debería redirigir a /login?error=auth-code-error si no se proporciona el código de verificación", async () => {
      const request = new Request("http://localhost:3000/api/auth/callback");
      const response = await callbackHandler(request);

      expect([302, 307, 308]).toContain(response.status);
      const location = response.headers.get("location");
      expect(location).toContain("/login?error=auth-code-error");
    });

    it("debería redirigir a /login?error=auth-code-error si el código es inválido o no existe en Supabase", async () => {
      const spy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          exchangeCodeForSession: async () => ({ error: new Error("invalid grant") }),
        },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);

      try {
        const request = new Request(
          "http://localhost:3000/api/auth/callback?code=codigo_falso_invalido",
        );
        const response = await callbackHandler(request);

        expect([302, 307, 308]).toContain(response.status);
        const location = response.headers.get("location");
        expect(location).toContain("/login?error=auth-code-error");
      } finally {
        spy.mockRestore();
      }
    });

    it("debería redirigir de forma segura sin aceptar open redirect malicious", async () => {
      // Si un atacante intenta enviar next con URL externa o //malicious.com
      const request = new Request(
        "http://localhost:3000/api/auth/callback?next=https://malicious.com",
      );
      const response = await callbackHandler(request);

      expect([302, 307, 308]).toContain(response.status);
      const location = response.headers.get("location");
      // Debe ir a /login con error de código y NO a la URL externa maliciosa
      expect(location).not.toContain("https://malicious.com");
      expect(location).toContain("/login?error=auth-code-error");
    });

    it("no debe utilizar x-forwarded-host, debe expirar agendur_business y rechazar /\\evil.com", async () => {
      const spy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          exchangeCodeForSession: async () => ({ error: null }),
        },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);

      try {
        const request = new Request(
          "http://localhost:3000/api/auth/callback?code=valid_code&next=/agendas",
          {
            headers: {
              "x-forwarded-host": "evil-attacker.com",
            },
          },
        );

        const response = await callbackHandler(request);

        expect([302, 307, 308]).toContain(response.status);
        const location = response.headers.get("location");
        expect(location).toBe("http://localhost:3000/agendas");
        expect(location).not.toContain("evil-attacker.com");

        const businessCookie = response.cookies.get("agendur_business");
        expect(businessCookie).toBeDefined();
        expect(businessCookie?.value).toBe("");
        expect(businessCookie?.maxAge).toBe(0);

        const backslashRedirect = await callbackHandler(
          new Request(
            "http://localhost:3000/api/auth/callback?code=valid_code&next=/\\evil.com",
          ),
        );
        expect(backslashRedirect.headers.get("location")).toBe(
          "http://localhost:3000/dashboard",
        );
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe("Rate Limit - getClientIp precedence", () => {
    it("debería priorizar cf-connecting-ip sólo cuando TRUST_CF_HEADERS === 'true'", () => {
      const prevTrust = process.env.TRUST_CF_HEADERS;
      const request = new Request("http://localhost:3000", {
        headers: {
          "cf-connecting-ip": "203.0.113.1",
          "x-real-ip": "198.51.100.2",
          "x-forwarded-for": "192.0.2.3, 10.0.0.1",
        },
      });
      try {
        delete process.env.TRUST_CF_HEADERS;
        expect(getClientIp(request)).toBe("198.51.100.2");

        process.env.TRUST_CF_HEADERS = "true";
        expect(getClientIp(request)).toBe("203.0.113.1");
      } finally {
        if (prevTrust === undefined) delete process.env.TRUST_CF_HEADERS;
        else process.env.TRUST_CF_HEADERS = prevTrust;
      }
    });

    it("debería priorizar x-real-ip sobre x-forwarded-for", () => {
      const request = new Request("http://localhost:3000", {
        headers: {
          "x-real-ip": "198.51.100.2",
          "x-forwarded-for": "192.0.2.3, 10.0.0.1",
        },
      });
      expect(getClientIp(request)).toBe("198.51.100.2");
    });

    it("debería usar la primera IP de x-forwarded-for si no hay headers más confiables", () => {
      const request = new Request("http://localhost:3000", {
        headers: {
          "x-forwarded-for": "192.0.2.3, 10.0.0.1",
        },
      });
      expect(getClientIp(request)).toBe("192.0.2.3");
    });
  });

  describe("Proxy Middleware - Protección de rutas y gestión de cookies", () => {
    type CookieSetAllFn = (
      cookiesToSet: Array<{
        name: string;
        value: string;
        options?: { maxAge?: number; [key: string]: unknown };
      }>,
    ) => void;

    it("debería limpiar cookies huérfanas en redirectResponse al intentar acceder a ruta protegida sin sesión", async () => {
      const request = new NextRequest("http://localhost:3000/dashboard", {
        headers: {
          cookie: "sb-access-token=invalid-token; auth-user=old-val",
        },
      });

      const response = await proxy(request);
      expect([302, 307, 308]).toContain(response.status);
      expect(response.headers.get("location")).toContain("/login?redirectTo=%2Fdashboard");

      const cookies = response.cookies.getAll();
      const sbCookie = cookies.find((c) => c.name === "sb-access-token");
      expect(sbCookie).toBeDefined();
      expect(sbCookie?.value).toBe("");
    });

    it("debería redirigir /onboarding a login antes de servir HTML cuando no hay sesión", async () => {
      const request = new NextRequest("http://localhost:3000/onboarding");

      const response = await proxy(request);
      expect([302, 307, 308]).toContain(response.status);
      expect(response.headers.get("location")).toContain(
        "/login?redirectTo=%2Fonboarding",
      );
    });

    it("debería propagar cookies acumuladas en response a redirectResponse al acceder a ruta de autenticación con sesión activa", async () => {
      let registeredSetAll: CookieSetAllFn | null = null;
      const spy = spyOn(ssr, "createServerClient").mockImplementation((_url: any, _key: any, options: any) => {
        if ("setAll" in options.cookies && typeof options.cookies.setAll === "function") {
          registeredSetAll = options.cookies.setAll as CookieSetAllFn;
        }
        return {
          auth: {
            getUser: async () => {
              registeredSetAll?.([
                { name: "sb-refreshed-token", value: "new-token-abc", options: { maxAge: 3600 } },
              ]);
              return {
                data: { user: { id: "user-123", email: "user@test.com" } },
                error: null,
              };
            },
          },
        } as unknown as ReturnType<typeof ssr.createServerClient>;
      });

      try {
        const request = new NextRequest("http://localhost:3000/login");
        const response = await proxy(request);

        expect([302, 307, 308]).toContain(response.status);
        expect(response.headers.get("location")).toContain("/dashboard");

        const cookies = response.cookies.getAll();
        const refreshed = cookies.find((c) => c.name === "sb-refreshed-token");
        expect(refreshed).toBeDefined();
        expect(refreshed?.value).toBe("new-token-abc");
      } finally {
        spy.mockRestore();
      }
    });

    it("debería respetar maxAge efímero (< 7 días) en setAll de proxy", async () => {
      let registeredSetAll: CookieSetAllFn | null = null;
      const spy = spyOn(ssr, "createServerClient").mockImplementation((_url: any, _key: any, options: any) => {
        if ("setAll" in options.cookies && typeof options.cookies.setAll === "function") {
          registeredSetAll = options.cookies.setAll as CookieSetAllFn;
        }
        return {
          auth: {
            getUser: async () => {
              registeredSetAll?.([
                { name: "pkce-verifier", value: "verifier-123", options: { maxAge: 300 } },
                { name: "session-token", value: "session-123", options: { maxAge: 9999999 } },
              ]);
              return { data: { user: null }, error: null };
            },
          },
        } as unknown as ReturnType<typeof ssr.createServerClient>;
      });

      try {
        const request = new NextRequest("http://localhost:3000/public");
        const response = await proxy(request);
        const cookies = response.cookies.getAll();

        const pkceCookie = cookies.find((c) => c.name === "pkce-verifier");
        expect(pkceCookie).toBeDefined();
        expect(pkceCookie?.maxAge).toBe(300);

        const sessionCookie = cookies.find((c) => c.name === "session-token");
        expect(sessionCookie).toBeDefined();
        expect(sessionCookie?.maxAge).toBe(7 * 24 * 60 * 60);
      } finally {
        spy.mockRestore();
      }
    });

    it("debería respetar maxAge efímero (< 7 días) en setAll de lib/supabase/server.ts", async () => {
      const storedCookies: Record<string, { value: string; options?: { maxAge?: number } }> = {};
      const spyHeaders = spyOn(nextHeaders, "cookies").mockResolvedValue({
        getAll: () => [],
        set: (name: string, value: string, options?: { maxAge?: number }) => {
          storedCookies[name] = { value, options };
        },
      } as unknown as Awaited<ReturnType<typeof nextHeaders.cookies>>);

      let registeredSetAll: CookieSetAllFn | null = null;
      const spySsr = spyOn(ssr, "createServerClient").mockImplementation((_url: any, _key: any, options: any) => {
        if ("setAll" in options.cookies && typeof options.cookies.setAll === "function") {
          registeredSetAll = options.cookies.setAll as CookieSetAllFn;
        }
        return {} as unknown as ReturnType<typeof ssr.createServerClient>;
      });

      try {
        await supabaseServer.createClient();
        expect(registeredSetAll).toBeDefined();

        if (registeredSetAll) {
          (registeredSetAll as CookieSetAllFn)([
            { name: "pkce-token", value: "tok-123", options: { maxAge: 120 } },
            { name: "rolling-token", value: "tok-456", options: { maxAge: 9999999 } },
          ]);
        }

        expect(storedCookies["pkce-token"]?.options?.maxAge).toBe(120);
        expect(storedCookies["rolling-token"]?.options?.maxAge).toBe(7 * 24 * 60 * 60);
      } finally {
        spyHeaders.mockRestore();
        spySsr.mockRestore();
      }
    });

    it("debería redirigir a /login en /personal, /configuracion, /pagos y /reportes sin sesión", async () => {
      const spy = spyOn(ssr, "createServerClient").mockReturnValue({
        auth: {
          getUser: async () => ({ data: { user: null }, error: null }),
        },
      } as unknown as ReturnType<typeof ssr.createServerClient>);

      try {
        for (const ruta of ["/personal", "/configuracion", "/pagos", "/reportes"]) {
          const response = await proxy(new NextRequest(`http://localhost:3000${ruta}`));
          expect([302, 307, 308]).toContain(response.status);
          expect(response.headers.get("location")).toContain(
            `/login?redirectTo=${encodeURIComponent(ruta)}`,
          );
        }
      } finally {
        spy.mockRestore();
      }
    });

    it("debería fallar cerrado en rutas protegidas cuando faltan variables Supabase en producción", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevNodeEnv = env.NODE_ENV;
      const prevUrl = env.NEXT_PUBLIC_SUPABASE_URL;
      const prevKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      env.NODE_ENV = "production";
      delete env.NEXT_PUBLIC_SUPABASE_URL;
      delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      try {
        const protectedRes = await proxy(new NextRequest("http://localhost:3000/pagos"));
        expect([302, 307, 308]).toContain(protectedRes.status);
        expect(protectedRes.headers.get("location")).toContain("/login?redirectTo=%2Fpagos");

        const publicRes = await proxy(new NextRequest("http://localhost:3000/"));
        expect(publicRes.status).toBe(200);
      } finally {
        if (prevNodeEnv === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = prevNodeEnv;
        if (prevUrl === undefined) delete env.NEXT_PUBLIC_SUPABASE_URL;
        else env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
        if (prevKey === undefined) delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        else env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
      }
    });
  });

  describe("Turnstile - Fail-closed en producción y aislamiento cliente/servidor", () => {
    it("verifyTurnstileToken debe fallar cerrado en NODE_ENV=production sin secret key", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevNodeEnv = env.NODE_ENV;
      const prevSecret = env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
      const originalFetch = globalThis.fetch;
      let fetchCalls = 0;

      env.NODE_ENV = "production";
      delete env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
      globalThis.fetch = (async () => {
        fetchCalls++;
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }) as unknown as typeof fetch;

      try {
        const res = await verifyTurnstileToken("dummy-token", "203.0.113.10");
        expect(res.success).toBe(false);
        expect(res.error).toContain("no disponible");
        expect(fetchCalls).toBe(0);
      } finally {
        globalThis.fetch = originalFetch;
        if (prevNodeEnv === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = prevNodeEnv;
        if (prevSecret === undefined) delete env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
        else env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
      }
    });

    it("verifyTurnstileToken debe adjuntar AbortSignal.timeout al fetch hacia siteverify", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevNodeEnv = env.NODE_ENV;
      const prevSecret = env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
      const originalFetch = globalThis.fetch;
      let capturedSignal: AbortSignal | undefined;

      env.NODE_ENV = "production";
      env.CLOUDFLARE_TURNSTILE_SECRET_KEY = "real-secret-key";
      globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
        capturedSignal = init?.signal ?? undefined;
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }) as unknown as typeof fetch;

      try {
        const res = await verifyTurnstileToken("valid-token", "203.0.113.10");
        expect(res).toEqual({ success: true });
        expect(capturedSignal).toBeDefined();
        expect(capturedSignal).toBeInstanceOf(AbortSignal);
      } finally {
        globalThis.fetch = originalFetch;
        if (prevNodeEnv === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = prevNodeEnv;
        if (prevSecret === undefined) delete env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
        else env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
      }
    });

    it("POST /api/auth/register falla cerrado en producción cuando falta secret key y TurnstileWidget muestra alerta accesible", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevNodeEnv = env.NODE_ENV;
      const prevSecret = env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
      const prevSiteKey = env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY;

      env.NODE_ENV = "production";
      delete env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
      delete env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY;

      try {
        const widgetHtml = renderToStaticMarkup(
          React.createElement(TurnstileWidget, { onVerify: () => {} }),
        );
        expect(widgetHtml).toContain('role="alert"');
        expect(widgetHtml).toContain("Configuración anti-spam no disponible");

        const regResponse = await registerHandler(
          new Request("http://localhost:3000/api/auth/register", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-real-ip": "198.51.100.201",
            },
            body: JSON.stringify({ turnstileToken: "bypass-attempt" }),
          }),
        );
        expect(regResponse.status).toBe(503);
        const regJson = await regResponse.json();
        expect(regJson.success).toBe(false);
        expect(regJson.error).toContain("no disponible");
      } finally {
        if (prevNodeEnv === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = prevNodeEnv;
        if (prevSecret === undefined) delete env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
        else env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
        if (prevSiteKey === undefined) delete env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY;
        else env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY = prevSiteKey;
      }
    });
  });

  describe("resolveNegocioAccess - Fallback seguro de cookie agendur_business", () => {
    it("hace fallback al primer negocio accesible si agendur_business apunta a un negocio obsoleto", async () => {
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({
            data: { user: { id: "user-1", email: "owner@example.com" } },
            error: null,
          }),
        },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);

      const cookiesSpy = spyOn(nextHeaders, "cookies").mockResolvedValue({
        get: (name: string) =>
          name === "agendur_business" ? { name, value: "stale-other-business" } : undefined,
      } as unknown as Awaited<ReturnType<typeof nextHeaders.cookies>>);

      const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockReturnValue({
        from: (table: string) => {
          const query = {
            select() { return query; },
            eq() { return query; },
            is() { return query; },
            order() { return query; },
            in() { return query; },
            then(resolve: (value: unknown) => unknown) {
              const data = table === "negocios"
                ? [{ id: "negocio-propio", nombre_comercial: "Mi Negocio" }]
                : [];
              return Promise.resolve({ data, error: null }).then(resolve);
            },
          };
          return query;
        },
      } as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>);

      try {
        const access = await resolveNegocioAccess();
        expect(access.negocioId).toBe("negocio-propio");
        expect(access.role).toBe("owner");
      } finally {
        adminSpy.mockRestore();
        cookiesSpy.mockRestore();
        serverSpy.mockRestore();
      }
    });
  });

  describe("MEJ-01: Integración de Rate Limit (429) y Turnstile (400/503) en Route Handlers", () => {
    it("POST /api/auth/register rechaza Turnstile ausente/inválido (400), falla de siteverify (503) y exceso de intentos (429)", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevRate = env.AGENDUR_ENFORCE_RATE_LIMIT;
      const prevTurnstile = env.AGENDUR_ENFORCE_TURNSTILE;
      const prevSecret = env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
      const originalFetch = globalThis.fetch;

      env.AGENDUR_ENFORCE_RATE_LIMIT = "true";
      env.AGENDUR_ENFORCE_TURNSTILE = "true";
      env.CLOUDFLARE_TURNSTILE_SECRET_KEY = "test-secret";

      try {
        const missingToken = await registerHandler(
          new Request("http://localhost:3000/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.231" },
            body: JSON.stringify({ email: "a@example.com" }),
          }),
        );
        expect(missingToken.status).toBe(400);
        expect((await missingToken.json()).error).toContain("anti-spam");

        globalThis.fetch = (async () =>
          new Response(
            JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          )) as unknown as typeof fetch;

        const invalidToken = await registerHandler(
          new Request("http://localhost:3000/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.232" },
            body: JSON.stringify({ turnstileToken: "bad-token" }),
          }),
        );
        expect(invalidToken.status).toBe(400);
        expect((await invalidToken.json()).error).toContain("invalid-input-response");

        globalThis.fetch = (async () =>
          new Response("upstream error", { status: 500 })) as unknown as typeof fetch;

        const unavailable = await registerHandler(
          new Request("http://localhost:3000/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.233" },
            body: JSON.stringify({ turnstileToken: "ok-token" }),
          }),
        );
        expect(unavailable.status).toBe(503);
        expect((await unavailable.json()).error).toContain("comunicarse");

        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })) as unknown as typeof fetch;

        for (let i = 0; i < 5; i++) {
          const allowed = await registerHandler(
            new Request("http://localhost:3000/api/auth/register", {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.234" },
              body: JSON.stringify({ turnstileToken: "ok-token" }),
            }),
          );
          expect(allowed.status).toBe(400);
        }

        const limited = await registerHandler(
          new Request("http://localhost:3000/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.234" },
            body: JSON.stringify({ turnstileToken: "ok-token" }),
          }),
        );
        expect(limited.status).toBe(429);
        expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
        expect(limited.headers.get("X-RateLimit-Limit")).toBe("5");
        expect(limited.headers.get("X-RateLimit-Remaining")).toBe("0");
      } finally {
        globalThis.fetch = originalFetch;
        if (prevRate === undefined) delete env.AGENDUR_ENFORCE_RATE_LIMIT;
        else env.AGENDUR_ENFORCE_RATE_LIMIT = prevRate;
        if (prevTurnstile === undefined) delete env.AGENDUR_ENFORCE_TURNSTILE;
        else env.AGENDUR_ENFORCE_TURNSTILE = prevTurnstile;
        if (prevSecret === undefined) delete env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
        else env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
      }
    });

    it("POST /api/auth/login responde 429 al superar 10 intentos desde la misma IP", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevRate = env.AGENDUR_ENFORCE_RATE_LIMIT;
      env.AGENDUR_ENFORCE_RATE_LIMIT = "true";

      try {
        for (let i = 0; i < 10; i++) {
          const res = await loginHandler(
            new Request("http://localhost:3000/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.235" },
              body: JSON.stringify({ email: "", password: "" }),
            }),
          );
          expect(res.status).toBe(400);
        }

        const blocked = await loginHandler(
          new Request("http://localhost:3000/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.235" },
            body: JSON.stringify({ email: "", password: "" }),
          }),
        );
        expect(blocked.status).toBe(429);
        expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
        expect(blocked.headers.get("X-RateLimit-Limit")).toBe("10");
        expect(blocked.headers.get("X-RateLimit-Remaining")).toBe("0");
      } finally {
        if (prevRate === undefined) delete env.AGENDUR_ENFORCE_RATE_LIMIT;
        else env.AGENDUR_ENFORCE_RATE_LIMIT = prevRate;
      }
    });

    it("DELETE /api/auth/account responde 429 RATE_LIMITED al superar 3 intentos", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevRate = env.AGENDUR_ENFORCE_RATE_LIMIT;
      env.AGENDUR_ENFORCE_RATE_LIMIT = "true";
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: { getUser: async () => ({ data: { user: null }, error: null }) },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);

      try {
        for (let i = 0; i < 3; i++) {
          const res = await deleteAccountHandler(
            new Request("http://localhost:3000/api/auth/account", {
              method: "DELETE",
              headers: {
                "Content-Type": "application/json",
                origin: "http://localhost:3000",
                "x-real-ip": "198.51.100.236",
              },
              body: JSON.stringify({ email: "owner@example.com" }),
            }),
          );
          expect(res.status).toBe(401);
        }

        const blocked = await deleteAccountHandler(
          new Request("http://localhost:3000/api/auth/account", {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              origin: "http://localhost:3000",
              "x-real-ip": "198.51.100.236",
            },
            body: JSON.stringify({ email: "owner@example.com" }),
          }),
        );
        expect(blocked.status).toBe(429);
        expect((await blocked.json()).code).toBe("RATE_LIMITED");
      } finally {
        serverSpy.mockRestore();
        if (prevRate === undefined) delete env.AGENDUR_ENFORCE_RATE_LIMIT;
        else env.AGENDUR_ENFORCE_RATE_LIMIT = prevRate;
      }
    });

    it("validateRegisterStep3 exige turnstileToken cuando AGENDUR_ENFORCE_TURNSTILE === 'true'", () => {
      const env = process.env as Record<string, string | undefined>;
      const prevTurnstile = env.AGENDUR_ENFORCE_TURNSTILE;
      const baseInput = {
        nombreComercial: "Barbería Centro",
        giroComercial: "Barbería",
        otroGiro: "",
        ciudad: "Monterrey",
      };

      try {
        delete env.AGENDUR_ENFORCE_TURNSTILE;
        expect(validateRegisterStep3({ ...baseInput, turnstileToken: null }).isValid).toBe(true);

        env.AGENDUR_ENFORCE_TURNSTILE = "true";
        const missing = validateRegisterStep3({ ...baseInput, turnstileToken: null });
        expect(missing.isValid).toBe(false);
        expect(missing.errors.turnstileToken).toContain("anti-spam");

        const valid = validateRegisterStep3({ ...baseInput, turnstileToken: "cf-token" });
        expect(valid.isValid).toBe(true);
      } finally {
        if (prevTurnstile === undefined) delete env.AGENDUR_ENFORCE_TURNSTILE;
        else env.AGENDUR_ENFORCE_TURNSTILE = prevTurnstile;
      }
    });
  });

  describe("MEJ-10: Validación de Origin y Reverse Proxy TLS (resolveRequestOrigin / assertTrustedOrigin)", () => {
    it("resolveRequestOrigin respeta x-forwarded-* solo bajo proxy confiable y register construye callbackUrl público", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevProxy = env.TRUST_PROXY_HEADERS;
      const prevCf = env.TRUST_CF_HEADERS;
      const prevTermsUrl = env.NEXT_PUBLIC_TERMS_URL;
      const prevTermsVer = env.NEXT_PUBLIC_TERMS_VERSION;
      const prevPrivacyUrl = env.NEXT_PUBLIC_PRIVACY_URL;
      const prevPrivacyVer = env.NEXT_PUBLIC_PRIVACY_VERSION;

      let capturedCallbackUrl = "";
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          signUp: async ({ options }: { options: { emailRedirectTo: string } }) => {
            capturedCallbackUrl = options.emailRedirectTo;
            return { data: { user: { id: "u1", email: "proxy@example.com", user_metadata: {}, identities: [] }, session: null }, error: null };
          },
        },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);
      const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockReturnValue({
        from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
      } as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>);

      try {
        delete env.TRUST_PROXY_HEADERS;
        delete env.TRUST_CF_HEADERS;
        const proxiedReq = new Request("http://127.0.0.1:3000/api/auth/register", {
          headers: {
            "x-forwarded-proto": "https",
            "x-forwarded-host": "app.agendur.com, proxy.internal",
          },
        });
        expect(resolveRequestOrigin(proxiedReq)).toBe("http://127.0.0.1:3000");

        env.TRUST_PROXY_HEADERS = "true";
        expect(resolveRequestOrigin(proxiedReq)).toBe("https://app.agendur.com");
        expect(
          resolveRequestOrigin(
            new Request("http://127.0.0.1:3000/api/auth/register", {
              headers: { "x-forwarded-proto": "https", "x-forwarded-host": "evil.example/path" },
            }),
          ),
        ).toBe("http://127.0.0.1:3000");

        env.NEXT_PUBLIC_TERMS_URL = "/legal/terminos";
        env.NEXT_PUBLIC_TERMS_VERSION = "v1";
        env.NEXT_PUBLIC_PRIVACY_URL = "/legal/privacidad";
        env.NEXT_PUBLIC_PRIVACY_VERSION = "v1";
        const regRes = await registerHandler(
          new Request("http://127.0.0.1:3000/api/auth/register", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-forwarded-proto": "https",
              "x-forwarded-host": "app.agendur.com",
            },
            body: JSON.stringify({
              email: "proxy@example.com",
              password: "una-clave-segura-123",
              confirmarPassword: "una-clave-segura-123",
              nombres: "Ana",
              apellidos: "López",
              nombreComercial: "Salón Norte",
              giroComercial: "Salón",
              telefono: "+52 55 1234 5678",
              rol: "Dueño",
              sucursales: "1",
              ciudad: "Monterrey",
              aceptaTerminos: true,
              aceptaPrivacidad: true,
              termsVersionAccepted: "v1",
              privacyVersionAccepted: "v1",
            }),
          }),
        );
        expect(regRes.status).toBe(400);
        expect(capturedCallbackUrl).toBe("https://app.agendur.com/api/auth/callback");
        expect(assertTrustedOrigin(undefined)).toBeNull();
      } finally {
        adminSpy.mockRestore();
        serverSpy.mockRestore();
        if (prevProxy === undefined) delete env.TRUST_PROXY_HEADERS;
        else env.TRUST_PROXY_HEADERS = prevProxy;
        if (prevCf === undefined) delete env.TRUST_CF_HEADERS;
        else env.TRUST_CF_HEADERS = prevCf;
        if (prevTermsUrl === undefined) delete env.NEXT_PUBLIC_TERMS_URL;
        else env.NEXT_PUBLIC_TERMS_URL = prevTermsUrl;
        if (prevTermsVer === undefined) delete env.NEXT_PUBLIC_TERMS_VERSION;
        else env.NEXT_PUBLIC_TERMS_VERSION = prevTermsVer;
        if (prevPrivacyUrl === undefined) delete env.NEXT_PUBLIC_PRIVACY_URL;
        else env.NEXT_PUBLIC_PRIVACY_URL = prevPrivacyUrl;
        if (prevPrivacyVer === undefined) delete env.NEXT_PUBLIC_PRIVACY_VERSION;
        else env.NEXT_PUBLIC_PRIVACY_VERSION = prevPrivacyVer;
      }
    });

    it("DELETE /api/auth/account y POST /api/auth/business aceptan reverse proxy TLS y rechazan cross-site con 403", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevProxy = env.TRUST_PROXY_HEADERS;
      env.TRUST_PROXY_HEADERS = "true";
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: { getUser: async () => ({ data: { user: null }, error: null }) },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);

      try {
        const proxyHeaders = {
          "Content-Type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "app.agendur.com",
          origin: "https://app.agendur.com",
        };
        const accountOkOrigin = await deleteAccountHandler(
          new Request("http://127.0.0.1:3000/api/auth/account", {
            method: "DELETE",
            headers: proxyHeaders,
            body: JSON.stringify({ email: "owner@example.com" }),
          }),
        );
        expect(accountOkOrigin.status).toBe(401);

        const businessOkOrigin = await switchBusinessHandler(
          new Request("http://127.0.0.1:3000/api/auth/business", {
            method: "POST",
            headers: proxyHeaders,
            body: JSON.stringify({ negocioId: "neg-1" }),
          }),
        );
        expect(businessOkOrigin.status).toBe(401);

        const accountEvil = await deleteAccountHandler(
          new Request("http://127.0.0.1:3000/api/auth/account", {
            method: "DELETE",
            headers: { ...proxyHeaders, origin: "https://evil.example" },
            body: JSON.stringify({ email: "owner@example.com" }),
          }),
        );
        expect(accountEvil.status).toBe(403);
        expect((await accountEvil.json()).code).toBe("ORIGIN_MISMATCH");

        const businessEvil = await switchBusinessHandler(
          new Request("http://127.0.0.1:3000/api/auth/business", {
            method: "POST",
            headers: { ...proxyHeaders, origin: "https://evil.example" },
            body: JSON.stringify({ negocioId: "neg-1" }),
          }),
        );
        expect(businessEvil.status).toBe(403);
        expect((await businessEvil.json()).error).toBe("Origen no permitido.");
      } finally {
        serverSpy.mockRestore();
        if (prevProxy === undefined) delete env.TRUST_PROXY_HEADERS;
        else env.TRUST_PROXY_HEADERS = prevProxy;
      }
    });

    it("PUT /api/auth/profile y POST /api/auth/logout rechazan cross-site (Origin o Sec-Fetch-Site) con 403", async () => {
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({ data: { user: null }, error: null }),
          signOut: async () => ({ error: null }),
        },
      } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);

      try {
        const profileEvilOrigin = await updateProfileHandler(
          new Request("http://localhost:3000/api/auth/profile", {
            method: "PUT",
            headers: { "Content-Type": "application/json", origin: "https://evil.example" },
            body: JSON.stringify({ nombres: "Ana", apellidos: "López" }),
          }),
        );
        expect(profileEvilOrigin.status).toBe(403);
        expect((await profileEvilOrigin.json()).code).toBe("ORIGIN_MISMATCH");

        const profileCrossFetch = await updateProfileHandler(
          new Request("http://localhost:3000/api/auth/profile", {
            method: "PUT",
            headers: { "Content-Type": "application/json", "sec-fetch-site": "cross-site" },
            body: JSON.stringify({ nombres: "Ana", apellidos: "López" }),
          }),
        );
        expect(profileCrossFetch.status).toBe(403);
        expect((await profileCrossFetch.json()).code).toBe("ORIGIN_MISMATCH");

        const logoutEvilOrigin = await logoutHandler(
          new Request("http://localhost:3000/api/auth/logout", {
            method: "POST",
            headers: { origin: "https://evil.example" },
          }),
        );
        expect(logoutEvilOrigin.status).toBe(403);
        expect((await logoutEvilOrigin.json()).code).toBe("ORIGIN_MISMATCH");

        const logoutCrossFetch = await logoutHandler(
          new Request("http://localhost:3000/api/auth/logout", {
            method: "POST",
            headers: { "sec-fetch-site": "cross-site" },
          }),
        );
        expect(logoutCrossFetch.status).toBe(403);
        expect((await logoutCrossFetch.json()).code).toBe("ORIGIN_MISMATCH");

        const logoutSameOrigin = await logoutHandler(
          new Request("http://localhost:3000/api/auth/logout", {
            method: "POST",
            headers: { "sec-fetch-site": "same-origin" },
          }),
        );
        expect(logoutSameOrigin.status).toBe(200);
        expect(
          isTrustedOrigin(
            new Request("http://localhost:3000/api/auth/logout", {
              headers: { "sec-fetch-site": "same-site" },
            }),
          ),
        ).toBe(false);
      } finally {
        serverSpy.mockRestore();
      }
    });
  });
});
