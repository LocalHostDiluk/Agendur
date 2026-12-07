import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as Sentry from "@sentry/nextjs";
import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";
import {
  getSentryTracesSampleRate,
  scrubPiiText,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
} from "@/lib/utils/sentry-scrub";

const env = process.env as Record<string, string | undefined>;
const originalNodeEnv = env.NODE_ENV;
const originalSampleRate = env.SENTRY_TRACES_SAMPLE_RATE;

function restoreEnv() {
  if (originalNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = originalNodeEnv;
  if (originalSampleRate === undefined) delete env.SENTRY_TRACES_SAMPLE_RATE;
  else env.SENTRY_TRACES_SAMPLE_RATE = originalSampleRate;
}

describe("Sentry PII Scrubbing y Configuración (INC-12)", () => {
  afterEach(() => {
    restoreEnv();
  });

  describe("scrubPiiText", () => {
    it("redacta correos electrónicos y teléfonos E.164 o locales sin alterar fechas ni UUIDs", () => {
      const text =
        "Fallo para ana.lopez+vip@agendur.app tel +525512345678 y local (55) 1234-5678 o 5512345678 en fecha 2026-11-20 id 550e8400-e29b-41d4-a716-446655440000";
      const scrubbed = scrubPiiText(text);

      expect(scrubbed).not.toContain("ana.lopez+vip@agendur.app");
      expect(scrubbed).not.toContain("+525512345678");
      expect(scrubbed).not.toContain("1234-5678");
      expect(scrubbed).not.toContain("5512345678");
      expect(scrubbed).toContain("[EMAIL_REDACTED]");
      expect(scrubbed).toContain("[PHONE_REDACTED]");
      expect(scrubbed).toContain("2026-11-20");
      expect(scrubbed).toContain("550e8400-e29b-41d4-a716-446655440000");
    });

    it("redacta JWTs, tokens Bearer y parámetros sensibles en query strings", () => {
      const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c3JfMSJ9.signature_abc123";
      const text = `Auth: Bearer ${jwt} | jwt2=${jwt} | https://agendur.app/cb?token=tok_1&code=9988&password=pwd_99&secret=top_hidden_val&cookie=sid_val_99&sucursalId=suc-1&postcode=06100`;
      const scrubbed = scrubPiiText(text);

      expect(scrubbed).not.toContain(jwt);
      expect(scrubbed).not.toContain("tok_1");
      expect(scrubbed).not.toContain("9988");
      expect(scrubbed).not.toContain("pwd_99");
      expect(scrubbed).not.toContain("top_hidden_val");
      expect(scrubbed).not.toContain("sid_val_99");
      expect(scrubbed).toContain("[TOKEN_REDACTED]");
      expect(scrubbed).toContain("?token=[REDACTED]&code=[REDACTED]&password=[REDACTED]&secret=[REDACTED]&cookie=[REDACTED]");
      expect(scrubbed).toContain("sucursalId=suc-1");
      expect(scrubbed).toContain("postcode=06100");
    });
  });

  describe("getSentryTracesSampleRate", () => {
    it("aplica 0.1 en producción y 1.0 fuera de producción por defecto", () => {
      delete env.SENTRY_TRACES_SAMPLE_RATE;
      env.NODE_ENV = "production";
      expect(getSentryTracesSampleRate()).toBe(0.1);

      env.NODE_ENV = "development";
      expect(getSentryTracesSampleRate()).toBe(1.0);
    });

    it("respeta SENTRY_TRACES_SAMPLE_RATE válido entre 0 y 1 e ignora valores inválidos", () => {
      env.NODE_ENV = "production";

      env.SENTRY_TRACES_SAMPLE_RATE = "0.25";
      expect(getSentryTracesSampleRate()).toBe(0.25);

      env.SENTRY_TRACES_SAMPLE_RATE = "0";
      expect(getSentryTracesSampleRate()).toBe(0);

      env.SENTRY_TRACES_SAMPLE_RATE = "1";
      expect(getSentryTracesSampleRate()).toBe(1);

      for (const invalid of ["", "   ", "abc", "-0.2", "1.5", "NaN"]) {
        env.SENTRY_TRACES_SAMPLE_RATE = invalid;
        expect(getSentryTracesSampleRate()).toBe(0.1);
      }
    });
  });

  describe("scrubSentryEvent (beforeSend)", () => {
    it("elimina cookies, headers sensibles, PII de usuario y redacta mensaje, excepción y request", () => {
      const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYWRtaW4ifQ.sig_xyz";
      const event: ErrorEvent = {
        type: undefined,
        message: "Error para cliente@agendur.app con teléfono +525512345678",
        exception: {
          values: [
            {
              type: "Error",
              value: `Falló token Bearer ${jwt} de usuario@ejemplo.mx`,
            },
          ],
        },
        user: {
          id: "usr-42",
          email: "cliente@agendur.app",
          ip_address: "203.0.113.10",
          username: "cliente42",
        },
        request: {
          url: "https://agendur.app/api/auth?token=secret_tok&email=cliente@agendur.app",
          query_string: "code=123456&phone=+525512345678&ok=1",
          cookies: { "sb-access-token": jwt },
          headers: {
            Authorization: `Bearer ${jwt}`,
            Cookie: "sb-access-token=secret",
            "Set-Cookie": "session=abc",
            "X-Supabase-Auth": jwt,
            "Content-Type": "application/json",
          },
        },
      };

      const scrubbed = scrubSentryEvent(event);

      expect(scrubbed.message).toBe(
        "Error para [EMAIL_REDACTED] con teléfono [PHONE_REDACTED]",
      );
      expect(scrubbed.exception?.values?.[0]?.value).toBe(
        "Falló token [TOKEN_REDACTED] de [EMAIL_REDACTED]",
      );
      expect(scrubbed.user).toEqual({ id: "usr-42" });
      expect(scrubbed.request?.cookies).toBeUndefined();
      expect(scrubbed.request?.headers).toEqual({
        "Content-Type": "application/json",
      });
      expect(scrubbed.request?.url).toBe(
        "https://agendur.app/api/auth?token=[REDACTED]&email=[EMAIL_REDACTED]",
      );
      expect(scrubbed.request?.query_string).toBe(
        "code=[REDACTED]&phone=[PHONE_REDACTED]&ok=1",
      );
    });

    it("elimina user completo si no tiene id y redacta query_string en objeto o tuplas", () => {
      const withObjectQuery: ErrorEvent = {
        type: undefined,
        user: { email: "solo@correo.com", username: "anon" },
        request: { query_string: { password: "123", q: "+525512345678" } },
      };
      const withTupleQuery: ErrorEvent = {
        type: undefined,
        request: { query_string: [["secret", "abc"], ["mail", "a@b.com"]] },
      };

      const resObj = scrubSentryEvent(withObjectQuery);
      expect(resObj.user).toBeUndefined();
      expect(resObj.request?.query_string).toEqual({
        password: "[REDACTED]",
        q: "[PHONE_REDACTED]",
      });

      const resTuple = scrubSentryEvent(withTupleQuery);
      expect(resTuple.request?.query_string).toEqual([
        ["secret", "[REDACTED]"],
        ["mail", "[EMAIL_REDACTED]"],
      ]);
    });
  });

  describe("scrubSentryBreadcrumb (beforeBreadcrumb)", () => {
    it("redacta message y data.{url, body, query}", () => {
      const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig_123";
      const crumb: Breadcrumb = {
        category: "fetch",
        message: "POST a cliente@agendur.app (+525512345678)",
        data: {
          method: "POST",
          status_code: 401,
          url: "https://agendur.app/api/login?token=abc&email=cliente@agendur.app",
          query: "password=miPassword&phone=+525512345678",
          body: `Bearer ${jwt} correo cliente@agendur.app`,
        },
      };

      const scrubbed = scrubSentryBreadcrumb(crumb);

      expect(scrubbed.message).toBe("POST a [EMAIL_REDACTED] ([PHONE_REDACTED])");
      expect(scrubbed.data?.status_code).toBe(401);
      expect(scrubbed.data?.url).toBe(
        "https://agendur.app/api/login?token=[REDACTED]&email=[EMAIL_REDACTED]",
      );
      expect(scrubbed.data?.query).toBe(
        "password=[REDACTED]&phone=[PHONE_REDACTED]",
      );
      expect(scrubbed.data?.body).toBe("[TOKEN_REDACTED] correo [EMAIL_REDACTED]");
    });
  });

  describe("Inicialización client/server/edge e instrumentation-client", () => {
    it("configura sendDefaultPii=false, hooks de scrubbing y desactiva en test", async () => {
      const initSpy = spyOn(Sentry, "init").mockImplementation(() => undefined);

      try {
        await import("../sentry.client.config");
        await import("../sentry.server.config");
        await import("../sentry.edge.config");
        const clientInst = await import("../instrumentation-client");

        expect(initSpy).toHaveBeenCalledTimes(3);
        for (const call of initSpy.mock.calls) {
          const opts = call[0] as Record<string, unknown>;
          expect(opts.sendDefaultPii).toBe(false);
          expect(opts.enabled).toBe(false);
          expect(opts.beforeSend).toBe(scrubSentryEvent);
          expect(opts.beforeBreadcrumb).toBe(scrubSentryBreadcrumb);
          expect(typeof opts.tracesSampleRate).toBe("number");
        }
        expect("onRouterTransitionStart" in clientInst).toBe(true);
        expect(clientInst.onRouterTransitionStart).toBe(
          Sentry.captureRouterTransitionStart,
        );
      } finally {
        initSpy.mockRestore();
      }
    });
  });
});
