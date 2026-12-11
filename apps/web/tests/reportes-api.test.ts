import { describe, expect, it, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as negocioAccess from "@/lib/auth/negocio-access";
import { NegocioAccessError } from "@/lib/auth/negocio-access";
import * as paymentGuards from "@/lib/payments/guards";
import { SubscriptionExpiredError } from "@/lib/payments/guards";
import * as supabaseAdmin from "@/lib/supabase/admin";
import { buildReportBuckets, resolveReportDateRange } from "@/lib/utils/reportes-period";
import { construirReporteNegocio } from "@/lib/backend/reportes/calculo-reportes";
import { escapeCsvCell, generarCsvReporte } from "@/lib/backend/reportes/exportar-csv";
import { GET as getReportesHandler } from "@/app/api/negocio/reportes/route";
import { GET as exportReportesHandler } from "@/app/api/negocio/reportes/export/route";

describe("Reportes Backend — Cálculo Real, Seguridad por Rol y CSV", () => {
  it("resuelve rangos 7d/30d/mes/personalizado y rechaza rangos inválidos", () => {
    const r7 = resolveReportDateRange({ rango: "7d" }, "2026-05-15");
    expect(r7).toEqual({
      ok: true,
      period: {
        rango: "7d",
        fechaInicio: "2026-05-09",
        fechaFin: "2026-05-15",
        prevFechaInicio: "2026-05-02",
        prevFechaFin: "2026-05-08",
        dias: 7,
      },
    });

    const rMes = resolveReportDateRange({ rango: "mes" }, "2026-05-10");
    expect(rMes.ok && rMes.period.fechaInicio).toBe("2026-05-01");
    expect(rMes.ok && rMes.period.dias).toBe(10);

    const rBadOrder = resolveReportDateRange(
      { rango: "personalizado", fechaInicio: "2026-05-20", fechaFin: "2026-05-10" },
      "2026-05-25",
    );
    expect(rBadOrder.ok).toBe(false);

    const rTooLong = resolveReportDateRange(
      { rango: "personalizado", fechaInicio: "2025-01-01", fechaFin: "2026-05-10" },
      "2026-05-25",
    );
    expect(rTooLong.ok).toBe(false);

    expect(buildReportBuckets("2026-05-01", "2026-05-10").granularidad).toBe("diaria");
    expect(buildReportBuckets("2026-04-01", "2026-05-15").granularidad).toBe("semanal");
    expect(buildReportBuckets("2026-01-01", "2026-05-15").granularidad).toBe("mensual");
  });

  it("calcula ocupación real por horarios/excepciones, Top 5 + Otros, deltas e inasistencias", () => {
    const periodRes = resolveReportDateRange(
      { rango: "personalizado", fechaInicio: "2026-05-11", fechaFin: "2026-05-12" },
      "2026-05-12",
    );
    if (!periodRes.ok) throw new Error(periodRes.error);

    const reporte = construirReporteNegocio({
      period: periodRes.period,
      alcance: { role: "owner", sucursalId: null, sucursalNombre: "Todas las sedes", soloPropias: false },
      moneda: "MXN",
      negocioNombre: "Studio Elite",
      sucursales: [{ id: "suc-1", nombre: "Sede Norte", activa: true }],
      servicios: Array.from({ length: 6 }, (_, i) => ({ id: `srv-${i + 1}`, nombre: `Servicio ${i + 1}` })),
      profesionales: [{ id: "prof-1", sucursal_id: "suc-1", nombre: "Ana", apellido: "Ruiz", activo: true }],
      // 2026-05-11 es lunes (1), 2026-05-12 es martes cerrado por excepción -> capacidad total = 120 min (09:00-11:00)
      horariosSucursal: [
        { sucursal_id: "suc-1", dia_semana: 1, hora_apertura: "09:00", hora_cierre: "11:00", es_laborable: true },
        { sucursal_id: "suc-1", dia_semana: 2, hora_apertura: "09:00", hora_cierre: "11:00", es_laborable: true },
      ],
      excepcionesSucursal: [
        { sucursal_id: "suc-1", fecha: "2026-05-12", cerrado: true, hora_apertura: null, hora_cierre: null },
      ],
      horariosProfesional: [],
      excepcionesProfesional: [],
      citas: [
        // Periodo previo (2026-05-09/10): 1 completada de $200
        {
          id: "c-prev", sucursal_id: "suc-1", servicio_id: "srv-1", profesional_id: "prof-1",
          fecha: "2026-05-10", hora_inicio: "09:00", hora_fin_servicio: "09:30",
          estado: "completada", duracion_minutos_snapshot: 30, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 200,
        },
        // Periodo actual: 6 servicios activos (sum = 60 min + 15+...; pongamos citas limpias)
        {
          id: "c-1", sucursal_id: "suc-1", servicio_id: "srv-1", profesional_id: "prof-1",
          fecha: "2026-05-11", hora_inicio: "09:00", hora_fin_servicio: "09:30",
          estado: "completada", duracion_minutos_snapshot: 30, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 300,
        },
        {
          id: "c-2", sucursal_id: "suc-1", servicio_id: "srv-1", profesional_id: "prof-1",
          fecha: "2026-05-11", hora_inicio: "09:30", hora_fin_servicio: "10:00",
          estado: "completada", duracion_minutos_snapshot: 30, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 300,
        },
        {
          id: "c-3", sucursal_id: "suc-1", servicio_id: "srv-2", profesional_id: "prof-1",
          fecha: "2026-05-11", hora_inicio: "10:00", hora_fin_servicio: "10:15",
          estado: "confirmada", duracion_minutos_snapshot: 15, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 100,
        },
        {
          id: "c-4", sucursal_id: "suc-1", servicio_id: "srv-3", profesional_id: "prof-1",
          fecha: "2026-05-11", hora_inicio: "10:15", hora_fin_servicio: "10:25",
          estado: "completada", duracion_minutos_snapshot: 10, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 100,
        },
        {
          id: "c-5", sucursal_id: "suc-1", servicio_id: "srv-4", profesional_id: "prof-1",
          fecha: "2026-05-11", hora_inicio: "10:25", hora_fin_servicio: "10:35",
          estado: "completada", duracion_minutos_snapshot: 10, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 100,
        },
        {
          id: "c-6", sucursal_id: "suc-1", servicio_id: "srv-5", profesional_id: "prof-1",
          fecha: "2026-05-11", hora_inicio: "10:35", hora_fin_servicio: "10:45",
          estado: "completada", duracion_minutos_snapshot: 10, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 100,
        },
        {
          id: "c-7", sucursal_id: "suc-1", servicio_id: "srv-6", profesional_id: "prof-1",
          fecha: "2026-05-11", hora_inicio: "10:45", hora_fin_servicio: "10:50",
          estado: "confirmada", duracion_minutos_snapshot: 5, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 50,
        },
        {
          id: "c-8", sucursal_id: "suc-1", servicio_id: "srv-1", profesional_id: "prof-1",
          fecha: "2026-05-12", hora_inicio: "10:00", hora_fin_servicio: "10:30",
          estado: "no_asistio", duracion_minutos_snapshot: 30, buffer_minutos_snapshot: 0, precio_servicio_snapshot: 300,
        },
      ],
    });

    // Ocupación: 110 min / 120 min capacidad = 91.7%
    expect(reporte.kpis.modoOcupacion).toBe("capacidad");
    expect(reporte.kpis.ocupacionPromedio).toBe(91.7);
    expect(reporte.kpis.citasCompletadas).toBe(5);
    expect(reporte.kpis.citasCompletadasDelta).toBe(4);
    expect(reporte.kpis.ingresosPeriodo).toBe(1050);
    expect(reporte.kpis.ingresosDeltaPct).toBe(425);
    expect(reporte.kpis.ticketPromedio).toBe(150);
    expect(reporte.kpis.totalNoAsistio).toBe(1);
    expect(reporte.kpis.tasaInasistencias).toBe(12.5);
    expect(reporte.serviciosPopulares).toHaveLength(6); // Top 5 + "Otros"
    expect(reporte.serviciosPopulares[0].name).toBe("Servicio 1");
    expect(reporte.serviciosPopulares[5].name).toBe("Otros");
    expect(reporte.rendimientoProfesionales[0].nombre).toBe("Ana Ruiz");
    expect(reporte.rendimientoProfesionales[0].ingresos).toBe(1050);
  });

  it("sanitiza celdas contra CSV formula injection y agrega BOM UTF-8", () => {
    expect(escapeCsvCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("Corte, Barba")).toBe('"Corte, Barba"');

    const periodRes = resolveReportDateRange({ rango: "7d" }, "2026-05-10");
    if (!periodRes.ok) throw new Error("fail");
    const rep = construirReporteNegocio({
      period: periodRes.period,
      alcance: { role: "owner", sucursalId: null, sucursalNombre: "Todas las sedes", soloPropias: false },
      moneda: "MXN",
      negocioNombre: "=HackedStudio",
      sucursales: [], servicios: [], profesionales: [], citas: [],
      horariosSucursal: [], excepcionesSucursal: [], horariosProfesional: [], excepcionesProfesional: [],
    });
    const csv = generarCsvReporte(rep);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=HackedStudio");
  });

  it("GET /api/negocio/reportes aplica 401, 402, 400, 403 por sucursal, alcance de profesional y exportación CSV", async () => {
    const accessSpy = spyOn(negocioAccess, "requireNegocioAccess");
    const subSpy = spyOn(paymentGuards, "assertActiveSubscription").mockResolvedValue(
      {} as unknown as Awaited<ReturnType<typeof paymentGuards.assertActiveSubscription>>,
    );
    const eqCalls: Array<[string, string, unknown]> = [];
    const inCalls: Array<[string, string, unknown[]]> = [];

    const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockImplementation(() => ({
      from: (table: string) => {
        const q = {
          select: () => q,
          eq: (col: string, val: unknown) => { eqCalls.push([table, col, val]); return q; },
          in: (col: string, val: unknown[]) => { inCalls.push([table, col, val]); return q; },
          is: () => q,
          gte: () => q,
          lte: () => q,
          order: () => q,
          maybeSingle: async () => ({
            data: table === "negocios" ? { nombre_comercial: "Barbero MX", moneda_principal: "MXN", zona_horaria: "UTC" } : null,
            error: null,
          }),
          then: (resolve: (v: { data: unknown[]; error: null }) => void) => {
            if (table === "sucursales") { resolve({ data: [{ id: "suc-propia", nombre: "Matriz", activa: true }], error: null }); return; }
            if (table === "profesionales") { resolve({ data: [{ id: "prof-1", sucursal_id: "suc-propia", nombre: "Luis", apellido: "Pérez", activo: true }], error: null }); return; }
            if (table === "servicios") { resolve({ data: [{ id: "srv-1", nombre: "Corte" }], error: null }); return; }
            resolve({ data: [], error: null });
          },
        };
        return q;
      },
    }) as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>);

    try {
      // 401 sin sesión
      accessSpy.mockRejectedValueOnce(new NegocioAccessError(401, "UNAUTHORIZED", "No autenticado"));
      expect((await getReportesHandler(new NextRequest("http://localhost:3000/api/negocio/reportes"))).status).toBe(401);

      // 402 suscripción vencida
      accessSpy.mockResolvedValue({ user: { id: "u1" }, negocioId: "neg-1", role: "owner", sucursalId: null, profesionalId: null });
      subSpy.mockRejectedValueOnce(new SubscriptionExpiredError());
      expect((await getReportesHandler(new NextRequest("http://localhost:3000/api/negocio/reportes"))).status).toBe(402);

      // 400 rango personalizado inválido
      expect((await getReportesHandler(new NextRequest("http://localhost:3000/api/negocio/reportes?rango=personalizado&fechaInicio=2026-05-10&fechaFin=2026-05-01"))).status).toBe(400);

      // 403 recepción intenta consultar otra sede
      accessSpy.mockResolvedValue({ user: { id: "u2" }, negocioId: "neg-1", role: "receptionist", sucursalId: "suc-propia", profesionalId: null });
      expect((await getReportesHandler(new NextRequest("http://localhost:3000/api/negocio/reportes?sucursalId=suc-otra"))).status).toBe(403);

      // 200 profesional aislado a sus propias citas
      eqCalls.length = 0; inCalls.length = 0;
      accessSpy.mockResolvedValue({
        user: { id: "u3" }, negocioId: "neg-1", role: "professional",
        sucursalId: "suc-propia", sucursalIds: ["suc-propia"], profesionalId: "prof-1", profesionalIds: ["prof-1"],
      });
      const profRes = await getReportesHandler(new NextRequest("http://localhost:3000/api/negocio/reportes?rango=7d"));
      expect(profRes.status).toBe(200);
      const profJson = await profRes.json();
      expect(profJson.reporte.alcance.soloPropias).toBe(true);
      expect(eqCalls).toContainEqual(["citas", "negocio_id", "neg-1"]);
      expect(eqCalls).toContainEqual(["profesionales", "sucursales.negocio_id", "neg-1"]);
      expect(eqCalls).not.toContainEqual(["profesionales", "negocio_id", "neg-1"]);
      expect(inCalls).toContainEqual(["citas", "profesional_id", ["prof-1"]]);

      // 200 exportación CSV
      const expRes = await exportReportesHandler(new NextRequest("http://localhost:3000/api/negocio/reportes/export?rango=7d"));
      expect(expRes.status).toBe(200);
      expect(expRes.headers.get("content-type")).toBe("text/csv; charset=utf-8");
      expect(expRes.headers.get("x-content-type-options")).toBe("nosniff");
      expect(expRes.headers.get("content-disposition")).toContain("reporte-agendur-");
    } finally {
      accessSpy.mockRestore();
      subSpy.mockRestore();
      adminSpy.mockRestore();
    }
  });
});
