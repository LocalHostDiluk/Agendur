import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import { GET, PUT, DELETE } from "@/app/api/negocio/horarios-especiales/route";
import { parseSpecialSchedule, validDate } from "@/lib/schedules/special";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";

describe("horarios especiales", () => {
  it("acepta múltiples bloques y rechaza bloques solapados", () => {
    expect(parseSpecialSchedule({
      tipo: "profesional",
      recursoId: "11111111-1111-4111-8111-111111111111",
      fecha: "2030-01-15",
      cerrado: false,
      motivo: "Horario reducido",
      bloques: [
        { inicio: "09:00", fin: "12:00" },
        { inicio: "14:00", fin: "17:00" },
      ],
    })).toEqual({
      tipo: "profesional",
      recursoId: "11111111-1111-4111-8111-111111111111",
      fecha: "2030-01-15",
      cerrado: false,
      motivo: "Horario reducido",
      bloques: [
        { inicio: "09:00", fin: "12:00" },
        { inicio: "14:00", fin: "17:00" },
      ],
    });

    expect(parseSpecialSchedule({
      tipo: "sucursal",
      recursoId: "11111111-1111-4111-8111-111111111111",
      fecha: "2030-01-15",
      cerrado: false,
      bloques: [
        { inicio: "09:00", fin: "13:00" },
        { inicio: "12:00", fin: "17:00" },
      ],
    })).toBeNull();
  });

  it("representa el cierre completo sin bloques", () => {
    expect(parseSpecialSchedule({
      tipo: "sucursal",
      recursoId: "11111111-1111-4111-8111-111111111111",
      fecha: "2030-01-15",
      cerrado: true,
      motivo: "Festivo",
      bloques: [],
    })?.cerrado).toBe(true);
  });

  it("rechaza fechas imposibles sin lanzar RangeError", () => {
    expect(validDate("2026-99-99")).toBe(false);
    expect(validDate("2026-02-31")).toBe(false);
    expect(validDate("2025-02-29")).toBe(false);
    expect(validDate("2024-02-29")).toBe(true);
    expect(parseSpecialSchedule({
      tipo: "sucursal",
      recursoId: "11111111-1111-4111-8111-111111111111",
      fecha: "2026-99-99",
      cerrado: true,
      bloques: [],
    })).toBeNull();
  });
});

describe("API /api/negocio/horarios-especiales", () => {
  const branchId = "11111111-1111-4111-8111-111111111111";
  let accessSpy: ReturnType<typeof spyOn>;
  let adminSpy: ReturnType<typeof spyOn>;
  let fechaFiltroObservada: string | null;

  beforeEach(() => {
    fechaFiltroObservada = null;
    accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockResolvedValue({
      user: { id: "owner-1" },
      negocioId: "neg-1",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });
    adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockReturnValue({
      from(table: string) {
        if (table === "sucursales") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: { id: branchId }, error: null }),
                }),
              }),
            }),
          };
        }
        if (table === "excepciones_horario_sucursal") {
          const rows = [
            {
              id: "exc-1",
              fecha: "2030-01-15",
              cerrado: false,
              hora_apertura: "09:00",
              hora_cierre: "13:00",
              motivo: "Especial",
            },
          ];
          const builder = {
            select: () => builder,
            eq: (col: string, val: string) => {
              if (col === "fecha") fechaFiltroObservada = val;
              return builder;
            },
            order: () => builder,
            then: (resolve: (val: unknown) => unknown, reject?: (err: unknown) => unknown) =>
              Promise.resolve({ data: rows, error: null }).then(resolve, reject),
          };
          return builder;
        }
        throw new Error(`Tabla inesperada: ${table}`);
      },
    } as never);
  });

  afterEach(() => {
    accessSpy.mockRestore();
    adminSpy.mockRestore();
  });

  it("GET rechaza fecha inválida (2026-02-31, 2026-99-99, abc) con 400", async () => {
    for (const fecha of ["abc", "2026-02-31", "2026-99-99", ""]) {
      const res = await GET(new NextRequest(
        `http://localhost/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${branchId}&fecha=${fecha}`,
      ));
      const json = await res.json();
      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
    }
  });

  it("GET sin fecha o con fecha válida devuelve 200", async () => {
    const resAll = await GET(new NextRequest(
      `http://localhost/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${branchId}`,
    ));
    expect(resAll.status).toBe(200);
    expect(fechaFiltroObservada).toBeNull();

    const resDate = await GET(new NextRequest(
      `http://localhost/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${branchId}&fecha=2030-01-15`,
    ));
    expect(resDate.status).toBe(200);
    expect(fechaFiltroObservada).toBe("2030-01-15");
  });

  it("PUT y DELETE rechazan 2026-99-99 con 400 sin RangeError", async () => {
    const putRes = await PUT(new NextRequest("http://localhost/api/negocio/horarios-especiales", {
      method: "PUT",
      body: JSON.stringify({
        tipo: "sucursal",
        recursoId: branchId,
        fecha: "2026-99-99",
        cerrado: true,
        bloques: [],
      }),
    }));
    expect(putRes.status).toBe(400);
    expect((await putRes.json()).code).toBe("INVALID_SPECIAL_SCHEDULE");

    const delRes = await DELETE(new NextRequest(
      `http://localhost/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${branchId}&fecha=2026-99-99`,
      { method: "DELETE" },
    ));
    expect(delRes.status).toBe(400);
  });
});
