import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { GET as getCitasHandler, PATCH as patchCitasHandler } from "@/app/api/negocio/citas/route";
import * as supabaseServer from "@/lib/supabase/server";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";
import * as guards from "@/lib/payments/guards";

describe("Endpoints de Citas de Negocio - GET y PATCH /api/negocio/citas", () => {
  let accessSpy: ReturnType<typeof spyOn>;
  let createClientSpy: ReturnType<typeof spyOn>;
  let createAdminClientSpy: ReturnType<typeof spyOn>;
  let assertSubSpy: ReturnType<typeof spyOn>;

  // Estado configurable del mock
  let mockUser: { id: string; email: string } | null = { id: "user-123", email: "owner@test.com" };
  let mockAuthError: Error | null = null;
  let mockNegocio: { id: string } | null = { id: "neg-456" };
  let mockNegocioError: Error | null = null;

  // Mock citas
  let mockCitasData: unknown = [
    {
      id: "cita-1",
      negocio_id: "neg-456",
      sucursal_id: "suc-1",
      fecha: "2026-09-15",
      hora_inicio: "10:00:00",
      hora_fin_servicio: "10:30:00",
      precio_servicio_snapshot: 250,
      estado: "confirmada",
      cliente: { nombre: "María", apellido: "López", telefono: null, email: null },
    },
    {
      id: "cita-2",
      negocio_id: "neg-456",
      sucursal_id: "suc-2",
      fecha: "2026-09-14",
      hora_inicio: "11:00:00",
      hora_fin_servicio: "11:30:00",
      precio_servicio_snapshot: 300,
      estado: "pendiente_pago",
      cliente: { nombre: "Carlos", apellido: "Gómez", telefono: null, email: null },
    },
  ];
  let mockCitasError: { message: string; code?: string } | Error | null = null;
  let mockExistingCita: unknown = undefined;

  // Mock para query builder
  class MockQueryBuilder {
    filters: Array<{ type: string; column: string; value: unknown }> = [];
    orders: Array<{ column: string; options: unknown }> = [];
    updatePayload: unknown = null;

    select() {
      return this;
    }

    update(payload: unknown) {
      this.updatePayload = payload;
      return this;
    }

    eq(column: string, value: unknown) {
      this.filters.push({ type: "eq", column, value });
      return this;
    }

    gte(column: string, value: unknown) {
      this.filters.push({ type: "gte", column, value });
      return this;
    }

    lte(column: string, value: unknown) {
      this.filters.push({ type: "lte", column, value });
      return this;
    }

    order(column: string, options: unknown) {
      this.orders.push({ column, options });
      return this;
    }

    async maybeSingle() {
      if (mockCitasError) return { data: null, error: mockCitasError };
      const existing =
        mockExistingCita !== undefined
          ? mockExistingCita
          : Array.isArray(mockCitasData)
            ? (mockCitasData[0] ?? null)
            : mockCitasData;
      return {
        data: existing,
        error: null,
      };
    }

    async single() {
      if (mockCitasError) return { data: null, error: mockCitasError };
      return {
        data: Array.isArray(mockCitasData) ? mockCitasData[0] : mockCitasData,
        error: null,
      };
    }

    then(resolve: (val: unknown) => unknown, reject?: (err: unknown) => unknown) {
      return Promise.resolve({
        data: mockCitasData,
        error: mockCitasError,
      }).then(resolve, reject);
    }
  }

  let lastQueryBuilder: MockQueryBuilder;

  beforeEach(() => {
    accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockImplementation(async () => {
      if (!mockUser || mockAuthError) throw new negocioAccess.NegocioAccessError(401, "AUTH_REQUIRED", "No autorizado.");
      if (mockNegocioError) throw new negocioAccess.NegocioAccessError(503, "ACCESS_LOOKUP_FAILED", "Acceso no disponible.");
      if (!mockNegocio) throw new negocioAccess.NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "Esta cuenta no tiene acceso activo al negocio.");
      return { user: mockUser, negocioId: mockNegocio.id, role: "owner", sucursalId: null, profesionalId: null };
    });
    mockUser = { id: "user-123", email: "owner@test.com" };
    mockAuthError = null;
    mockNegocio = { id: "neg-456" };
    mockNegocioError = null;
    mockCitasData = [
      {
        id: "cita-1",
        negocio_id: "neg-456",
        sucursal_id: "suc-1",
        fecha: "2026-09-15",
        hora_inicio: "10:00:00",
        hora_fin_servicio: "10:30:00",
        precio_servicio_snapshot: 250,
        estado: "confirmada",
        cliente: { nombre: "María", apellido: "López", telefono: null, email: null },
      },
    ];
    mockCitasError = null;
    mockExistingCita = undefined;

    createClientSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: { user: mockUser },
          error: mockAuthError,
        }),
      },
    } as unknown as Awaited<ReturnType<typeof supabaseServer.createClient>>);

    createAdminClientSpy = spyOn(supabaseAdmin, "createAdminClient").mockImplementation(() => {
      return {
        from: (table: string) => {
          if (table === "negocios") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: mockNegocio,
                    error: mockNegocioError,
                  }),
                }),
              }),
            };
          }
          if (table === "citas") {
            lastQueryBuilder = new MockQueryBuilder();
            return lastQueryBuilder;
          }
          return {} as unknown;
        },
      } as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>;
    });

    assertSubSpy = spyOn(guards, "assertActiveSubscription").mockResolvedValue({
      id: "sub-1",
      negocio_id: "neg-456",
      plan_nombre: "starter",
      estado: "active",
      intervalo: "mensual",
      limite_sucursales: 1,
      limite_profesionales: 3,
      pasarela: "manual",
      current_period_start: new Date().toISOString(),
      current_period_end: new Date(Date.now() + 86400000).toISOString(),
      cancel_at_period_end: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  });

  afterEach(() => {
    accessSpy.mockRestore();
    createClientSpy.mockRestore();
    createAdminClientSpy.mockRestore();
    assertSubSpy.mockRestore();
  });

  describe("GET /api/negocio/citas", () => {
    it("debería retornar 401 si no existe sesión de usuario activa", async () => {
      mockUser = null;
      const req = new NextRequest("http://localhost:3000/api/negocio/citas");
      const res = await getCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(401);
      expect(json.success).toBe(false);
      expect(json.error).toContain("No autorizado");
    });

    it("debería retornar 403 si el usuario autenticado no tiene un negocio registrado", async () => {
      mockNegocio = null;
      const req = new NextRequest("http://localhost:3000/api/negocio/citas");
      const res = await getCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(403);
      expect(json.success).toBe(false);
      expect(json.error).toContain("no tiene acceso");
    });

    it("debería retornar 402 si la suscripción del negocio ha expirado", async () => {
      assertSubSpy.mockRejectedValue(new guards.SubscriptionExpiredError());

      const req = new NextRequest("http://localhost:3000/api/negocio/citas");
      const res = await getCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(402);
      expect(json.success).toBe(false);
      expect(json.code).toBe("SUBSCRIPTION_EXPIRED");
    });

    it("debería retornar 400 si el filtro de estado contiene un valor no reconocido", async () => {
      const req = new NextRequest("http://localhost:3000/api/negocio/citas?estado=estado_invalido");
      const res = await getCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.code).toBe("INVALID_ESTADO");
    });

    it("debería retornar 400 si fechaInicio o fechaFin tienen formato inválido o fecha imposible", async () => {
      const req1 = new NextRequest("http://localhost:3000/api/negocio/citas?fechaInicio=15-09-2026");
      const res1 = await getCitasHandler(req1);
      expect(res1.status).toBe(400);

      const req2 = new NextRequest("http://localhost:3000/api/negocio/citas?fechaFin=2026/09/15");
      const res2 = await getCitasHandler(req2);
      expect(res2.status).toBe(400);

      for (const bad of ["2026-02-31", "2026-99-99", "2025-02-29"]) {
        const resBad = await getCitasHandler(
          new NextRequest(`http://localhost:3000/api/negocio/citas?fechaInicio=${bad}`),
        );
        expect(resBad.status).toBe(400);
        expect((await resBad.json()).code).toBe("INVALID_DATE_FORMAT");
      }
    });

    it("debería retornar 200 con la lista de citas sin filtros", async () => {
      const req = new NextRequest("http://localhost:3000/api/negocio/citas");
      const res = await getCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.ok).toBe(true);
      expect(Array.isArray(json.citas)).toBe(true);
      expect(json.citas.length).toBe(1);
      expect(json.citas[0].id).toBe("cita-1");
      expect(json.citas[0]).toMatchObject({
        cliente_nombre: "María",
        cliente_apellido: "López",
        hora_fin: "10:30:00",
        precio_total: 250,
      });
      expect(json.citas[0].cliente).toBeUndefined();

      // Validar que se filtró por negocio_id
      const negocioFilter = lastQueryBuilder.filters.find(
        (f) => f.type === "eq" && f.column === "negocio_id",
      );
      expect(negocioFilter).toBeDefined();
      expect(negocioFilter?.value).toBe("neg-456");
    });

    it("debería aplicar filtros opcionales de sucursalId, fechaInicio, fechaFin y estado", async () => {
      const req = new NextRequest(
        "http://localhost:3000/api/negocio/citas?sucursalId=suc-1&fechaInicio=2026-09-01&fechaFin=2026-09-30&estado=confirmada",
      );
      const res = await getCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);

      const sucFilter = lastQueryBuilder.filters.find(
        (f) => f.type === "eq" && f.column === "sucursal_id",
      );
      expect(sucFilter?.value).toBe("suc-1");

      const gteFilter = lastQueryBuilder.filters.find(
        (f) => f.type === "gte" && f.column === "fecha",
      );
      expect(gteFilter?.value).toBe("2026-09-01");

      const lteFilter = lastQueryBuilder.filters.find(
        (f) => f.type === "lte" && f.column === "fecha",
      );
      expect(lteFilter?.value).toBe("2026-09-30");

      const estadoFilter = lastQueryBuilder.filters.find(
        (f) => f.type === "eq" && f.column === "estado",
      );
      expect(estadoFilter?.value).toBe("confirmada");
    });

    it("debería retornar 500 con apiError si la consulta a base de datos falla", async () => {
      mockCitasError = new Error("DB Connection Error");

      const req = new NextRequest("http://localhost:3000/api/negocio/citas");
      const res = await getCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(500);
      expect(json.success).toBe(false);
      expect(json.error).toBeDefined();
    });
  });

  describe("PATCH /api/negocio/citas", () => {
    it("debería retornar 401 si no hay usuario autenticado", async () => {
      mockUser = null;
      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", nuevoEstado: "confirmada" }),
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(401);
      expect(json.success).toBe(false);
    });

    it("debería retornar 403 si el usuario no tiene negocio", async () => {
      mockNegocio = null;
      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", nuevoEstado: "confirmada" }),
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(403);
      expect(json.success).toBe(false);
    });

    it("debería retornar 402 si la suscripción ha expirado", async () => {
      assertSubSpy.mockRejectedValue(new guards.SubscriptionExpiredError());

      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", nuevoEstado: "confirmada" }),
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(402);
      expect(json.code).toBe("SUBSCRIPTION_EXPIRED");
    });

    it("debería retornar 400 si falta el parámetro citaId", async () => {
      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nuevoEstado: "confirmada" }),
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.code).toBe("MISSING_CITA_ID");
      expect(json.error).toContain("citaId es requerido");
    });

    it("debería retornar 400 si el nuevoEstado es inválido o no permitido", async () => {
      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", nuevoEstado: "pendiente_pago" }), // No permitido en PATCH
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.code).toBe("INVALID_ESTADO");
      expect(json.error).toContain("Estado inválido");
    });

    it("debería retornar 404 si la cita no existe o no pertenece al negocio", async () => {
      // Mock de cita inexistente para el negocio
      mockCitasData = null;

      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-inexistente", nuevoEstado: "completada" }),
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.code).toBe("CITA_NOT_FOUND");
      expect(json.error).toContain("Cita no encontrada");
    });

    it("debería actualizar exitosamente el estado de la cita y retornar 200", async () => {
      mockExistingCita = { id: "cita-1", estado: "confirmada" };
      const updatedCita = {
        id: "cita-1",
        negocio_id: "neg-456",
        estado: "completada",
        updated_at: new Date().toISOString(),
      };
      mockCitasData = updatedCita;

      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", nuevoEstado: "completada" }),
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.ok).toBe(true);
      expect(json.cita).toBeDefined();
      expect(json.cita.id).toBe("cita-1");
      expect(json.cita.estado).toBe("completada");
    });

    it("debería aceptar todas las transiciones válidas hacia confirmada, cancelada, completada y no_asistio", async () => {
      const casos = [
        { inicial: "pendiente_pago", nuevo: "confirmada" },
        { inicial: "pendiente_pago", nuevo: "cancelada" },
        { inicial: "confirmada", nuevo: "completada" },
        { inicial: "confirmada", nuevo: "cancelada" },
        { inicial: "confirmada", nuevo: "no_asistio" },
      ] as const;

      for (const caso of casos) {
        mockExistingCita = { id: "cita-1", estado: caso.inicial };
        mockCitasData = {
          id: "cita-1",
          negocio_id: "neg-456",
          estado: caso.nuevo,
        };

        const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ citaId: "cita-1", nuevoEstado: caso.nuevo }),
        });
        const res = await patchCitasHandler(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.cita.estado).toBe(caso.nuevo);
      }
    });

    it("debería rechazar transiciones inválidas y estados terminales con 409 INVALID_STATE_TRANSITION", async () => {
      const invalidos = [
        { inicial: "pendiente_pago", nuevo: "completada" },
        { inicial: "pendiente_pago", nuevo: "no_asistio" },
        { inicial: "completada", nuevo: "confirmada" },
        { inicial: "cancelada", nuevo: "confirmada" },
        { inicial: "no_asistio", nuevo: "completada" },
      ] as const;

      for (const caso of invalidos) {
        mockExistingCita = { id: "cita-1", estado: caso.inicial };
        const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ citaId: "cita-1", nuevoEstado: caso.nuevo }),
        });
        const res = await patchCitasHandler(req);
        const json = await res.json();

        expect(res.status).toBe(409);
        expect(json.code).toBe("INVALID_STATE_TRANSITION");
      }
    });

    it("debería guardar notas internas sin nuevoEstado y validar longitud/formato", async () => {
      mockExistingCita = { id: "cita-1", estado: "completada" };
      mockCitasData = {
        id: "cita-1",
        negocio_id: "neg-456",
        estado: "completada",
        notas_internas: "Cliente VIP",
      };

      const resOk = await patchCitasHandler(new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", notas: "  Cliente VIP  " }),
      }));
      expect(resOk.status).toBe(200);
      expect((lastQueryBuilder.updatePayload as Record<string, unknown>).notas_internas).toBe("Cliente VIP");
      expect((lastQueryBuilder.updatePayload as Record<string, unknown>).estado).toBeUndefined();

      const resClear = await patchCitasHandler(new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", notas_internas: "   " }),
      }));
      expect(resClear.status).toBe(200);
      expect((lastQueryBuilder.updatePayload as Record<string, unknown>).notas_internas).toBeNull();

      const resTooLong = await patchCitasHandler(new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", notas: "a".repeat(2001) }),
      }));
      expect(resTooLong.status).toBe(400);

      const resEmptyPayload = await patchCitasHandler(new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1" }),
      }));
      expect(resEmptyPayload.status).toBe(400);
    });

    it("debería traducir error GiST 23P01 a 409 SLOT_UNAVAILABLE", async () => {
      let callCount = 0;
      createAdminClientSpy.mockImplementation(() => ({
        from: (table: string) => {
          if (table !== "citas") return {} as unknown;
          callCount++;
          if (callCount === 1) {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({ data: { id: "cita-1", estado: "pendiente_pago" }, error: null }),
                  }),
                }),
              }),
            };
          }
          return {
            update: () => ({
              eq: () => ({
                eq: () => ({
                  select: () => ({
                    single: async () => ({ data: null, error: { code: "23P01", message: "exclusion" } }),
                  }),
                }),
              }),
            }),
          };
        },
      }) as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>);

      const res = await patchCitasHandler(new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", nuevoEstado: "confirmada" }),
      }));
      const json = await res.json();
      expect(res.status).toBe(409);
      expect(json.code).toBe("SLOT_UNAVAILABLE");
    });

    it("debería retornar 500 si ocurre un fallo al actualizar en base de datos", async () => {
      // Primera llamada para maybeSingle encuentra la cita
      let callCount = 0;
      createAdminClientSpy.mockImplementation(() => {
        return {
          from: (table: string) => {
            if (table === "negocios") {
              return {
                select: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({
                      data: mockNegocio,
                      error: null,
                    }),
                  }),
                }),
              };
            }
            if (table === "citas") {
              callCount++;
              if (callCount === 1) {
                // maybeSingle check
                return {
                  select: () => ({
                    eq: () => ({
                      eq: () => ({
                        maybeSingle: async () => ({
                          data: { id: "cita-1", estado: "confirmada" },
                          error: null,
                        }),
                      }),
                    }),
                  }),
                };
              }
              // update call
              return {
                update: () => ({
                  eq: () => ({
                    eq: () => ({
                      select: () => ({
                        single: async () => ({
                          data: null,
                          error: new Error("DB Update failure"),
                        }),
                      }),
                    }),
                  }),
                }),
              };
            }
            return {} as unknown;
          },
        } as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>;
      });

      const req = new NextRequest("http://localhost:3000/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citaId: "cita-1", nuevoEstado: "cancelada" }),
      });
      const res = await patchCitasHandler(req);
      const json = await res.json();

      expect(res.status).toBe(500);
      expect(json.success).toBe(false);
    });
  });
});
