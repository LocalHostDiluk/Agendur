import { afterEach, beforeAll, describe, expect, it, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as nextHeaders from "next/headers";
import { POST as switchBusinessHandler } from "@/app/api/auth/business/route";
import {
  DELETE as deleteSpecialScheduleHandler,
  GET as getSpecialScheduleHandler,
  PUT as putSpecialScheduleHandler,
} from "@/app/api/negocio/horarios-especiales/route";
import {
  GET as getSuscripcionHandler,
  POST as postSuscripcionHandler,
} from "@/app/api/negocio/suscripcion/route";
import { POST as portalHandler } from "@/app/api/negocio/suscripcion/portal/route";
import * as negocioAccessModule from "@/lib/auth/negocio-access";
import {
  ManualGatewayAdapter,
  getStripeClient,
} from "@/lib/payments";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import * as supabaseServerModule from "@/lib/supabase/server";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import type { Suscripcion } from "@/lib/types";

type Restorable = { mockRestore: () => void };

const BRANCH_A = "11111111-1111-4111-8111-111111111111";
const BRANCH_B = "22222222-2222-4222-8222-222222222222";
const PROF_A = "33333333-3333-4333-8333-333333333333";
const PROF_B = "44444444-4444-4444-8444-444444444444";
const NEGOCIO_ID = "neg-1";

function createRestorerRegistry() {
  const restorables: Restorable[] = [];
  const envRestore: Array<() => void> = [];

  function track<T extends Restorable>(spy: T): T {
    restorables.push(spy);
    return spy;
  }

  function setEnvTemp(key: string, value: string) {
    const previous = process.env[key];
    process.env[key] = value;
    envRestore.push(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }

  function restoreAll() {
    while (restorables.length > 0) {
      restorables.pop()?.mockRestore();
    }
    while (envRestore.length > 0) {
      envRestore.pop()?.();
    }
  }

  return { track, setEnvTemp, restoreAll };
}

function makeSuscripcion(overrides: Partial<Suscripcion> = {}): Suscripcion {
  const now = Date.now();
  return {
    id: "sub-1",
    negocio_id: NEGOCIO_ID,
    plan_nombre: "pro",
    intervalo: "mensual",
    limite_sucursales: 3,
    limite_profesionales: 10,
    estado: "active",
    pasarela: "stripe",
    customer_external_id: "cus_123",
    subscription_external_id: "sub_ext_123",
    trial_ends_at: null,
    current_period_start: new Date(now - 86400 * 1000).toISOString(),
    current_period_end: new Date(now + 86400 * 1000 * 15).toISOString(),
    cancel_at_period_end: false,
    notas_admin: null,
    created_at: new Date(now - 86400 * 1000 * 30).toISOString(),
    updated_at: new Date(now).toISOString(),
    ...overrides,
  };
}

function makeQueryResult<T>(data: T, error: { message: string } | null = null) {
  return Promise.resolve({ data, error });
}

function makeThenableBuilder<T>(
  resolveValue: (filters: Array<{ op: string; col: string; val: unknown }>) => {
    data?: T;
    count?: number | null;
    error: { message: string } | null;
  },
) {
  const filters: Array<{ op: string; col: string; val: unknown }> = [];
  const builder = {
    select: () => builder,
    delete: () => builder,
    update: () => builder,
    upsert: () => builder,
    eq: (col: string, val: unknown) => {
      filters.push({ op: "eq", col, val });
      return builder;
    },
    in: (col: string, val: unknown) => {
      filters.push({ op: "in", col, val });
      return builder;
    },
    is: (col: string, val: unknown) => {
      filters.push({ op: "is", col, val });
      return builder;
    },
    order: () => builder,
    maybeSingle: async () => resolveValue(filters),
    single: async () => resolveValue(filters),
    then: (
      onFulfilled?: (val: ReturnType<typeof resolveValue>) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(resolveValue(filters)).then(onFulfilled, onRejected),
  };
  return builder;
}

function mockRealAuthRole(
  registry: ReturnType<typeof createRestorerRegistry>,
  options: {
    userId?: string;
    email?: string;
    owned?: Array<{ id: string; nombre_comercial: string }>;
    collaborators?: Array<{ negocio_id: string; sucursal_id: string | null; rol: string }>;
    professionals?: Array<{ id: string; sucursal_id: string }>;
    branches?: Array<{ id: string; negocio_id: string }>;
    businesses?: Array<{ id: string; nombre_comercial: string }>;
  },
) {
  registry.track(
    spyOn(supabaseServerModule, "createClient").mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: options.userId ?? "user-1",
              email: options.email ?? "user@test.com",
            },
          },
          error: null,
        }),
      },
    } as unknown as Awaited<ReturnType<typeof supabaseServerModule.createClient>>),
  );

  registry.track(
    spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
      from(table: string) {
        if (table === "negocios") {
          return makeThenableBuilder((filters) => {
            const isOwnedQuery = filters.some((f) => f.col === "owner_id");
            return {
              data: isOwnedQuery ? (options.owned ?? []) : (options.businesses ?? []),
              error: null,
            };
          });
        }
        if (table === "colaboradores") {
          return makeThenableBuilder(() => ({
            data: options.collaborators ?? [],
            error: null,
          }));
        }
        if (table === "profesionales") {
          return makeThenableBuilder(() => ({
            data: options.professionals ?? [],
            error: null,
          }));
        }
        if (table === "sucursales") {
          return makeThenableBuilder(() => ({
            data: options.branches ?? [],
            error: null,
          }));
        }
        throw new Error(`Tabla inesperada en mockRealAuthRole: ${table}`);
      },
    } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
  );
}

function mockNegocioLookup(
  registry: ReturnType<typeof createRestorerRegistry>,
  negocioRow: { id: string; nombre_comercial: string; slug: string } | null,
) {
  registry.track(
    spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () => makeQueryResult(negocioRow),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
  );
}

describe("Route Handlers Coverage (INC-13)", () => {
  const registry = createRestorerRegistry();

  beforeAll(() => {
    // Inicializar el singleton real antes de cualquier spyOn(createAdminClient) para no contaminar cachedAdminClient.
    supabaseAdminModule.getAdminClient();
  });

  afterEach(() => {
    registry.restoreAll();
  });

  describe("POST /api/auth/business", () => {
    it("rechaza con 403 cuando el header Origin no coincide con el origen de la petición o falta", async () => {
      const clientSpy = registry.track(spyOn(supabaseServerModule, "createClient"));

      const mismatched = await switchBusinessHandler(
        new Request("http://localhost:3000/api/auth/business", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://attacker.example",
          },
          body: JSON.stringify({ negocioId: NEGOCIO_ID }),
        }),
      );
      expect(mismatched.status).toBe(403);
      expect(await mismatched.json()).toEqual({
        success: false,
        ok: false,
        error: "Origen no permitido.",
      });

      const missingOrigin = await switchBusinessHandler(
        new Request("http://localhost:3000/api/auth/business", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ negocioId: NEGOCIO_ID }),
        }),
      );
      expect(missingOrigin.status).toBe(403);
      expect(clientSpy).not.toHaveBeenCalled();
    });

    it("rechaza con 401 cuando auth.getUser() no devuelve sesión activa", async () => {
      registry.track(
        spyOn(supabaseServerModule, "createClient").mockResolvedValue({
          auth: {
            getUser: async () => ({ data: { user: null }, error: null }),
          },
        } as unknown as Awaited<ReturnType<typeof supabaseServerModule.createClient>>),
      );

      const response = await switchBusinessHandler(
        new Request("http://localhost:3000/api/auth/business", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ negocioId: NEGOCIO_ID }),
        }),
      );

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        success: false,
        ok: false,
        error: "No autorizado.",
      });
    });

    it("rechaza con 403 cuando el negocioId enviado no pertenece a listNegocioAccess(user)", async () => {
      registry.track(
        spyOn(supabaseServerModule, "createClient").mockResolvedValue({
          auth: {
            getUser: async () => ({
              data: { user: { id: "user-1", email: "user@test.com" } },
              error: null,
            }),
          },
        } as unknown as Awaited<ReturnType<typeof supabaseServerModule.createClient>>),
      );
      registry.track(
        spyOn(negocioAccessModule, "listNegocioAccess").mockResolvedValue([
          {
            user: { id: "user-1", email: "user@test.com" },
            negocioId: "neg-propio",
            nombre: "Negocio Propio",
            role: "owner",
            sucursalId: null,
            profesionalId: null,
          },
        ]),
      );
      const setCalls: unknown[] = [];
      registry.track(
        spyOn(nextHeaders, "cookies").mockResolvedValue({
          set: (...args: unknown[]) => {
            setCalls.push(args);
          },
        } as unknown as Awaited<ReturnType<typeof nextHeaders.cookies>>),
      );

      const response = await switchBusinessHandler(
        new Request("http://localhost:3000/api/auth/business", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ negocioId: "neg-ajeno" }),
        }),
      );

      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({
        success: false,
        ok: false,
        error: "Acceso denegado.",
      });
      expect(setCalls).toHaveLength(0);
    });

    it("responde 200 y setea la cookie agendur_business con httpOnly, sameSite=lax y path=/ cuando el usuario tiene acceso", async () => {
      registry.track(
        spyOn(supabaseServerModule, "createClient").mockResolvedValue({
          auth: {
            getUser: async () => ({
              data: { user: { id: "user-1", email: "user@test.com" } },
              error: null,
            }),
          },
        } as unknown as Awaited<ReturnType<typeof supabaseServerModule.createClient>>),
      );
      const listSpy = registry.track(
        spyOn(negocioAccessModule, "listNegocioAccess").mockResolvedValue([
          {
            user: { id: "user-1", email: "user@test.com" },
            negocioId: "neg-1",
            nombre: "Negocio Uno",
            role: "owner",
            sucursalId: null,
            profesionalId: null,
          },
          {
            user: { id: "user-1", email: "user@test.com" },
            negocioId: "neg-2",
            nombre: "Negocio Dos",
            role: "manager",
            sucursalId: BRANCH_A,
            profesionalId: null,
          },
        ]),
      );
      const recordedCookies: Array<{
        name: string;
        value: string;
        options?: Record<string, unknown>;
      }> = [];
      registry.track(
        spyOn(nextHeaders, "cookies").mockResolvedValue({
          set: (name: string, value: string, options?: Record<string, unknown>) => {
            recordedCookies.push({ name, value, options });
          },
        } as unknown as Awaited<ReturnType<typeof nextHeaders.cookies>>),
      );

      const response = await switchBusinessHandler(
        new Request("http://localhost:3000/api/auth/business", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ negocioId: "neg-2" }),
        }),
      );

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        success: true,
        ok: true,
        negocioId: "neg-2",
      });
      expect(listSpy).toHaveBeenCalledTimes(1);
      expect(recordedCookies).toHaveLength(1);
      expect(recordedCookies[0]).toEqual({
        name: "agendur_business",
        value: "neg-2",
        options: {
          httpOnly: true,
          secure: false,
          sameSite: "lax",
          path: "/",
          maxAge: 7 * 86400,
        },
      });
    });
  });

  describe("GET, PUT y DELETE /api/negocio/horarios-especiales", () => {
    const ownerAccess: NegocioAccess = {
      user: { id: "owner-1", email: "owner@test.com" },
      negocioId: NEGOCIO_ID,
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    };

    it("GET 200 para tipo=profesional mapea hora_inicio->inicio y hora_fin->fin", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      let queriedTable = "";
      let queriedColumns = "";
      const capturedFilters: Array<{ col: string; val: unknown }> = [];

      registry.track(
        spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
          from(table: string) {
            if (table === "profesionales") {
              return {
                select: () => ({
                  eq: () => ({
                    maybeSingle: () => makeQueryResult({ id: PROF_A, sucursal_id: BRANCH_A }),
                  }),
                }),
              };
            }
            if (table === "sucursales") {
              return {
                select: () => ({
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: () => makeQueryResult({ id: BRANCH_A }),
                    }),
                  }),
                }),
              };
            }
            if (table === "excepciones_horario_profesional") {
              queriedTable = table;
              const rows = [
                {
                  id: "exc-p1",
                  fecha: "2030-05-10",
                  cerrado: false,
                  hora_inicio: "10:00",
                  hora_fin: "14:00",
                  motivo: "Turno matutino",
                },
                {
                  id: "exc-p2",
                  fecha: "2030-05-10",
                  cerrado: false,
                  hora_inicio: "16:00",
                  hora_fin: "19:00",
                  motivo: "Turno vespertino",
                },
              ];
              const builder = {
                select: (cols: string) => {
                  queriedColumns = cols;
                  return builder;
                },
                eq: (col: string, val: unknown) => {
                  capturedFilters.push({ col, val });
                  return builder;
                },
                order: () => builder,
                then: (
                  resolve: (val: unknown) => unknown,
                  reject?: (err: unknown) => unknown,
                ) => Promise.resolve({ data: rows, error: null }).then(resolve, reject),
              };
              return builder;
            }
            throw new Error(`Tabla inesperada: ${table}`);
          },
        } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
      );

      const response = await getSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=profesional&recursoId=${PROF_A}&fecha=2030-05-10`,
        ),
      );

      expect(response.status).toBe(200);
      expect(queriedTable).toBe("excepciones_horario_profesional");
      expect(queriedColumns).toContain("hora_inicio");
      expect(queriedColumns).toContain("hora_fin");
      expect(capturedFilters).toEqual([
        { col: "profesional_id", val: PROF_A },
        { col: "fecha", val: "2030-05-10" },
      ]);
      expect(await response.json()).toEqual({
        success: true,
        ok: true,
        excepciones: [
          {
            id: "exc-p1",
            fecha: "2030-05-10",
            cerrado: false,
            inicio: "10:00",
            fin: "14:00",
            motivo: "Turno matutino",
          },
          {
            id: "exc-p2",
            fecha: "2030-05-10",
            cerrado: false,
            inicio: "16:00",
            fin: "19:00",
            motivo: "Turno vespertino",
          },
        ],
      });
    });

    it("GET 404 cuando el recurso no pertenece al negocio o está fuera del alcance sucursalId/profesionalId", async () => {
      let currentAccess: NegocioAccess = ownerAccess;
      let profData: { id: string; sucursal_id: string } | null = {
        id: PROF_A,
        sucursal_id: BRANCH_A,
      };
      let branchBelongsToBusiness = false;

      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockImplementation(
          async () => currentAccess,
        ),
      );
      registry.track(
        spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
          from(table: string) {
            if (table === "profesionales") {
              return {
                select: () => ({
                  eq: () => ({
                    maybeSingle: () => makeQueryResult(profData),
                  }),
                }),
              };
            }
            if (table === "sucursales") {
              return {
                select: () => ({
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: () =>
                        makeQueryResult(branchBelongsToBusiness ? { id: BRANCH_B } : null),
                    }),
                  }),
                }),
              };
            }
            throw new Error(`No debe consultar ${table} cuando resolveResource falla`);
          },
        } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
      );

      // 1. Sucursal ajena al negocio
      branchBelongsToBusiness = false;
      const foreignBranchRes = await getSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${BRANCH_B}`,
        ),
      );
      expect(foreignBranchRes.status).toBe(404);

      // 2. Profesional inexistente
      profData = null;
      const missingProfRes = await getSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=profesional&recursoId=${PROF_A}`,
        ),
      );
      expect(missingProfRes.status).toBe(404);

      // 3. Sucursal pertenece al negocio, pero recepcionista está acotado a BRANCH_A y solicita BRANCH_B
      branchBelongsToBusiness = true;
      currentAccess = {
        user: { id: "recep-1" },
        negocioId: NEGOCIO_ID,
        role: "receptionist",
        sucursalId: BRANCH_A,
        profesionalId: null,
        sucursalIds: [BRANCH_A],
      };
      const outOfBranchScopeRes = await getSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${BRANCH_B}`,
        ),
      );
      expect(outOfBranchScopeRes.status).toBe(404);

      // 4. Profesional pertenece al negocio y sede permitida, pero está fuera de profesionalIds
      profData = { id: PROF_B, sucursal_id: BRANCH_A };
      currentAccess = {
        user: { id: "prof-user-1" },
        negocioId: NEGOCIO_ID,
        role: "professional",
        sucursalId: BRANCH_A,
        profesionalId: PROF_A,
        sucursalIds: [BRANCH_A],
        profesionalIds: [PROF_A],
      };
      const outOfProfScopeRes = await getSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=profesional&recursoId=${PROF_B}`,
        ),
      );
      expect(outOfProfScopeRes.status).toBe(404);
    });

    it("GET 403 ante NegocioAccessError cuando la cuenta carece de acceso activo", async () => {
      mockRealAuthRole(registry, {
        userId: "user-sin-negocio",
        owned: [],
        collaborators: [],
        professionals: [],
      });

      const response = await getSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${BRANCH_A}`,
        ),
      );

      expect(response.status).toBe(403);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.ok).toBe(false);
      expect(json.code).toBe("BUSINESS_ACCESS_DENIED");
    });

    it("PUT 200 invoca rpc('replace_special_schedule') para bloques válidos y cierre total", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      const rpcCalls: Array<{ fn: string; params: Record<string, unknown> }> = [];

      registry.track(
        spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
          from(table: string) {
            if (table === "profesionales") {
              return {
                select: () => ({
                  eq: () => ({
                    maybeSingle: () => makeQueryResult({ id: PROF_A, sucursal_id: BRANCH_A }),
                  }),
                }),
              };
            }
            if (table === "sucursales") {
              return {
                select: () => ({
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: () => makeQueryResult({ id: BRANCH_A }),
                    }),
                  }),
                }),
              };
            }
            throw new Error(`Tabla inesperada en PUT: ${table}`);
          },
          rpc: async (fn: string, params: Record<string, unknown>) => {
            rpcCalls.push({ fn, params });
            return {
              data: [{ id: "exc-saved", fecha: params.p_fecha, cerrado: params.p_cerrado }],
              error: null,
            };
          },
        } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
      );

      // Caso 1: bloques válidos (incluso desordenados en input -> normalizados por parseSpecialSchedule)
      const blocksRes = await putSpecialScheduleHandler(
        new NextRequest("http://localhost:3000/api/negocio/horarios-especiales", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo: "profesional",
            recursoId: PROF_A,
            fecha: "2030-06-15",
            cerrado: false,
            motivo: "  Horario partido  ",
            bloques: [
              { inicio: "15:00", fin: "18:00" },
              { inicio: "09:00", fin: "12:00" },
            ],
          }),
        }),
      );
      expect(blocksRes.status).toBe(200);
      expect(await blocksRes.json()).toEqual({
        success: true,
        ok: true,
        excepciones: [{ id: "exc-saved", fecha: "2030-06-15", cerrado: false }],
      });

      // Caso 2: cierre total sin bloques
      const closedRes = await putSpecialScheduleHandler(
        new NextRequest("http://localhost:3000/api/negocio/horarios-especiales", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo: "sucursal",
            recursoId: BRANCH_A,
            fecha: "2030-12-25",
            cerrado: true,
            motivo: "Festivo",
            bloques: [],
          }),
        }),
      );
      expect(closedRes.status).toBe(200);
      expect(rpcCalls).toEqual([
        {
          fn: "replace_special_schedule",
          params: {
            p_tipo: "profesional",
            p_recurso_id: PROF_A,
            p_fecha: "2030-06-15",
            p_cerrado: false,
            p_motivo: "Horario partido",
            p_bloques: [
              { inicio: "09:00", fin: "12:00" },
              { inicio: "15:00", fin: "18:00" },
            ],
          },
        },
        {
          fn: "replace_special_schedule",
          params: {
            p_tipo: "sucursal",
            p_recurso_id: BRANCH_A,
            p_fecha: "2030-12-25",
            p_cerrado: true,
            p_motivo: "Festivo",
            p_bloques: [],
          },
        },
      ]);
    });

    it("PUT 404 cuando el recurso no pertenece al negocio sin invocar rpc", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      let rpcCalled = false;
      registry.track(
        spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
          from: () => ({
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: () => makeQueryResult(null),
                }),
              }),
            }),
          }),
          rpc: async () => {
            rpcCalled = true;
            return { data: [], error: null };
          },
        } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
      );

      const response = await putSpecialScheduleHandler(
        new NextRequest("http://localhost:3000/api/negocio/horarios-especiales", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo: "sucursal",
            recursoId: BRANCH_B,
            fecha: "2030-06-20",
            cerrado: true,
            bloques: [],
          }),
        }),
      );

      expect(response.status).toBe(404);
      expect(rpcCalled).toBe(false);
    });

    it("PUT 403 cuando el rol carece de branches:write (receptionist y professional)", async () => {
      for (const roleCase of [
        {
          collaborators: [{ negocio_id: NEGOCIO_ID, sucursal_id: BRANCH_A, rol: "recepcionista" }],
          professionals: [],
        },
        {
          collaborators: [],
          professionals: [{ id: PROF_A, sucursal_id: BRANCH_A }],
        },
      ]) {
        mockRealAuthRole(registry, {
          userId: "staff-1",
          owned: [],
          collaborators: roleCase.collaborators,
          professionals: roleCase.professionals,
          branches: [{ id: BRANCH_A, negocio_id: NEGOCIO_ID }],
          businesses: [{ id: NEGOCIO_ID, nombre_comercial: "Mi Negocio" }],
        });

        const response = await putSpecialScheduleHandler(
          new NextRequest("http://localhost:3000/api/negocio/horarios-especiales", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tipo: "sucursal",
              recursoId: BRANCH_A,
              fecha: "2030-06-20",
              cerrado: true,
              bloques: [],
            }),
          }),
        );

        expect(response.status).toBe(403);
        const json = await response.json();
        expect(json.code).toBe("BUSINESS_ACCESS_DENIED");
        registry.restoreAll();
      }
    });

    it("DELETE 200 elimina excepciones por tipo, recursoId y fecha válida", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      const deletedCalls: Array<{
        table: string;
        filters: Array<{ col: string; val: unknown }>;
      }> = [];

      registry.track(
        spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
          from(table: string) {
            if (table === "profesionales") {
              return {
                select: () => ({
                  eq: () => ({
                    maybeSingle: () => makeQueryResult({ id: PROF_A, sucursal_id: BRANCH_A }),
                  }),
                }),
              };
            }
            if (table === "sucursales") {
              return {
                select: () => ({
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: () => makeQueryResult({ id: BRANCH_A }),
                    }),
                  }),
                }),
              };
            }
            if (
              table === "excepciones_horario_sucursal" ||
              table === "excepciones_horario_profesional"
            ) {
              const filters: Array<{ col: string; val: unknown }> = [];
              const builder = {
                delete: () => builder,
                eq: (col: string, val: unknown) => {
                  filters.push({ col, val });
                  return builder;
                },
                then: (
                  resolve: (val: unknown) => unknown,
                  reject?: (err: unknown) => unknown,
                ) => {
                  deletedCalls.push({ table, filters });
                  return Promise.resolve({ error: null }).then(resolve, reject);
                },
              };
              return builder;
            }
            throw new Error(`Tabla inesperada en DELETE: ${table}`);
          },
        } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
      );

      const delBranch = await deleteSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${BRANCH_A}&fecha=2030-07-01`,
          { method: "DELETE" },
        ),
      );
      expect(delBranch.status).toBe(200);
      expect(await delBranch.json()).toEqual({ success: true, ok: true, deleted: true });

      const delProf = await deleteSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=profesional&recursoId=${PROF_A}&fecha=2030-07-02`,
          { method: "DELETE" },
        ),
      );
      expect(delProf.status).toBe(200);
      expect(await delProf.json()).toEqual({ success: true, ok: true, deleted: true });

      expect(deletedCalls).toEqual([
        {
          table: "excepciones_horario_sucursal",
          filters: [
            { col: "sucursal_id", val: BRANCH_A },
            { col: "fecha", val: "2030-07-01" },
          ],
        },
        {
          table: "excepciones_horario_profesional",
          filters: [
            { col: "profesional_id", val: PROF_A },
            { col: "fecha", val: "2030-07-02" },
          ],
        },
      ]);
    });

    it("DELETE 400 cuando falta fecha y 404 cuando el recurso no pertenece al negocio", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      let deleteCalled = false;
      registry.track(
        spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
          from: (table: string) => {
            if (table === "sucursales") {
              return {
                select: () => ({
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: () => makeQueryResult(null),
                    }),
                  }),
                }),
              };
            }
            return {
              delete: () => {
                deleteCalled = true;
                return makeThenableBuilder(() => ({ error: null }));
              },
            };
          },
        } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>),
      );

      const missingDate = await deleteSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${BRANCH_A}`,
          { method: "DELETE" },
        ),
      );
      expect(missingDate.status).toBe(400);
      expect((await missingDate.json()).success).toBe(false);

      const notFound = await deleteSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${BRANCH_B}&fecha=2030-07-01`,
          { method: "DELETE" },
        ),
      );
      expect(notFound.status).toBe(404);
      expect(deleteCalled).toBe(false);

      registry.restoreAll();
      mockRealAuthRole(registry, {
        userId: "recep-1",
        owned: [],
        collaborators: [{ negocio_id: NEGOCIO_ID, sucursal_id: BRANCH_A, rol: "receptionist" }],
        businesses: [{ id: NEGOCIO_ID, nombre_comercial: "Mi Negocio" }],
      });
      const forbidden = await deleteSpecialScheduleHandler(
        new NextRequest(
          `http://localhost:3000/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${BRANCH_A}&fecha=2030-07-01`,
          { method: "DELETE" },
        ),
      );
      expect(forbidden.status).toBe(403);
      expect((await forbidden.json()).code).toBe("BUSINESS_ACCESS_DENIED");
    });
  });

  describe("GET/POST /api/negocio/suscripcion y POST /api/negocio/suscripcion/portal", () => {
    const ownerAccess: NegocioAccess = {
      user: { id: "owner-1", email: "owner@test.com" },
      negocioId: NEGOCIO_ID,
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    };
    const defaultNegocio = {
      id: NEGOCIO_ID,
      nombre_comercial: "Clínica Agendur",
      slug: "clinica-agendur",
    };

    it("GET /api/negocio/suscripcion 200 retorna negocio, suscripcion y métricas de uso", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      const suscripcionRow = makeSuscripcion();

      mockNegocioLookup(registry, defaultNegocio);

      registry.track(
        spyOn(supabaseAdminModule.getAdminClient(), "from").mockImplementation(
          ((table: string) => {
            if (table === "suscripciones") {
              return makeThenableBuilder(() => ({ data: suscripcionRow, error: null }));
            }
            if (table === "sucursales") {
              return {
                select: (_cols: string, opts?: { count?: string; head?: boolean }) =>
                  makeThenableBuilder((filters) => {
                    if (opts?.head) {
                      const isActiveFilter = filters.some(
                        (f) => f.col === "activa" && f.val === true,
                      );
                      return { count: isActiveFilter ? 1 : 2, error: null };
                    }
                    return {
                      data: [{ id: BRANCH_A }, { id: BRANCH_B }],
                      error: null,
                    };
                  }),
              };
            }
            if (table === "profesionales") {
              return makeThenableBuilder(() => ({ count: 4, error: null }));
            }
            throw new Error(`Tabla inesperada en GET suscripcion: ${table}`);
          }) as never,
        ),
      );

      const response = await getSuscripcionHandler();
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.ok).toBe(true);
      expect(json.data).toMatchObject({
        negocio: defaultNegocio,
        suscripcion: suscripcionRow,
        sucursales_usadas: 1,
        sucursales_creadas: 2,
        sucursales_limite: 3,
        sucursales_disponibles: 2,
        profesionales_usados: 4,
        profesionales_limite: 10,
        profesionales_disponibles: 6,
        esta_vencida: false,
      });
      expect(json.data.dias_restantes).toBeGreaterThanOrEqual(14);
    });

    it("GET /api/negocio/suscripcion retorna 404 cuando el negocio no existe y 403 sin billing:read", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      mockNegocioLookup(registry, null);

      const res404 = await getSuscripcionHandler();
      expect(res404.status).toBe(404);
      expect((await res404.json()).ok).toBe(false);

      registry.restoreAll();

      mockRealAuthRole(registry, {
        userId: "manager-1",
        owned: [],
        collaborators: [{ negocio_id: NEGOCIO_ID, sucursal_id: BRANCH_A, rol: "manager" }],
        businesses: [{ id: NEGOCIO_ID, nombre_comercial: "Clínica Agendur" }],
      });
      const res403 = await getSuscripcionHandler();
      expect(res403.status).toBe(403);
      expect((await res403.json()).code).toBe("BUSINESS_ACCESS_DENIED");
    });

    it("POST /api/negocio/suscripcion 200 con pasarela manual/transferencia usa ManualGatewayAdapter y retorna pending_confirmation", async () => {
      for (const pasarela of ["manual", "transferencia"] as const) {
        registry.track(
          spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
        );
        mockNegocioLookup(registry, defaultNegocio);

        let capturedUpsertPayload: Record<string, unknown> | null = null;
        registry.track(
          spyOn(supabaseAdminModule.getAdminClient(), "from").mockImplementation(
            ((table: string) => {
              if (table !== "suscripciones") {
                throw new Error(`Tabla inesperada en POST ${pasarela}: ${table}`);
              }
              return {
                select: () => ({
                  eq: () => ({
                    maybeSingle: () => makeQueryResult(null),
                  }),
                }),
                upsert: (payload: Record<string, unknown>) => {
                  capturedUpsertPayload = payload;
                  return {
                    select: () => ({
                      single: () =>
                        makeQueryResult(
                          makeSuscripcion({
                            id: `sub-${pasarela}-1`,
                            estado: "paused",
                            pasarela,
                            plan_nombre: "pro",
                            intervalo: "anual",
                          }),
                        ),
                    }),
                  };
                },
              };
            }) as never,
          ),
        );

        const manualSpy = registry.track(
          spyOn(ManualGatewayAdapter.prototype, "createCheckoutSession"),
        );

        const response = await postSuscripcionHandler(
          new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              plan_nombre: "pro",
              intervalo: "anual",
              pasarela,
              successUrl: "https://evil.example/redirect",
            }),
          }),
        );
        const json = await response.json();

        expect(response.status).toBe(200);
        expect(manualSpy).toHaveBeenCalledTimes(1);
        expect(capturedUpsertPayload).toMatchObject({
          negocio_id: NEGOCIO_ID,
          plan_nombre: "pro",
          intervalo: "anual",
          estado: "paused",
          pasarela,
        });
        expect(json.success).toBe(true);
        expect(json.ok).toBe(true);
        expect(json.estado).toBe("pending_confirmation");
        expect(json.sessionId).toContain(`manual_pending_sub-${pasarela}-1_`);
        expect(json.redirectUrl).toBe("http://localhost:3000/dashboard?subscription=pending");
        registry.restoreAll();
      }
    });

    it("POST /api/negocio/suscripcion 200 con pasarela stripe retorna checkoutUrl y sessionId", async () => {
      registry.setEnvTemp(
        "STRIPE_SECRET_KEY",
        process.env.STRIPE_SECRET_KEY || "sk_test_route_coverage",
      );
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      mockNegocioLookup(registry, defaultNegocio);
      registry.track(
        spyOn(supabaseAdminModule.getAdminClient(), "from").mockImplementation(
          ((table: string) => {
            if (table !== "suscripciones") {
              throw new Error(`Tabla inesperada en POST stripe: ${table}`);
            }
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: () =>
                    makeQueryResult({
                      id: "sub-1",
                      customer_external_id: "cus_stripe_123",
                    }),
                }),
              }),
            };
          }) as never,
        ),
      );

      const stripe = getStripeClient();
      const checkoutCreateSpy = registry.track(
        spyOn(stripe.checkout.sessions, "create").mockResolvedValue({
          id: "cs_test_coverage_1",
          url: "https://checkout.stripe.com/c/pay/cs_test_coverage_1",
        } as never),
      );

      const response = await postSuscripcionHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan_nombre: "pro",
            intervalo: "mensual",
            pasarela: "stripe",
            successUrl: "http://localhost:3000/pagos?ok=1",
            cancelUrl: "https://malicious.example/phish",
          }),
        }),
      );

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        success: true,
        ok: true,
        checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_coverage_1",
        sessionId: "cs_test_coverage_1",
      });
      expect(checkoutCreateSpy).toHaveBeenCalledTimes(1);
      expect(checkoutCreateSpy.mock.calls[0]?.[0]).toMatchObject({
        customer: "cus_stripe_123",
        mode: "subscription",
        success_url: "http://localhost:3000/pagos?ok=1",
        cancel_url: "http://localhost:3000/dashboard?checkout=cancelled",
        client_reference_id: NEGOCIO_ID,
      });
    });

    it("POST /api/negocio/suscripcion retorna 400 ante INVALID_PLAN, INVALID_INTERVAL e INVALID_GATEWAY y 404 si el negocio no existe", async () => {
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      mockNegocioLookup(registry, defaultNegocio);

      const cases = [
        {
          body: { plan_nombre: "enterprise", intervalo: "mensual", pasarela: "manual" },
          code: "INVALID_PLAN",
        },
        {
          body: { plan_nombre: "pro", intervalo: "trimestral", pasarela: "manual" },
          code: "INVALID_INTERVAL",
        },
        {
          body: { plan_nombre: "pro", intervalo: "mensual", pasarela: "paypal" },
          code: "INVALID_GATEWAY",
        },
      ] as const;

      for (const testCase of cases) {
        const res = await postSuscripcionHandler(
          new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(testCase.body),
          }),
        );
        const json = await res.json();
        expect(res.status).toBe(400);
        expect(json.success).toBe(false);
        expect(json.ok).toBe(false);
        expect(json.code).toBe(testCase.code);
      }

      registry.restoreAll();
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      mockNegocioLookup(registry, null);
      const res404 = await postSuscripcionHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan_nombre: "pro", intervalo: "mensual", pasarela: "manual" }),
        }),
      );
      expect(res404.status).toBe(404);
      expect((await res404.json()).ok).toBe(false);
    });

    it("POST /api/negocio/suscripcion/portal 200 sanitiza returnUrl (mismo origen vs origen externo malicioso)", async () => {
      registry.setEnvTemp(
        "STRIPE_SECRET_KEY",
        process.env.STRIPE_SECRET_KEY || "sk_test_route_coverage",
      );
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      registry.track(
        spyOn(supabaseAdminModule.getAdminClient(), "from").mockImplementation(
          (() => ({
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  makeQueryResult({
                    customer_external_id: "cus_portal_123",
                    pasarela: "stripe",
                  }),
              }),
            }),
          })) as never,
        ),
      );

      const stripe = getStripeClient();
      const portalCreateSpy = registry.track(
        spyOn(stripe.billingPortal.sessions, "create").mockResolvedValue({
          url: "https://billing.stripe.com/session/portal_ok",
        } as never),
      );

      // 1. Mismo origen (absoluto y relativo)
      const sameOriginRes = await portalHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ returnUrl: "http://localhost:3000/configuracion?tab=plan" }),
        }),
      );
      expect(sameOriginRes.status).toBe(200);
      expect(await sameOriginRes.json()).toEqual({
        success: true,
        ok: true,
        portalUrl: "https://billing.stripe.com/session/portal_ok",
      });

      const relativeRes = await portalHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ returnUrl: "/pagos" }),
        }),
      );
      expect(relativeRes.status).toBe(200);

      // 2. Orígenes maliciosos caen a `${origin}/dashboard`
      for (const maliciousUrl of [
        "https://evil.example/steal-session",
        "//evil.example/redirect",
        "javascript:alert(1)",
      ]) {
        const maliciousRes = await portalHandler(
          new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ returnUrl: maliciousUrl }),
          }),
        );
        expect(maliciousRes.status).toBe(200);
      }

      expect(portalCreateSpy.mock.calls.map((c) => c[0])).toEqual([
        {
          customer: "cus_portal_123",
          return_url: "http://localhost:3000/configuracion?tab=plan",
        },
        {
          customer: "cus_portal_123",
          return_url: "http://localhost:3000/pagos",
        },
        {
          customer: "cus_portal_123",
          return_url: "http://localhost:3000/dashboard",
        },
        {
          customer: "cus_portal_123",
          return_url: "http://localhost:3000/dashboard",
        },
        {
          customer: "cus_portal_123",
          return_url: "http://localhost:3000/dashboard",
        },
      ]);
    });

    it("POST /api/negocio/suscripcion/portal 400 cuando falta customer_external_id sin invocar Stripe", async () => {
      registry.setEnvTemp(
        "STRIPE_SECRET_KEY",
        process.env.STRIPE_SECRET_KEY || "sk_test_route_coverage",
      );
      registry.track(
        spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess),
      );
      let subLookupResult: { customer_external_id: string | null; pasarela: string } | null = {
        customer_external_id: null,
        pasarela: "manual",
      };
      registry.track(
        spyOn(supabaseAdminModule.getAdminClient(), "from").mockImplementation(
          (() => ({
            select: () => ({
              eq: () => ({
                maybeSingle: () => makeQueryResult(subLookupResult),
              }),
            }),
          })) as never,
        ),
      );

      const stripe = getStripeClient();
      const portalCreateSpy = registry.track(
        spyOn(stripe.billingPortal.sessions, "create"),
      );

      const nullCustomerRes = await portalHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ returnUrl: "http://localhost:3000/configuracion" }),
        }),
      );
      expect(nullCustomerRes.status).toBe(400);
      expect(await nullCustomerRes.json()).toEqual({
        success: false,
        ok: false,
        error:
          "Este negocio aún no tiene un cliente de Stripe asociado. Realiza primero una suscripción con tarjeta.",
      });

      subLookupResult = null;
      const missingSubRes = await portalHandler(
        new NextRequest("http://localhost:3000/api/negocio/suscripcion/portal", {
          method: "POST",
        }),
      );
      expect(missingSubRes.status).toBe(400);
      expect(portalCreateSpy).not.toHaveBeenCalled();
    });
  });
});
