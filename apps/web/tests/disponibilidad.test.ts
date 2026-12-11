import { describe, it, expect } from "bun:test";
import { NextRequest } from "next/server";
import {
  timeToMinutes,
  minutesToTime,
  getDiaSemana,
} from "@/lib/backend/reservas/calculo-disponibilidad";
import { obtenerDisponibilidadDetallada } from "@/lib/backend/reservas/disponibilidad";
import { getNegocioSucursalesIds } from "@/lib/backend/profesionales/consultar-profesionales";
import { GET as disponibilidadHandler } from "@/app/api/cliente/disponibilidad/route";
import { GET as catalogoHandler } from "@/app/api/cliente/catalogo/route";
import { getAdminClient } from "@/lib/supabase/admin";

const UUID_SUC = "11111111-1111-4111-8111-111111111111";
const UUID_SERV = "22222222-2222-4222-8222-222222222222";
const UUID_PROF_1 = "33333333-3333-4333-8333-333333333331";
const UUID_PROF_2 = "33333333-3333-4333-8333-333333333332";

describe("Motor de Disponibilidad - Utilidades y Lógica Temporal", () => {
  describe("Conversión de Tiempo y Días", () => {
    it("debería convertir correctamente cadenas de tiempo a minutos desde medianoche", () => {
      expect(timeToMinutes("00:00")).toBe(0);
      expect(timeToMinutes("08:30")).toBe(510);
      expect(timeToMinutes("14:45")).toBe(885);
      expect(timeToMinutes("23:59")).toBe(1439);
    });

    it("debería convertir minutos a formato HH:MM con padding de ceros", () => {
      expect(minutesToTime(0)).toBe("00:00");
      expect(minutesToTime(510)).toBe("08:30");
      expect(minutesToTime(885)).toBe("14:45");
      expect(minutesToTime(65)).toBe("01:05");
    });

    it("debería calcular el día de la semana correcto (UTC-safe)", () => {
      // 2026-09-08 es Martes (2)
      expect(getDiaSemana("2026-09-08")).toBe(2);
      // 2026-09-06 es Domingo (0)
      expect(getDiaSemana("2026-09-06")).toBe(0);
      // 2026-09-07 es Lunes (1)
      expect(getDiaSemana("2026-09-07")).toBe(1);
      // 2026-09-12 es Sábado (6)
      expect(getDiaSemana("2026-09-12")).toBe(6);
    });
  });

  describe("Endpoint GET /api/cliente/disponibilidad - Validaciones y Contratos", () => {
    it("debería retornar 400 si faltan parámetros obligatorios", async () => {
      const req = new NextRequest(
        "http://localhost:3000/api/cliente/disponibilidad?sucursalId=suc-1",
      );
      const res = await disponibilidadHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error).toContain("son requeridos");
    });

    it("debería retornar 400 si el formato de fecha no es YYYY-MM-DD", async () => {
      const req = new NextRequest(
        "http://localhost:3000/api/cliente/disponibilidad?sucursalId=suc-1&servicioId=serv-1&fecha=08-09-2026",
      );
      const res = await disponibilidadHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error).toContain("YYYY-MM-DD");
    });

    it("retorna 400 INVALID_PARAMS sin consultar Supabase cuando los UUIDs son inválidos", async () => {
      const client = getAdminClient();
      const originalFrom = client.from;
      let dbTouched = false;

      try {
        (client as unknown as Record<string, unknown>).from = () => {
          dbTouched = true;
          throw new Error("No debe consultar Postgres con UUID inválido");
        };

        const badBranch = await disponibilidadHandler(
          new NextRequest(
            `http://localhost:3000/api/cliente/disponibilidad?sucursalId=no-es-uuid&servicioId=${UUID_SERV}&fecha=2098-01-01`,
          ),
        );
        expect(badBranch.status).toBe(400);
        expect((await badBranch.json()).code).toBe("INVALID_PARAMS");

        const badProf = await disponibilidadHandler(
          new NextRequest(
            `http://localhost:3000/api/cliente/disponibilidad?sucursalId=${UUID_SUC}&servicioId=${UUID_SERV}&profesionalId=suc-1&fecha=2098-01-01`,
          ),
        );
        expect(badProf.status).toBe(400);
        expect((await badProf.json()).code).toBe("INVALID_PARAMS");
        expect(dbTouched).toBe(false);
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
      }
    });

    it("retorna horarios y disponiblesPorHora omitiendo profesionales sin M:N", async () => {
      const client = getAdminClient();
      const originalFrom = client.from;
      const servicioNegocioFilters: Array<unknown> = [];

      try {
        (client as unknown as Record<string, unknown>).from = (table: string) => {
          const eqFilters: Array<{ col: string; val: unknown }> = [];
          const query = {
            select: () => query,
            eq: (col: string, val: unknown) => {
              eqFilters.push({ col, val });
              if (table === "servicios" && col === "negocio_id") {
                servicioNegocioFilters.push(val);
              }
              return query;
            },
            is: () => query,
            in: () => query,
            maybeSingle: async () => {
              if (table === "sucursales") {
                return {
                  data: { id: UUID_SUC, negocio_id: "neg-1", activa: true, zona_horaria: "America/Mexico_City" },
                  error: null,
                };
              }
              if (table === "horarios_sucursal") {
                return {
                  data: { hora_apertura: "09:00", hora_cierre: "11:00", es_laborable: true },
                  error: null,
                };
              }
              if (table === "servicios") {
                return {
                  data: { id: UUID_SERV, duracion_minutos: 60, buffer_minutos: 0, activo: true },
                  error: null,
                };
              }
              if (table === "horarios_profesional") {
                const profId = eqFilters.find((f) => f.col === "profesional_id")?.val;
                if (profId === UUID_PROF_1) {
                  return {
                    data: { hora_inicio: "09:00", hora_fin: "10:00", es_laborable: true },
                    error: null,
                  };
                }
                return {
                  data: { hora_inicio: "09:00", hora_fin: "11:00", es_laborable: true },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
            then: (resolve: (value: { data: unknown[]; error: null }) => void) => {
              if (table === "profesional_servicios") {
                return resolve({
                  data: [
                    { profesional_id: UUID_PROF_1 },
                    { profesional_id: UUID_PROF_2 },
                  ],
                  error: null,
                });
              }
              return resolve({ data: [], error: null });
            },
          };
          return query;
        };

        const res = await disponibilidadHandler(
          new NextRequest(
            `http://localhost:3000/api/cliente/disponibilidad?sucursalId=${UUID_SUC}&servicioId=${UUID_SERV}&fecha=2098-01-01`,
          ),
        );
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.horarios).toEqual(["09:00", "09:30", "10:00"]);
        expect(json.disponiblesPorHora).toEqual({
          "09:00": [UUID_PROF_1, UUID_PROF_2],
          "09:30": [UUID_PROF_2],
          "10:00": [UUID_PROF_2],
        });
        expect(servicioNegocioFilters).toEqual(["neg-1"]);
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
      }
    });

    it("no hace fallback a todos los profesionales si profesional_servicios está vacío y propaga errores DB", async () => {
      const client = getAdminClient();
      const originalFrom = client.from;
      let queriedProfesionalesFallback = false;

      try {
        (client as unknown as Record<string, unknown>).from = (table: string) => {
          const query = {
            select: () => query,
            eq: () => query,
            is: () => query,
            in: () => query,
            maybeSingle: async () => {
              if (table === "sucursales") {
                return { data: { id: UUID_SUC, negocio_id: "neg-1", activa: true }, error: null };
              }
              if (table === "horarios_sucursal") {
                return {
                  data: { hora_apertura: "09:00", hora_cierre: "12:00", es_laborable: true },
                  error: null,
                };
              }
              if (table === "servicios") {
                return {
                  data: { id: UUID_SERV, duracion_minutos: 30, buffer_minutos: 0, activo: true },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
            then: (resolve: (value: { data: unknown[]; error: null }) => void) => {
              if (table === "profesionales") queriedProfesionalesFallback = true;
              return resolve({ data: [], error: null });
            },
          };
          return query;
        };

        const empty = await obtenerDisponibilidadDetallada({
          sucursalId: UUID_SUC,
          servicioId: UUID_SERV,
          fecha: "2098-01-01",
        });
        expect(empty).toEqual({ horarios: [], disponiblesPorHora: {} });
        expect(queriedProfesionalesFallback).toBe(false);

        (client as unknown as Record<string, unknown>).from = () => {
          const query = {
            select: () => query,
            eq: () => query,
            is: () => query,
            maybeSingle: async () => ({
              data: null,
              error: { code: "08006", message: "DB connection lost" },
            }),
          };
          return query;
        };

        const errRes = await disponibilidadHandler(
          new NextRequest(
            `http://localhost:3000/api/cliente/disponibilidad?sucursalId=${UUID_SUC}&servicioId=${UUID_SERV}&fecha=2098-01-01`,
          ),
        );
        expect(errRes.status).toBe(500);
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
      }
    });

    it("aplica rate limit de 60/min con HTTP 429 y Retry-After fuera de entorno test", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevEnv = env.NODE_ENV;
      const client = getAdminClient();
      const originalFrom = client.from;

      try {
        env.NODE_ENV = "production";
        (client as unknown as Record<string, unknown>).from = () => {
          const query = {
            select: () => query,
            eq: () => query,
            is: () => query,
            maybeSingle: async () => ({ data: null, error: null }),
          };
          return query;
        };

        const makeReq = () =>
          new NextRequest(
            `http://localhost:3000/api/cliente/disponibilidad?sucursalId=${UUID_SUC}&servicioId=${UUID_SERV}&fecha=2098-01-01`,
            { headers: { "x-real-ip": "198.51.100.210" } },
          );

        for (let i = 0; i < 60; i++) {
          const okRes = await disponibilidadHandler(makeReq());
          expect(okRes.status).toBe(200);
        }

        const limited = await disponibilidadHandler(makeReq());
        expect(limited.status).toBe(429);
        expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
        expect((await limited.json()).code).toBe("RATE_LIMITED");
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
        if (prevEnv === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = prevEnv;
      }
    });
  });

  describe("Endpoint GET /api/cliente/catalogo y utilidades de negocio", () => {
    it("debería retornar 400 si no se incluye el parámetro slug o supera 120 caracteres", async () => {
      const req = new NextRequest("http://localhost:3000/api/cliente/catalogo");
      const res = await catalogoHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error).toContain("slug");

      const longSlug = "a".repeat(121);
      const longRes = await catalogoHandler(
        new NextRequest(`http://localhost:3000/api/cliente/catalogo?slug=${longSlug}`),
      );
      expect(longRes.status).toBe(400);
      expect((await longRes.json()).code).toBe("INVALID_SLUG_PARAM");
    });

    it("propaga errores reales de BD en catalogo y en getNegocioSucursalesIds y aplica rate limit 429", async () => {
      const env = process.env as Record<string, string | undefined>;
      const prevEnv = env.NODE_ENV;
      const client = getAdminClient();
      const originalFrom = client.from;

      try {
        (client as unknown as Record<string, unknown>).from = (table: string) => {
          const query = {
            select: () => query,
            eq: () => query,
            is: () => query,
            order: () => query,
            maybeSingle: async () => ({
              data: null,
              error: { code: "08006", message: `Failure on ${table}` },
            }),
            then: (resolve: (value: { data: null; error: { message: string } }) => void) =>
              resolve({ data: null, error: { message: `Failure on ${table}` } }),
          };
          return query;
        };

        const catErr = await catalogoHandler(
          new NextRequest("http://localhost:3000/api/cliente/catalogo?slug=mi-negocio"),
        );
        expect(catErr.status).toBe(500);

        await expect(getNegocioSucursalesIds("neg-1")).rejects.toThrow();

        env.NODE_ENV = "production";
        (client as unknown as Record<string, unknown>).from = () => {
          const query = {
            select: () => query,
            eq: () => query,
            is: () => query,
            maybeSingle: async () => ({ data: null, error: null }),
          };
          return query;
        };

        const makeCatalogReq = () =>
          new NextRequest("http://localhost:3000/api/cliente/catalogo?slug=inexistente", {
            headers: { "x-real-ip": "198.51.100.211" },
          });

        for (let i = 0; i < 60; i++) {
          const res = await catalogoHandler(makeCatalogReq());
          expect(res.status).toBe(404);
        }
        const blocked = await catalogoHandler(makeCatalogReq());
        expect(blocked.status).toBe(429);
        expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
      } finally {
        (client as unknown as Record<string, unknown>).from = originalFrom;
        if (prevEnv === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = prevEnv;
      }
    });
  });
});
