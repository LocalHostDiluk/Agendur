import { describe, it, expect, mock } from "bun:test";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

describe("Capa de Seguridad - Rate Limiting & Turnstile", () => {
  describe("Extracción de IP de Cliente (getClientIp)", () => {
    it("debería extraer correctamente la IP desde x-forwarded-for", () => {
      const request = new Request("http://localhost:3000/api/test", {
        headers: { "x-forwarded-for": "203.0.113.195, 70.41.3.18" },
      });
      expect(getClientIp(request)).toBe("203.0.113.195");
    });

    it("debería extraer correctamente la IP desde x-real-ip", () => {
      const request = new Request("http://localhost:3000/api/test", {
        headers: { "x-real-ip": "198.51.100.42" },
      });
      expect(getClientIp(request)).toBe("198.51.100.42");
    });

    it("debería retornar 127.0.0.1 si no hay cabeceras de IP", () => {
      const request = new Request("http://localhost:3000/api/test");
      expect(getClientIp(request)).toBe("127.0.0.1");
    });

    it("ignora cf-connecting-ip salvo cuando TRUST_CF_HEADERS === 'true' y rechaza IPs malformadas", () => {
      const prevTrust = process.env.TRUST_CF_HEADERS;
      try {
        delete process.env.TRUST_CF_HEADERS;
        const spoofed = new Request("http://localhost:3000/api/test", {
          headers: {
            "cf-connecting-ip": "203.0.113.99",
            "x-real-ip": "198.51.100.42",
          },
        });
        expect(getClientIp(spoofed)).toBe("198.51.100.42");

        process.env.TRUST_CF_HEADERS = "true";
        expect(getClientIp(spoofed)).toBe("203.0.113.99");

        const injected = new Request("http://localhost:3000/api/test", {
          headers: {
            "cf-connecting-ip": "evil:redis:key;1.2.3.4",
            "x-real-ip": "999.999.999.999",
            "x-forwarded-for": `invalid-hop, 2001:db8::1, ${"1".repeat(65)}`,
          },
        });
        expect(getClientIp(injected)).toBe("2001:db8::1");
      } finally {
        if (prevTrust === undefined) delete process.env.TRUST_CF_HEADERS;
        else process.env.TRUST_CF_HEADERS = prevTrust;
      }
    });
  });

  describe("Sliding Window Rate Limiter (checkRateLimit)", () => {
    it("debería permitir peticiones por debajo del límite configurado", async () => {
      const uniqueIp = "10.0.0." + Math.floor(Math.random() * 200 + 1);
      const req = new Request("http://localhost:3000/api/test", {
        headers: { "x-real-ip": uniqueIp },
      });

      const res1 = await checkRateLimit(req, {
        limit: 3,
        windowMs: 10000,
        keyPrefix: "test",
      });
      expect(res1.success).toBe(true);
      expect(res1.remaining).toBe(2);

      const res2 = await checkRateLimit(req, {
        limit: 3,
        windowMs: 10000,
        keyPrefix: "test",
      });
      expect(res2.success).toBe(true);
      expect(res2.remaining).toBe(1);

      const res3 = await checkRateLimit(req, {
        limit: 3,
        windowMs: 10000,
        keyPrefix: "test",
      });
      expect(res3.success).toBe(true);
      expect(res3.remaining).toBe(0);
    });

    it("debería bloquear la petición cuando se supera el límite (HTTP 429 scenario)", async () => {
      const uniqueIp = "10.0.1." + Math.floor(Math.random() * 200 + 1);
      const req = new Request("http://localhost:3000/api/test", {
        headers: { "x-real-ip": uniqueIp },
      });

      await checkRateLimit(req, {
        limit: 2,
        windowMs: 10000,
        keyPrefix: "test-block",
      });
      await checkRateLimit(req, {
        limit: 2,
        windowMs: 10000,
        keyPrefix: "test-block",
      });

      const blocked = await checkRateLimit(req, {
        limit: 2,
        windowMs: 10000,
        keyPrefix: "test-block",
      });
      expect(blocked.success).toBe(false);
      expect(blocked.remaining).toBe(0);
    });

    it("aísla los límites por prefijo de endpoint", async () => {
      const request = new Request("http://localhost/api/test", {
        headers: { "x-real-ip": "198.51.100.77" },
      });
      expect(
        (await checkRateLimit(request, { limit: 1, windowMs: 10000, keyPrefix: "booking" }))
          .success,
      ).toBe(true);
      expect(
        (await checkRateLimit(request, { limit: 1, windowMs: 10000, keyPrefix: "booking" }))
          .success,
      ).toBe(false);
      expect(
        (await checkRateLimit(request, { limit: 1, windowMs: 10000, keyPrefix: "register" }))
          .success,
      ).toBe(true);
    });

    it("impide evadir el límite rotando IP cuando se usa identifier o clave de negocio", async () => {
      const makeReq = (ip: string) =>
        new Request("http://localhost:3000/api/negocio/suscripcion", {
          headers: { "x-real-ip": ip },
        });

      const first = await checkRateLimit(makeReq("198.51.100.10"), {
        limit: 2,
        windowMs: 60_000,
        keyPrefix: "negocio:checkout:neg-fixed-1",
      });
      const second = await checkRateLimit(makeReq("198.51.100.11"), {
        limit: 2,
        windowMs: 60_000,
        keyPrefix: "negocio:checkout:neg-fixed-1",
      });
      const thirdBlocked = await checkRateLimit(makeReq("198.51.100.12"), {
        limit: 2,
        windowMs: 60_000,
        keyPrefix: "negocio:checkout:neg-fixed-1",
      });

      expect(first.success).toBe(true);
      expect(second.success).toBe(true);
      expect(thirdBlocked.success).toBe(false);

      const id1 = await checkRateLimit(makeReq("203.0.113.10"), {
        limit: 1,
        windowMs: 60_000,
        keyPrefix: "user-action",
        identifier: "user-42",
      });
      const id2Blocked = await checkRateLimit(makeReq("203.0.113.11"), {
        limit: 1,
        windowMs: 60_000,
        keyPrefix: "user-action",
        identifier: "user-42",
      });
      expect(id1.success).toBe(true);
      expect(id2Blocked.success).toBe(false);
    });

    it("usa script Lua atómico en Upstash sin insertar cuando alcanza el límite y cae a memoria si falla", async () => {
      const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
      const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
      const originalFetch = globalThis.fetch;
      const calls: Array<{ url: string; body: unknown }> = [];

      try {
        process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
        process.env.UPSTASH_REDIS_REST_TOKEN = "token-test";

        globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
          calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? "[]")) });
          const resetAt = Date.now() + 5000;
          return new Response(JSON.stringify([{ result: [0, 0, resetAt] }]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }) as unknown as typeof fetch;

        const req = new Request("http://localhost:3000/api/test", {
          headers: { "x-real-ip": "192.0.2.88" },
        });
        const blocked = await checkRateLimit(req, {
          limit: 5,
          windowMs: 10_000,
          keyPrefix: "upstash-check",
        });

        expect(blocked.success).toBe(false);
        expect(blocked.remaining).toBe(0);
        expect(calls).toHaveLength(1);
        expect(calls[0].url).toBe("https://redis.example.test/pipeline");
        const cmd = (calls[0].body as string[][])[0];
        expect(cmd[0]).toBe("EVAL");
        expect(cmd[1]).toContain("if count < limit then");
        expect(cmd[3]).toBe("upstash-check:192.0.2.88");

        globalThis.fetch = mock(async () => {
          throw new Error("Redis timeout");
        }) as unknown as typeof fetch;

        const fallback = await checkRateLimit(req, {
          limit: 1,
          windowMs: 10_000,
          keyPrefix: "upstash-fallback",
        });
        expect(fallback.success).toBe(true);
      } finally {
        globalThis.fetch = originalFetch;
        if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
        else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
        if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
        else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
      }
    });
  });

  describe("Verificación Cloudflare Turnstile (verifyTurnstileToken)", () => {
    it("debería fallar si el token es nulo o vacío", async () => {
      const res = await verifyTurnstileToken(null);
      expect(res.success).toBe(false);
      expect(res.error).toContain(
        "Por favor completa la verificación de seguridad",
      );
    });

    it("debería fallar si el token solo contiene espacios en blanco", async () => {
      const res = await verifyTurnstileToken("   ");
      expect(res.success).toBe(false);
      expect(res.error).toContain(
        "Por favor completa la verificación de seguridad",
      );
    });
  });

  describe("Sistema de Notificaciones (notify)", () => {
    it("debería despachar alertas de error con botón de cierre sin lanzar excepciones", async () => {
      const { notify } = await import("@/lib/utils/toast");
      expect(typeof notify.error).toBe("function");
      expect(typeof notify.success).toBe("function");
      expect(typeof notify.warning).toBe("function");
      expect(typeof notify.info).toBe("function");

      const id = notify.error("Error de prueba", "Descripción detallada");
      expect(typeof id).toBe("string");

      const okId = notify.success("Éxito de prueba");
      expect(typeof okId).toBe("string");

      expect(() => notify.dismiss(id)).not.toThrow();
      expect(() => notify.clear()).not.toThrow();
    });
  });
});
