import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import { DELETE as deleteProfessional } from "@/app/api/negocio/profesionales/route";
import { DELETE as deleteService } from "@/app/api/negocio/servicios/route";
import { DELETE as deleteBranch } from "@/app/api/negocio/sucursales/route";
import { createSucursal } from "@/lib/backend/sucursales/servicio";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";

describe("bajas de operaciones: contratos y alcance", () => {
  let accessSpy: ReturnType<typeof spyOn>;
  let adminSpy: ReturnType<typeof spyOn>;
  let queries: number;
  let deleteError: { code: string; message: string } | null;
  let scheduleInsertError: { message: string } | null;
  let deletions: Array<{ table: string; filters: Array<[string, unknown]> }>;
  let insertedRows: Array<{ table: string; payload: unknown }>;

  beforeEach(() => {
    queries = 0;
    deleteError = null;
    scheduleInsertError = null;
    deletions = [];
    insertedRows = [];
    accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockResolvedValue({
      user: { id: "owner-1" }, negocioId: "business-1", role: "owner",
      sucursalId: null, profesionalId: null,
    } as never);
    const rows: Record<string, Array<Record<string, unknown>>> = {
      sucursales: [
        { id: "branch-1", negocio_id: "business-1", es_matriz: true },
        { id: "branch-2", negocio_id: "business-1", es_matriz: false },
        { id: "foreign", negocio_id: "business-2", es_matriz: false },
      ],
      servicios: [
        { id: "service-1", negocio_id: "business-1" },
        { id: "foreign", negocio_id: "business-2" },
      ],
      profesionales: [
        { id: "professional-1", sucursal_id: "branch-1" },
        { id: "foreign", sucursal_id: "foreign" },
      ],
      suscripciones: [
        {
          id: "sub-1",
          negocio_id: "business-1",
          estado: "active",
          plan_nombre: "pro",
          limite_sucursales: 5,
          limite_profesionales: 10,
          current_period_end: new Date(Date.now() + 86400000).toISOString(),
        },
      ],
      horarios_sucursal: [],
    };
    adminSpy = spyOn(supabaseAdmin, "getAdminClient").mockReturnValue({
      from(table: string) {
        queries++;
        const filters: Array<[string, unknown]> = [];
        const allowed: Array<[string, unknown[]]> = [];
        let deleting = false;
        let headCount = false;
        let insertPayload: unknown = null;
        const filtered = () => (rows[table] ?? []).filter(row =>
          filters.every(([key, value]) => row[key] === value) &&
          allowed.every(([key, values]) => values.includes(row[key])),
        );
        const query = {
          select: (_cols?: string, opts?: { head?: boolean }) => { headCount = Boolean(opts?.head); return query; },
          eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
          in: (key: string, values: unknown[]) => { allowed.push([key, values]); return query; },
          delete: () => { deleting = true; return query; },
          insert: (payload: unknown) => {
            insertPayload = payload;
            insertedRows.push({ table, payload });
            return query;
          },
          maybeSingle: async () => ({ data: filtered()[0] ?? null, error: null }),
          single: async () => ({
            data: table === "sucursales"
              ? { id: "branch-new", ...(insertPayload as Record<string, unknown>) }
              : null,
            error: null,
          }),
          then(resolve: (value: unknown) => unknown) {
            if (deleting) deletions.push({ table, filters: [...filters] });
            if (headCount) {
              const count = table === "sucursales" ? 1 : 0;
              return Promise.resolve({ count, data: null, error: null }).then(resolve);
            }
            if (insertPayload && table === "horarios_sucursal") {
              return Promise.resolve({ data: null, error: scheduleInsertError }).then(resolve);
            }
            return Promise.resolve({ data: deleting ? null : filtered(), error: deleting ? deleteError : null }).then(resolve);
          },
        };
        return query;
      },
    } as never);
  });

  afterEach(() => {
    accessSpy.mockRestore();
    adminSpy.mockRestore();
  });

  const cases = [
    { path: "profesionales", handler: deleteProfessional, table: "profesionales", id: "professional-1", capability: "staff:write", conflictCode: "RESOURCE_IN_USE" },
    { path: "servicios", handler: deleteService, table: "servicios", id: "service-1", capability: "services:write", conflictCode: "RESOURCE_IN_USE" },
    { path: "sucursales", handler: deleteBranch, table: "sucursales", id: "branch-2", capability: "branches:write", conflictCode: "BRANCH_IN_USE" },
  ] as const;

  for (const item of cases) {
    it(`${item.path}: conserva denegación, pertenencia, 409 por historial y baja`, async () => {
      const request = (id: string) => new NextRequest(`http://localhost/api/negocio/${item.path}?id=${id}`, { method: "DELETE" });
      accessSpy.mockRejectedValue(new negocioAccess.NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "Sin permiso."));
      const denied = await item.handler(request(item.id));
      expect(denied.status).toBe(403);
      expect((await denied.json()).code).toBe("BUSINESS_ACCESS_DENIED");
      expect(accessSpy.mock.calls[0]).toEqual([item.capability]);
      expect(queries).toBe(0);

      accessSpy.mockResolvedValue({ user: { id: "owner-1" }, negocioId: "business-1", role: "owner", sucursalId: null, profesionalId: null });
      const foreign = await item.handler(request("foreign"));
      expect(foreign.status).toBe(404);
      expect((await foreign.json()).success).toBe(false);
      expect(deletions).toHaveLength(0);

      deleteError = { code: "23503", message: "fixture foreign key violation" };
      const history = await item.handler(request(item.id));
      expect(history.status).toBe(409);
      const historyJson = await history.json();
      expect(historyJson.success).toBe(false);
      expect(historyJson.code).toBe(item.conflictCode);
      expect(deletions[0]).toEqual({ table: item.table, filters: item.table === "profesionales"
        ? [["id", item.id]] : [["id", item.id], ["negocio_id", "business-1"]] });

      deleteError = null;
      const success = await item.handler(item.path === "profesionales"
        ? new NextRequest("http://localhost/api/negocio/profesionales", { method: "DELETE", body: JSON.stringify({ id: ` ${item.id} ` }) })
        : request(item.id));
      expect(success.status).toBe(200);
      expect(await success.json()).toEqual(item.path === "profesionales"
        ? { success: true, ok: true, id: item.id }
        : { success: true, ok: true, deleted: true });
      expect(deletions).toHaveLength(2);
    });
  }

  it("sucursales: impide eliminar la sucursal matriz con 409 CANNOT_DELETE_MAIN_BRANCH", async () => {
    const res = await deleteBranch(new NextRequest("http://localhost/api/negocio/sucursales?id=branch-1", { method: "DELETE" }));
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe("CANNOT_DELETE_MAIN_BRANCH");
    expect(deletions).toHaveLength(0);
  });

  it("createSucursal inicializa horario semanal por defecto y revierte si falla su inserción", async () => {
    const created = await createSucursal("business-1", {
      nombre: "Sede Norte",
      direccion: "Av. Norte 10",
      ciudad: "CDMX",
      telefono: "+525511223344",
      activa: true,
    });
    expect(created.id).toBe("branch-new");
    const scheduleWrite = insertedRows.find((entry) => entry.table === "horarios_sucursal");
    expect(scheduleWrite).toBeDefined();
    expect(scheduleWrite?.payload).toEqual([1, 2, 3, 4, 5, 6].map((dia_semana) => ({
      sucursal_id: "branch-new",
      dia_semana,
      hora_apertura: "09:00",
      hora_cierre: "18:00",
      es_laborable: true,
    })));

    scheduleInsertError = { message: "schedule insert error" };
    await expect(createSucursal("business-1", {
      nombre: "Sede Fallida",
      direccion: "Av. Sur 20",
      ciudad: "CDMX",
      telefono: "+525511223355",
      activa: true,
    })).rejects.toThrow("schedule insert error");
    expect(deletions).toEqual([
      { table: "sucursales", filters: [["id", "branch-new"], ["negocio_id", "business-1"]] },
    ]);
  });
});
