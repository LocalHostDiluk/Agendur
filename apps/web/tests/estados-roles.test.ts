/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase fluent-client test double. */
import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import { consultarCatalogoNegocio } from "@/lib/backend/reservas/catalogo-publico";
import { obtenerProximasFechasDisponibles } from "@/lib/backend/reservas/disponibilidad";
import { filtrarSucursalesPorAlcance, puedeGestionarRol, sucursalFueraDeAlcance } from "@/lib/backend/personal/alcance";
import { POST, PATCH } from "@/app/api/negocio/personal/route";
import { eliminarProfesional } from "@/lib/backend/profesionales/eliminar-profesional";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";

function tableMock(listRows: Record<string, unknown[]>, singleRows: Record<string, unknown>) {
  return (table: string) => {
    const q: any = {};
    for (const m of ["select", "eq", "is", "in", "gte", "order", "update", "insert", "delete"]) q[m] = () => q;
    q.maybeSingle = async () => ({ data: singleRows[table] ?? null, error: null });
    q.single = q.maybeSingle;
    q.then = (resolve: (v: unknown) => unknown) => Promise.resolve({ data: listRows[table] ?? [], error: null, count: 0 }).then(resolve);
    return q;
  };
}

describe("Portal público: solo muestra lo reservable", () => {
  it("oculta sedes sin profesionales activos y servicios que nadie ofrece", async () => {
    const client = supabaseAdmin.getAdminClient();
    const originalFrom = client.from;
    (client as any).from = tableMock(
      {
        sucursales: [{ id: "suc-con-equipo", activa: true }, { id: "suc-vacia", activa: true }],
        servicios: [{ id: "corte", orden: 0 }, { id: "tinte", orden: 1 }],
        profesionales: [{ id: "prof-1", sucursal_id: "suc-con-equipo" }],
        profesional_servicios: [{ profesional_id: "prof-1", servicio_id: "corte" }],
      },
      { negocios: { id: "neg-1", zona_horaria: "America/Mexico_City" } },
    );
    try {
      const catalogo = await consultarCatalogoNegocio("demo");
      expect(catalogo?.sucursales.map((s) => s.id)).toEqual(["suc-con-equipo"]);
      expect(catalogo?.servicios.map((s) => s.id)).toEqual(["corte"]);
    } finally {
      (client as any).from = originalFrom;
    }
  });
});

describe("Alcance de gestión de personal por rol", () => {
  it("nadie gestiona a su mismo nivel o superior", () => {
    expect(puedeGestionarRol({ role: "owner" }, "manager")).toBe(true);
    expect(puedeGestionarRol({ role: "manager" }, "manager")).toBe(false);
    expect(puedeGestionarRol({ role: "manager" }, "receptionist")).toBe(true);
    expect(puedeGestionarRol({ role: "receptionist" }, "receptionist")).toBe(false);
    expect(puedeGestionarRol({ role: "receptionist" }, "manager")).toBe(false);
    expect(puedeGestionarRol({ role: "receptionist" }, "professional")).toBe(true);
  });

  it("recepcionista solo administra su sucursal", () => {
    const recep = { sucursalId: "a", sucursalIds: undefined };
    expect(filtrarSucursalesPorAlcance(recep, ["a", "b"])).toEqual(["a"]);
    expect(filtrarSucursalesPorAlcance({ sucursalId: null }, ["a", "b"])).toEqual(["a", "b"]);
    expect(sucursalFueraDeAlcance(recep, "b")).toBe(true);
    expect(sucursalFueraDeAlcance(recep, "a")).toBe(false);
  });
});

describe("/api/negocio/personal respeta la jerarquía de roles", () => {
  let accessSpy: ReturnType<typeof spyOn>;
  let adminSpy: ReturnType<typeof spyOn>;
  const colaborador = { id: "colab-1", usuario_id: "otro", rol: "receptionist", sucursal_id: "suc-a" };

  beforeEach(() => {
    accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockResolvedValue({
      user: { id: "recep-1" }, negocioId: "neg-1", role: "receptionist", sucursalId: "suc-a", profesionalId: null,
    } as never);
    adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockReturnValue({
      from: tableMock({ sucursales: [{ id: "suc-a" }] }, { colaboradores: colaborador, sucursales: { id: "suc-b" } }),
    } as never);
  });
  afterEach(() => { accessSpy.mockRestore(); adminSpy.mockRestore(); });

  const req = (method: string, body: unknown) => new NextRequest("http://localhost/api/negocio/personal", {
    method, body: JSON.stringify(body), headers: { "content-type": "application/json" },
  });

  it("un recepcionista no puede crear gerentes", async () => {
    const res = await POST(req("POST", { rol: "manager", email: "g@x.com" }));
    expect(res.status).toBe(403);
  });

  it("un recepcionista no puede dar de alta profesionales en otra sucursal", async () => {
    const res = await POST(req("POST", { rol: "professional", email: "p@x.com", sucursalId: "suc-b" }));
    expect((await res.json()).code).toBe("STAFF_BRANCH_FORBIDDEN");
  });

  it("un recepcionista no puede ascender ni desactivar a otro recepcionista", async () => {
    const res = await PATCH(req("PATCH", { id: "colab-1", kind: "collaborator", rol: "manager" }));
    expect((await res.json()).code).toBe("STAFF_ROLE_FORBIDDEN");
  });

  it("nadie cambia su propio rol o estado", async () => {
    accessSpy.mockResolvedValue({
      user: { id: "otro" }, negocioId: "neg-1", role: "manager", sucursalId: null, profesionalId: null,
    } as never);
    const res = await PATCH(req("PATCH", { id: "colab-1", kind: "collaborator", activo: false }));
    expect((await res.json()).code).toBe("STAFF_SELF_EDIT");
  });
});

describe("Baja de personal", () => {
  it("quita al profesional sin borrar su cuenta de Auth (puede tener otros negocios)", async () => {
    const client = supabaseAdmin.getAdminClient() as any;
    const originalFrom = client.from;
    const originalDelete = client.auth.admin.deleteUser;
    let cuentasBorradas = 0;
    client.from = tableMock(
      { sucursales: [{ id: "suc-a" }] },
      { profesionales: { id: "prof-1", usuario_id: "usuario-2" }, negocios: { owner_id: "owner-1" } },
    );
    client.auth.admin.deleteUser = async () => { cuentasBorradas++; return { error: null }; };
    try {
      const res = await eliminarProfesional({
        user: { id: "owner-1" }, negocioId: "neg-1", role: "owner", sucursalId: null, profesionalId: null,
      }, "prof-1");
      expect(res).toEqual({ success: true, id: "prof-1" });
      expect(cuentasBorradas).toBe(0);
    } finally {
      client.from = originalFrom;
      client.auth.admin.deleteUser = originalDelete;
    }
  });
});

describe("Sugerencias de próximas fechas", () => {
  it("consulta los días en paralelo para no congelar el paso de servicio", async () => {
    const client = supabaseAdmin.getAdminClient() as any;
    const originalFrom = client.from;
    let enVuelo = 0, maxEnVuelo = 0;
    client.from = (table: string) => {
      const q: any = tableMock({}, {})(table);
      if (table === "sucursales") {
        q.maybeSingle = async () => {
          maxEnVuelo = Math.max(maxEnVuelo, ++enVuelo);
          await new Promise((r) => setTimeout(r, 5));
          enVuelo--;
          return { data: null, error: null };
        };
      }
      return q;
    };
    try {
      expect(await obtenerProximasFechasDisponibles({ sucursalId: "s", servicioId: "x", fecha: "2098-01-01" })).toEqual([]);
      expect(maxEnVuelo).toBeGreaterThan(1);
    } finally {
      client.from = originalFrom;
    }
  });
});

describe("POST /api/cliente/reservas con 'cualquier profesional'", () => {
  it("prueba los alternos en el servidor con un solo token de Turnstile", async () => {
    const reservas = await import("@/lib/backend/reservas/crear-reserva");
    const turnstile = await import("@/lib/security/turnstile");
    const { POST: crearReserva } = await import("@/app/api/cliente/reservas/route");
    const P1 = "11111111-1111-4111-8111-111111111111", P2 = "22222222-2222-4222-8222-222222222222";
    const probados: string[] = [];
    const enforceSpy = spyOn(turnstile, "shouldEnforceTurnstile").mockReturnValue(true);
    const verifySpy = spyOn(turnstile, "verifyTurnstileToken").mockResolvedValue({ success: true } as never);
    const crearSpy = spyOn(reservas, "crearReservaCita").mockImplementation((async (input: { profesionalId: string }) => {
      probados.push(input.profesionalId);
      if (input.profesionalId === P1) throw Object.assign(new Error("Ocupado"), { status: 409, code: "SLOT_UNAVAILABLE" });
      return { id: "cita-1" };
    }) as never);
    try {
      const res = await crearReserva(new NextRequest("http://localhost/api/cliente/reservas", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sucursalId: "33333333-3333-4333-8333-333333333333", servicioId: "44444444-4444-4444-8444-444444444444",
          profesionalId: P1, profesionalesAlternos: [P2], clienteNombre: "Ana", clienteApellido: "Paz",
          clientePhone: "+525512345678", fecha: "2098-01-05", hora: "10:00", aceptaPrivacidad: true, turnstileToken: "tok",
        }),
      }));
      expect(res.status).toBe(201);
      expect(probados).toEqual([P1, P2]);
      expect(verifySpy).toHaveBeenCalledTimes(1);
    } finally {
      enforceSpy.mockRestore(); verifySpy.mockRestore(); crearSpy.mockRestore();
    }
  });
});
