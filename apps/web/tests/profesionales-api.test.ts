/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase fluent-client test doubles intentionally mirror dynamic SDK chains. */
import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { GET, POST, PATCH, DELETE } from "@/app/api/negocio/profesionales/route";
import * as supabaseServer from "@/lib/supabase/server";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";
import * as guards from "@/lib/payments/guards";

const SERV_1 = "11111111-1111-4111-8111-111111111111";
const SERV_2 = "22222222-2222-4222-8222-222222222222";
const SERV_FOREIGN = "99999999-9999-4999-8999-999999999999";

describe("Endpoints de Gestión de Profesionales - /api/negocio/profesionales", () => {
  let accessSpy: ReturnType<typeof spyOn>;
  let createClientSpy: ReturnType<typeof spyOn>;
  let getAdminClientSpy: ReturnType<typeof spyOn>;
  let assertSubSpy: ReturnType<typeof spyOn>;

  let mockUser: { id: string; email: string } | null = { id: "user-123", email: "owner@test.com" };
  let mockAuthError: Error | null = null;
  let mockNegocio: { id: string } | null = { id: "neg-456" };
  let mockNegocioError: Error | null = null;
  let mockRole: negocioAccess.NegocioRole = "owner";
  let requestedCapabilities: negocioAccess.NegocioCapability[] = [];

  let mockSucursalesList: Array<{ id: string; negocio_id: string }> = [];
  let mockProfesionalesList: Array<{
    id: string;
    sucursal_id: string;
    nombre: string;
    apellido: string;
    cargo: string;
    email: string | null;
    telefono: string | null;
    avatar_url: string | null;
    activo: boolean;
  }> = [];
  let mockRelacionesList: Array<{ profesional_id: string; servicio_id: string }> = [];
  let mockServiciosList: Array<{ id: string; negocio_id: string }> = [];
  let mockDbError: Error | null = null;
  let mockRelInsertError: Error | null = null;
  let mockUpdateError: { code?: string; message: string } | null = null;
  let mockScheduleRpcError: Error | null = null;
  let mockScheduleRpcPayload: Record<string, unknown> | null = null;
  let mockBranchScheduleRequired = false;

  beforeEach(() => {
    mockRole = "owner";
    requestedCapabilities = [];
    accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockImplementation(async (capability) => {
      requestedCapabilities.push(capability);
      if (!mockUser || mockAuthError) throw new negocioAccess.NegocioAccessError(401, "AUTH_REQUIRED", "No autorizado.");
      if (mockNegocioError) throw new negocioAccess.NegocioAccessError(503, "ACCESS_LOOKUP_FAILED", "Acceso no disponible.");
      if (!mockNegocio) throw new negocioAccess.NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "Esta cuenta no tiene acceso activo al negocio.");
      if (!negocioAccess.hasCapability({ role: mockRole }, capability)) {
        throw new negocioAccess.NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "No tienes permiso para realizar esta operación.");
      }
      return { user: mockUser, negocioId: mockNegocio.id, role: mockRole, sucursalId: null, profesionalId: null };
    });
    mockUser = { id: "user-123", email: "owner@test.com" };
    mockAuthError = null;
    mockNegocio = { id: "neg-456" };
    mockNegocioError = null;
    mockDbError = null;
    mockRelInsertError = null;
    mockUpdateError = null;
    mockScheduleRpcError = null;
    mockScheduleRpcPayload = null;
    mockBranchScheduleRequired = false;

    mockSucursalesList = [
      { id: "suc-1", negocio_id: "neg-456" },
      { id: "suc-2", negocio_id: "neg-456" },
    ];

    mockServiciosList = [
      { id: SERV_1, negocio_id: "neg-456" },
      { id: SERV_2, negocio_id: "neg-456" },
    ];

    mockProfesionalesList = [
      {
        id: "prof-1",
        sucursal_id: "suc-1",
        nombre: "Alejandro",
        apellido: "Vargas",
        cargo: "Especialista",
        email: "ale@barber.com",
        telefono: "+52 55 1111 2222",
        avatar_url: null,
        activo: true,
      },
      {
        id: "prof-2",
        sucursal_id: "suc-1",
        nombre: "Beatriz",
        apellido: "Luna",
        cargo: "Estilista",
        email: "beatriz@barber.com",
        telefono: "+52 55 3333 4444",
        avatar_url: null,
        activo: true,
      },
    ];

    mockRelacionesList = [
      { profesional_id: "prof-1", servicio_id: SERV_1 },
      { profesional_id: "prof-1", servicio_id: SERV_2 },
      { profesional_id: "prof-2", servicio_id: SERV_1 },
    ];

    createClientSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: { user: mockUser as any },
          error: mockAuthError as any,
        }),
      },
      from: () => {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => {
                if (mockNegocioError) return { data: null, error: mockNegocioError };
                return { data: mockNegocio, error: null };
              },
            }),
          }),
        } as any;
      },
    } as any);

    assertSubSpy = spyOn(guards, "assertActiveSubscription").mockResolvedValue({
      id: "sub-1",
      negocio_id: "neg-456",
      plan_nombre: "starter",
      estado: "active",
      limite_sucursales: 1,
      limite_profesionales: 3,
      current_period_end: new Date(Date.now() + 86400000).toISOString(),
    } as any);

    getAdminClientSpy = spyOn(supabaseAdmin, "getAdminClient").mockImplementation(() => {
      return {
        rpc: async (_name: string, payload: Record<string, unknown>) => {
          mockScheduleRpcPayload = payload;
          if (mockScheduleRpcError) return { data: null, error: mockScheduleRpcError };
          return { data: payload.p_horarios, error: null };
        },
        from: (table: string) => {
          return {
            select: (_fields?: string, options?: any) => {
              const builder: any = {
                eqFilters: [] as Array<{ col: string; val: any }>,
                inFilters: [] as Array<{ col: string; val: any[] }>,
                orderCol: null as string | null,

                eq(col: string, val: any) {
                  this.eqFilters.push({ col, val });
                  return this;
                },
                in(col: string, val: any[]) {
                  this.inFilters.push({ col, val });
                  return this;
                },
                order(col: string) {
                  this.orderCol = col;
                  return this;
                },
                maybeSingle: async () => {
                  if (mockDbError) return { data: null, error: mockDbError };
                  if (table === "sucursales") {
                    const idFilter = builder.eqFilters.find((f: any) => f.col === "id")?.val;
                    const item = mockSucursalesList.find((s) => s.id === idFilter);
                    return { data: item || null, error: null };
                  }
                  if (table === "profesionales") {
                    const idFilter = builder.eqFilters.find((f: any) => f.col === "id")?.val;
                    const inFilter = builder.inFilters.find((f: any) => f.col === "sucursal_id")?.val;
                    let item = mockProfesionalesList.find((p) => p.id === idFilter);
                    if (item && inFilter && !inFilter.includes(item.sucursal_id)) {
                      item = undefined;
                    }
                    return { data: item || null, error: null };
                  }
                  return { data: null, error: null };
                },
                single: async () => {
                  if (mockDbError) return { data: null, error: mockDbError };
                  return { data: null, error: null };
                },
                then: (resolve: any, reject?: any) => {
                  if (mockDbError) return Promise.resolve({ data: null, error: mockDbError }).then(resolve, reject);

                  if (options?.head && options?.count === "exact") {
                    if (table === "profesionales") {
                      const inFilter = builder.inFilters.find((f: any) => f.col === "sucursal_id")?.val || [];
                      const activeFilter = builder.eqFilters.find((f: any) => f.col === "activo")?.val;
                      const count = mockProfesionalesList.filter(
                        (p) => inFilter.includes(p.sucursal_id) && (activeFilter === undefined || p.activo === activeFilter),
                      ).length;
                      return Promise.resolve({ count, data: null, error: null }).then(resolve, reject);
                    }
                  }

                  if (table === "sucursales") {
                    return Promise.resolve({ data: mockSucursalesList, error: null }).then(resolve, reject);
                  }
                  if (table === "profesionales") {
                    let list = [...mockProfesionalesList];
                    const inFilter = builder.inFilters.find((f: any) => f.col === "sucursal_id")?.val;
                    if (inFilter) list = list.filter((p) => inFilter.includes(p.sucursal_id));
                    const activoFilter = builder.eqFilters.find((f: any) => f.col === "activo")?.val;
                    if (activoFilter !== undefined) list = list.filter((p) => p.activo === activoFilter);
                    return Promise.resolve({ data: list, error: null }).then(resolve, reject);
                  }
                  if (table === "profesional_servicios") {
                    const inFilter = builder.inFilters.find((f: any) => f.col === "profesional_id")?.val;
                    const eqFilter = builder.eqFilters.find((f: any) => f.col === "profesional_id")?.val;
                    let list = [...mockRelacionesList];
                    if (inFilter) list = list.filter((r) => inFilter.includes(r.profesional_id));
                    if (eqFilter) list = list.filter((r) => r.profesional_id === eqFilter);
                    return Promise.resolve({ data: list, error: null }).then(resolve, reject);
                  }
                  if (table === "servicios") {
                    const inFilter = builder.inFilters.find((f: any) => f.col === "id")?.val;
                    const negFilter = builder.eqFilters.find((f: any) => f.col === "negocio_id")?.val;
                    let list = [...mockServiciosList];
                    if (negFilter) list = list.filter((s) => s.negocio_id === negFilter);
                    if (inFilter) list = list.filter((s) => inFilter.includes(s.id));
                    return Promise.resolve({ data: list, error: null }).then(resolve, reject);
                  }
                  if (table === "horarios_profesional") {
                    return Promise.resolve({
                      data: [
                        { dia_semana: 1, hora_inicio: "08:30:00", hora_fin: "17:00:00" },
                        { dia_semana: 5, hora_inicio: "09:00:00", hora_fin: "14:00:00" },
                      ],
                      error: null,
                    }).then(resolve, reject);
                  }

                  return Promise.resolve({ data: [], error: null }).then(resolve, reject);
                },
              };
              return builder;
            },
            insert: (payload: any) => {
              const inserted = Array.isArray(payload) ? payload : [payload];
              return {
                select: () => ({
                  single: async () => {
                    if (table === "profesionales" && mockBranchScheduleRequired) {
                      return { data: null, error: new Error("BRANCH_SCHEDULE_REQUIRED") };
                    }
                    const p = inserted[0];
                    const created = {
                      id: "new-prof-id",
                      ...p,
                      created_at: new Date().toISOString(),
                      updated_at: new Date().toISOString(),
                    };
                    mockProfesionalesList.push(created);
                    return { data: created, error: null };
                  },
                }),
                then: (resolve: any) => {
                  if (table === "profesional_servicios") {
                    if (mockRelInsertError) {
                      const err = mockRelInsertError;
                      mockRelInsertError = null;
                      return Promise.resolve({ error: err }).then(resolve);
                    }
                    mockRelacionesList.push(...inserted);
                  }
                  return Promise.resolve({ error: null }).then(resolve);
                },
              };
            },
            update: (payload: any) => {
              return {
                eq: (_col: string, val: any) => ({
                  in() { return this; },
                  select: () => ({
                    single: async () => {
                      if (mockUpdateError) {
                        return { data: null, error: mockUpdateError };
                      }
                      const idx = mockProfesionalesList.findIndex((p) => p.id === val);
                      if (idx >= 0) {
                        mockProfesionalesList[idx] = { ...mockProfesionalesList[idx], ...payload };
                        return { data: mockProfesionalesList[idx], error: null };
                      }
                      return { data: null, error: new Error("Not found") };
                    },
                  }),
                }),
              };
            },
            delete: () => {
              return {
                eq: (_col: string, val: any) => {
                  if (table === "profesional_servicios") {
                    mockRelacionesList = mockRelacionesList.filter((r) => r.profesional_id !== val);
                  } else if (table === "profesionales") {
                    mockProfesionalesList = mockProfesionalesList.filter((p) => p.id !== val);
                  }
                  return Promise.resolve({ error: null });
                },
              };
            },
          } as any;
        },
      } as any;
    });
  });

  afterEach(() => {
    accessSpy.mockRestore();
    createClientSpy.mockRestore();
    getAdminClientSpy.mockRestore();
    assertSubSpy.mockRestore();
  });

  describe("RBAC staff:write en mutaciones", () => {
    it("permite al rol manager con staff:write en POST, PATCH y DELETE", async () => {
      mockRole = "manager";

      const postRes = await POST(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({ nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1" }),
      }));
      const patchRes = await PATCH(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({ id: "prof-1", nombre: "Cambio" }),
      }));
      const delRes = await DELETE(new NextRequest("http://localhost/api/negocio/profesionales?id=prof-1", {
        method: "DELETE",
      }));

      expect(postRes.status).not.toBe(403);
      expect(patchRes.status).not.toBe(403);
      expect(delRes.status).not.toBe(403);
      expect(requestedCapabilities).toEqual(["staff:write", "staff:write", "staff:write"]);
    });

    it("rechaza con 403 al rol professional sin staff:write", async () => {
      mockRole = "professional";

      const postRes = await POST(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({ nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1" }),
      }));

      expect(postRes.status).toBe(403);
    });
  });

  describe("GET /api/negocio/profesionales", () => {
    it("debe rechazar solicitudes no autenticadas con 401", async () => {
      mockUser = null;
      const req = new NextRequest("http://localhost/api/negocio/profesionales");
      const res = await GET(req);

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
    });

    it("debe retornar la lista de profesionales con sus servicios asignados", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales");
      const res = await GET(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.profesionales).toBeArray();
      expect(json.profesionales.length).toBe(2);

      const ale = json.profesionales.find((p: any) => p.id === "prof-1");
      expect(ale).toBeDefined();
      expect(ale.nombre).toBe("Alejandro");
      expect(ale.cargo).toBe("Especialista");
      expect(ale.serviciosIds).toEqual([SERV_1, SERV_2]);
    });

    it("debe filtrar por sucursalId si se envía en query params", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales?sucursalId=suc-1");
      const res = await GET(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.profesionales.length).toBe(2);
    });
  });

  describe("POST /api/negocio/profesionales", () => {
    it("debe rechazar campos faltantes obligatorios (nombre, apellido, sucursal)", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({ nombre: "" }),
      });
      const res = await POST(req);

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
    });

    it("debe rechazar email inválido, avatar_url inseguro y serviciosIds inválidos o ajenos", async () => {
      const badPayloads = [
        { nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1", email: "correo-invalido" },
        { nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1", avatar_url: "http://inseguro.com/a.png" },
        { nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1", avatar_url: "//evil.com/a.png" },
        { nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1", avatar_url: "javascript:alert(1)" },
        { nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1", serviciosIds: ["no-uuid"] },
        { nombre: "Elena", apellido: "Ríos", sucursal_id: "suc-1", serviciosIds: [SERV_FOREIGN] },
      ];

      for (const payload of badPayloads) {
        const res = await POST(new NextRequest("http://localhost/api/negocio/profesionales", {
          method: "POST",
          body: JSON.stringify(payload),
        }));
        expect(res.status).toBe(400);
      }
      expect(mockProfesionalesList).toHaveLength(2);
    });

    it("debe rechazar si la sucursal no pertenece al negocio", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({
          nombre: "Carlos",
          apellido: "Mendoza",
          sucursal_id: "suc-ajena",
        }),
      });
      const res = await POST(req);

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain("sucursal");
    });

    it("debe rechazar con 409 si se supera el límite de profesionales del plan", async () => {
      mockProfesionalesList.push({
        id: "prof-3",
        sucursal_id: "suc-1",
        nombre: "Carlos",
        apellido: "Pérez",
        cargo: "Especialista",
        email: null,
        telefono: null,
        avatar_url: null,
        activo: true,
      });

      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({
          nombre: "David",
          apellido: "Silva",
          sucursal_id: "suc-1",
          cargo: "Especialista",
          serviciosIds: [SERV_1],
        }),
      });
      const res = await POST(req);

      expect(res.status).toBe(409);
      const json = await res.json();
      expect(json.code).toBe("LIMIT_EXCEEDED");
    });

    it("hereda el horario de sucursal cuando no se envían horarios", async () => {
      const res = await POST(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({
          nombre: "Elena",
          apellido: "Ríos",
          sucursal_id: "suc-1",
          avatar_url: "/avatars/elena.png",
        }),
      }));

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(mockScheduleRpcPayload).toBeNull();
      expect(json.profesional.avatar_url).toBe("/avatars/elena.png");
      expect(json.profesional.horarios[0]).toEqual({
        dia_semana: 1,
        hora_inicio: "08:30:00",
        hora_fin: "17:00:00",
      });
    });

    it("persiste el horario elegido vía replace_professional_schedule al crear profesional", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({
          nombre: "Elena",
          apellido: "Ríos",
          sucursal_id: "suc-1",
          cargo: "Colorista Experta",
          email: "elena@barber.com",
          telefono: "+52 55 9999 8888",
          avatar_url: "https://cdn.example.com/elena.webp",
          serviciosIds: [SERV_1, SERV_2],
          horarios: [
            { dia_semana: 1, hora_inicio: "10:00", hora_fin: "17:00" },
            { dia_semana: 4, hora_inicio: "10:00", hora_fin: "17:00" },
          ],
        }),
      });
      const res = await POST(req);

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.profesional.serviciosIds).toEqual([SERV_1, SERV_2]);
      expect(mockScheduleRpcPayload).toEqual({
        p_profesional_id: "new-prof-id",
        p_horarios: [
          { dia_semana: 1, hora_inicio: "10:00", hora_fin: "17:00" },
          { dia_semana: 4, hora_inicio: "10:00", hora_fin: "17:00" },
        ],
      });
      expect(json.profesional.horarios).toEqual([
        { dia_semana: 1, hora_inicio: "10:00", hora_fin: "17:00" },
        { dia_semana: 4, hora_inicio: "10:00", hora_fin: "17:00" },
      ]);
    });

    it("revierte al profesional recién creado si falla asignar servicios o guardar horario", async () => {
      mockRelInsertError = new Error("rel insert failed");
      const failedServices = await POST(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({
          nombre: "Elena",
          apellido: "Ríos",
          sucursal_id: "suc-1",
          serviciosIds: [SERV_1],
        }),
      }));
      expect(failedServices.status).toBe(500);
      expect(mockProfesionalesList.find((p) => p.id === "new-prof-id")).toBeUndefined();

      mockScheduleRpcError = new Error("rpc schedule failed");
      const failedSchedule = await POST(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "POST",
        body: JSON.stringify({
          nombre: "Elena",
          apellido: "Ríos",
          sucursal_id: "suc-1",
          horarios: [{ dia_semana: 1, hora_inicio: "10:00", hora_fin: "17:00" }],
        }),
      }));
      expect(failedSchedule.status).toBe(500);
      expect(mockProfesionalesList.find((p) => p.id === "new-prof-id")).toBeUndefined();
    });

    it("devuelve 409 si la sucursal todavía no tiene horario", async () => {
      mockBranchScheduleRequired = true;
      const response = await POST(new NextRequest(
        "http://localhost/api/negocio/profesionales",
        {
          method: "POST",
          body: JSON.stringify({
            nombre: "Elena",
            apellido: "Ríos",
            sucursal_id: "suc-1",
          }),
        },
      ));

      expect(response.status).toBe(409);
      expect((await response.json()).code).toBe("BRANCH_SCHEDULE_REQUIRED");
    });
  });

  describe("PATCH /api/negocio/profesionales", () => {
    it("debe rechazar peticiones sin id", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({ nombre: "Nuevo Nombre" }),
      });
      const res = await PATCH(req);

      expect(res.status).toBe(400);
    });

    it("debe rechazar actualizar profesionales que no pertenecen al negocio", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({
          id: "prof-inexistente",
          nombre: "Nuevo Nombre",
        }),
      });
      const res = await PATCH(req);

      expect(res.status).toBe(404);
    });

    it("valida serviciosIds antes de actualizar perfil y restaura asignaciones si falla el insert", async () => {
      const badServices = await PATCH(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({
          id: "prof-1",
          nombre: "No Debe Cambiar",
          serviciosIds: [SERV_FOREIGN],
        }),
      }));
      expect(badServices.status).toBe(400);
      expect(mockProfesionalesList.find((p) => p.id === "prof-1")?.nombre).toBe("Alejandro");

      mockRelInsertError = new Error("insert rel failed");
      const failedSync = await PATCH(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({
          id: "prof-1",
          serviciosIds: [SERV_1],
        }),
      }));
      expect(failedSync.status).toBe(500);
      expect(mockRelacionesList.filter((r) => r.profesional_id === "prof-1").map((r) => r.servicio_id)).toEqual([
        SERV_1,
        SERV_2,
      ]);
    });

    it("traduce conflictos 23503 y 23505 a 409 en PATCH", async () => {
      mockUpdateError = { code: "23503", message: "fk citas" };
      const fkRes = await PATCH(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({ id: "prof-1", sucursal_id: "suc-2" }),
      }));
      expect(fkRes.status).toBe(409);
      expect((await fkRes.json()).code).toBe("STAFF_HISTORY_SCOPE_LOCKED");

      mockUpdateError = { code: "23505", message: "unique user" };
      const dupRes = await PATCH(new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({ id: "prof-1", sucursal_id: "suc-2" }),
      }));
      expect(dupRes.status).toBe(409);
      expect((await dupRes.json()).code).toBe("STAFF_ALREADY_EXISTS");
    });

    it("debe actualizar perfil y sincronizar servicios asignados", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({
          id: "prof-1",
          nombre: "Alejandro Modificado",
          cargo: "Gerente y Barbero",
          serviciosIds: [SERV_1],
        }),
      });
      const res = await PATCH(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.profesional.nombre).toBe("Alejandro Modificado");
      expect(json.profesional.cargo).toBe("Gerente y Barbero");
      expect(json.profesional.serviciosIds).toEqual([SERV_1]);
    });

    it("debe permitir desactivar un profesional (activo = false)", async () => {
      const req = new NextRequest("http://localhost/api/negocio/profesionales", {
        method: "PATCH",
        body: JSON.stringify({
          id: "prof-1",
          activo: false,
        }),
      });
      const res = await PATCH(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.profesional.activo).toBe(false);
    });
  });
});
