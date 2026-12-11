import { describe, expect, it, mock } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

mock.module("next/navigation", () => ({
  usePathname: () => "/onboarding",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: mock(),
    replace: mock(),
    prefetch: mock(),
    back: mock(),
    forward: mock(),
    refresh: mock(),
  }),
}));

import OnboardingPage from "@/app/(negocio)/onboarding/page";
import DashboardPage from "@/app/(negocio)/dashboard/page";
import { Header, ModalNuevaSucursal, Sidebar } from "@/components/negocio";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

function render(
  element: React.ReactElement,
  auth: Record<string, unknown> | null,
  branches: Array<Record<string, unknown>> = [],
  extras?: {
    servicios?: Array<Record<string, unknown>>;
    profesionales?: Array<Record<string, unknown>>;
    config?: Record<string, unknown>;
  },
) {
  const client = new QueryClient();
  if (auth) client.setQueryData(["auth", "me"], auth);
  client.setQueryData(["negocio", "sucursales"], { sucursales: branches });
  client.setQueryData(["negocio", "configuracion"], extras?.config ?? { configuracion: { nombreNegocio: "Mi negocio", giroComercial: "Salón" } });
  if (extras?.servicios !== undefined) {
    client.setQueryData(["negocio", "servicios"], { servicios: extras.servicios });
  }
  if (extras?.profesionales !== undefined) {
    client.setQueryData(["negocio", "profesionales", undefined], { profesionales: extras.profesionales });
  }
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, element));
  client.clear();
  return html;
}

const newOwner = {
  user: { id: "owner-1", email: "ana@example.com" },
  perfil: { nombres: "Ana", apellidos: "López", telefono: null, locale: "es-MX" },
  negocio: { id: "neg-1", nombre_comercial: "Mi negocio", slug: "mi-negocio", giro_comercial: "Salón" },
  onboardingStatus: "required",
  sucursalesCount: 0,
  suscripcion: null,
};

describe("Oleada 2 B: interfaz de inicio", () => {
  it("muestra formulario de identidad, negocio y primera sucursal", () => {
    const html = render(React.createElement(OnboardingPage), newOwner);
    expect(html).toContain("Completa tu negocio");
    expect(html).toContain("Primera sucursal");
    expect(html).toContain('name="nombres"');
    expect(html).toContain('name="codigo_postal"');
  });

  it("dashboard muestra estado inicial sin afirmar que el portal está activo", () => {
    const html = render(React.createElement(DashboardPage), newOwner);
    expect(html).toContain('href="/onboarding"');
    expect(html).toContain("primera sucursal");
    expect(html).not.toContain("Tu portal de reservas está activo");
  });

  it("dashboard no afirma actividad antes de conocer la identidad", () => {
    const html = render(React.createElement(DashboardPage), null);
    expect(html).toContain("Cargando");
    expect(html).not.toContain("Tu portal de reservas está activo");
  });

  it("header muestra el título de la sección sin duplicar identidad o sedes", () => {
    const html = render(React.createElement(ThemeProvider, null, React.createElement(Header)), newOwner);
    expect(html).toContain("Inicio");
    expect(html).not.toContain("Ana López");
    expect(html).not.toContain("0 Sedes");
  });

  it("no anuncia el portal como activo antes de la primera sucursal", () => {
    const html = render(React.createElement(ThemeProvider, null, React.createElement(Sidebar)), newOwner);
    expect(html).toContain('href="/onboarding"');
    expect(html).toContain("Completar negocio");
    expect(html).not.toContain("En vivo");
  });

  it("no crea otra primera sede para una cuenta ya configurada", () => {
    const html = render(React.createElement(OnboardingPage), { ...newOwner, onboardingStatus: "complete" }, [{ id: "branch-1" }]);
    expect(html).toContain("onboarding está completo");
    expect(html).not.toContain('name="nombre_sucursal"');
  });

  it("muestra un error explícito si la cuenta no tiene negocio", () => {
    const html = render(React.createElement(OnboardingPage), { ...newOwner, negocio: null });
    expect(html).toContain("no tiene un negocio asociado");
    expect(html).not.toContain('name="nombre_sucursal"');
  });

  it("pre-llena ciudad, teléfono de sucursal y selector IANA desde el registro, y bloquea colaboradores sin mostrar error 403", () => {
    const prefilledHtml = render(
      React.createElement(OnboardingPage),
      {
        ...newOwner,
        perfil: { nombres: "Ana", apellidos: "López", telefono: "+528112345678", locale: "es-MX" },
        negocio: { id: "neg-1", nombre_comercial: "Mi negocio", slug: "mi-negocio", giro_comercial: "Salón", ciudad: "Monterrey", zona_horaria: "America/Monterrey" },
      },
      [],
      {
        config: { configuracion: { nombreNegocio: "Mi negocio", giroComercial: "Salón", pais: "MX", zonaHoraria: "America/Monterrey" } },
      },
    );
    expect(prefilledHtml).toContain("<select");
    expect(prefilledHtml).toContain('name="zona_horaria"');
    expect(prefilledHtml).toContain('value="America/Monterrey" selected=""');
    expect(prefilledHtml).toContain('value="Monterrey"');
    expect(prefilledHtml).toContain('value="+528112345678"');

    const managerHtml = render(React.createElement(OnboardingPage), {
      ...newOwner,
      access: { role: "manager", capabilities: ["appointments:read", "branches:write"] },
    });
    expect(managerHtml).toContain("Solo el propietario del negocio puede completar la configuración inicial");
    expect(managerHtml).toContain('href="/dashboard"');
    expect(managerHtml).not.toContain('name="nombre_sucursal"');
  });

  it("dashboard muestra checklist honesto cuando hay sucursal sin servicios o sin profesional asignado, y activa al completar", () => {
    const pendingHtml = render(
      React.createElement(DashboardPage),
      { ...newOwner, onboardingStatus: "complete", sucursalesCount: 1 },
      [{ id: "branch-1", nombre: "Centro" }],
      { servicios: [], profesionales: [] },
    );
    expect(pendingHtml).toContain("Configuración en progreso");
    expect(pendingHtml).toContain("1 / 3 pasos");
    expect(pendingHtml).toContain('href="/sucursales"');
    expect(pendingHtml).toContain('href="/personal"');
    expect(pendingHtml).not.toContain("Portal en línea activo");

    const liveHtml = render(
      React.createElement(DashboardPage),
      { ...newOwner, onboardingStatus: "complete", sucursalesCount: 1 },
      [{ id: "branch-1", nombre: "Centro" }],
      {
        servicios: [{ id: "srv-1", nombre: "Corte", duracion_minutos: 30, precio: 250, activo: true }],
        profesionales: [{ id: "prof-1", nombre: "Luis", activo: true, serviciosIds: ["srv-1"] }],
      },
    );
    expect(liveHtml).toContain("Portal en línea activo");
    expect(liveHtml).not.toContain("Configuración en progreso");
  });

  it("ModalNuevaSucursal exige estado y código postal cuando isFirstBranch es true", () => {
    const html = render(
      React.createElement(ModalNuevaSucursal, {
        isOpen: true,
        onClose: () => {},
        isFirstBranch: true,
        defaults: { ciudad: "Monterrey", telefono: "+528112345678", zonaHoraria: "America/Monterrey" },
      }),
      newOwner,
    );
    expect(html).toContain('id="sucursal-estado"');
    expect(html).toContain('id="sucursal-cp"');
    expect(html).toContain('value="Monterrey"');
    expect(html).toContain('value="+528112345678"');
    expect(html).not.toContain("Estado o Provincia <span class=\"text-text-muted");
    expect(html).not.toContain("Código Postal <span class=\"text-text-muted");
  });
});
