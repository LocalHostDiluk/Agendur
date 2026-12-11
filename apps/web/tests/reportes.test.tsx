import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReportesPage from "@/app/(negocio)/reportes/page";
import ReportesLoading from "@/app/(negocio)/reportes/loading";
import { ReportesTooltip } from "@/components/negocio/reportes/ReportesTooltip";
import type { ReporteNegocioData } from "@/lib/types";

const MOCK_REPORTE: ReporteNegocioData = {
  periodo: {
    rango: "30d",
    fechaInicio: "2026-04-10",
    fechaFin: "2026-05-09",
    prevFechaInicio: "2026-03-11",
    prevFechaFin: "2026-04-09",
    dias: 30,
    granularidad: "semanal",
  },
  alcance: {
    role: "owner",
    sucursalId: null,
    sucursalNombre: "Todas las sedes",
    soloPropias: false,
  },
  moneda: "MXN",
  negocioNombre: "Studio Elite",
  kpis: {
    ocupacionPromedio: 81.5,
    ocupacionDeltaPp: 5.2,
    modoOcupacion: "capacidad",
    citasCompletadas: 94,
    citasConfirmadas: 12,
    citasTotales: 118,
    citasCompletadasDelta: 9,
    ingresosPeriodo: 48200,
    ingresosCompletados: 42100,
    ingresosDeltaPct: 14.3,
    ticketPromedio: 454.72,
    ticketDelta: 22.5,
    tasaInasistencias: 6.8,
    tasaInasistenciasDeltaPp: -1.4,
    totalNoAsistio: 5,
    totalCanceladas: 3,
  },
  ocupacionPorSucursal: [
    { sucursalId: "suc-1", sucursal: "Matriz Centro", ocupacion: 85, citas: 70, citasCompletadas: 58, ingresos: 31000, minutosOcupados: 3060, capacidadMinutos: 3600, color: "#6e49a6" },
    { sucursalId: "suc-2", sucursal: "Providencia", ocupacion: 76, citas: 48, citasCompletadas: 36, ingresos: 17200, minutosOcupados: 1824, capacidadMinutos: 2400, color: "#3f9e76" },
  ],
  serviciosPopulares: [
    { servicioId: "srv-1", name: "Corte Clásico", citas: 52, ingresos: 20800, porcentaje: 49, color: "#6e49a6" },
    { servicioId: "srv-2", name: "Barba Ritual", citas: 30, ingresos: 12000, porcentaje: 28, color: "#3f9e76" },
  ],
  inasistenciasSerie: [
    { key: "2026-04-10:2026-04-16", fecha: "10 abr – 16 abr", tasa: 12.5, inasistencias: 4, canceladas: 2, noAsistio: 2, totalCitas: 32 },
  ],
  rendimientoProfesionales: [
    { profesionalId: "prof-1", nombre: "Sofía Morales", sucursalNombre: "Matriz Centro", totalCitas: 64, completadas: 54, noAsistio: 2, canceladas: 1, ocupacion: 86.2, ingresos: 29400, ticketPromedio: 481.97 },
  ],
  generadoEn: "2026-05-09T18:00:00Z",
};

function renderWithClient(element: React.ReactElement, reporte: ReporteNegocioData = MOCK_REPORTE) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(["negocio", "sucursales"], {
    sucursales: [
      { id: "suc-1", nombre: "Matriz Centro" },
      { id: "suc-2", nombre: "Providencia" },
    ],
  });
  client.setQueryData(["negocio", "reportes", { rango: "30d", sucursalId: null }], { reporte });

  const html = renderToStaticMarkup(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
  client.clear();
  return html;
}

describe("Módulo de Reportes y Analítica (/reportes) — Datos Reales y Exportación", () => {
  it("renderiza KPIs reales, filtros (incluido Personalizado), exportación CSV y PDF", () => {
    const html = renderWithClient(<ReportesPage />);

    expect(html).toContain("Reportes y Analítica");
    expect(html).toContain("Exportar CSV");
    expect(html).toContain("Imprimir / PDF");
    expect(html).toContain("Personalizado");
    expect(html).toContain("81.5%");
    expect(html).toContain("94");
    expect(html).toContain("48,200.00 MXN");
    expect(html).toContain("454.72 MXN");
    expect(html).not.toContain("Datos Simulados");
    expect(html).not.toContain("Pendiente");
  });

  it("renderiza gráficas reales y tabla de rendimiento por profesional con Table UI Kit", () => {
    const html = renderWithClient(<ReportesPage />);

    expect(html).toContain("Matriz Centro");
    expect(html).toContain("Corte Clásico");
    expect(html).toContain("Rendimiento por profesional");
    expect(html).toContain("Sofía Morales");
    expect(html).toContain("6.8% global");
    expect(html).not.toContain("§6");
  });

  it("corrige el tooltip para distinguir inasistencias vs ocupación", () => {
    const htmlInas = renderToStaticMarkup(
      <ReportesTooltip
        active={true}
        label="10 abr – 16 abr"
        unit="inasistencia"
        payload={[{ value: 12.5, payload: { inasistencias: 4, totalCitas: 32, noAsistio: 2, canceladas: 2 } }]}
      />,
    );
    expect(htmlInas).toContain("12.5% inasistencias");
    expect(htmlInas).toContain("4 de 32 citas");
    expect(htmlInas).not.toContain("% ocupación");
  });

  it("renderiza el loading skeleton de reportes con 4 KPIs, gráficas y tabla", () => {
    const html = renderToStaticMarkup(<ReportesLoading />);
    expect(html).toContain("skel-block");
    expect(html).toContain("skel-text");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("h-[280px]");
    expect(html).toContain("h-[300px]");
  });
});
