import { describe, expect, it } from "bun:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ConfiguracionPage from "@/app/(negocio)/configuracion/ConfiguracionView";
import { ConfiguracionTabSuscripcion } from "@/components/negocio/configuracion/ConfiguracionTabSuscripcion";
import { useConfiguracionForm } from "@/lib/hooks/use-configuracion-form";

const mockConfiguracion = {
  id: "neg-12345",
  nombreNegocio: "Barbería & Spa Vintage",
  slug: "barberia-vintage",
  logoUrl: null,
  giroComercial: "Barbería / Peluquería masculina",
  monedaPrincipal: "MXN",
  pais: "MX",
  zonaHoraria: "America/Mexico_City",
  telefonoClienteRequerido: true,
  emailClienteRequerido: true,
  notasClienteHabilitadas: true,
  politicaCancelacion: "Cancelaciones con al menos 24 horas de anticipación.",
  porcentajeAnticipo: 20,
  cobroAnticipoObligatorio: true,
};

const mockSuscripcionData = {
  data: {
    suscripcion: {
      id: "sub-123",
      negocio_id: "neg-12345",
      plan_nombre: "Plan Pro Multi-Sede",
      estado: "activa",
      limite_sucursales: 3,
      sucursales_usadas: 2,
    },
    sucursales_usadas: 2,
    sucursales_limite: 3,
  },
};

function renderWithClient(
  element: React.ReactElement,
  options?: {
    config?: typeof mockConfiguracion | null;
    isLoading?: boolean;
    capabilities?: string[];
    suscripcion?: typeof mockSuscripcionData | null;
    profesionales?: Array<{
      id: string;
      nombre: string;
      apellido?: string;
      email?: string;
      cargo?: string;
      sucursal_id?: string;
      activo?: boolean;
      serviciosIds: string[];
    }>;
  },
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const capabilities = options?.capabilities ?? [
    "config:read",
    "config:write",
    "billing:read",
    "staff:read",
  ];

  client.setQueryData(["auth", "me"], {
    user: { id: "user-1", email: "owner@example.com" },
    access: { role: "owner", capabilities },
  });

  if (!options?.isLoading) {
    client.setQueryData(["negocio", "configuracion"], {
      configuracion:
        options?.config !== undefined ? options.config : mockConfiguracion,
    });
    if (options?.suscripcion !== null) {
      client.setQueryData(
        ["negocio", "suscripcion"],
        options?.suscripcion ?? mockSuscripcionData,
      );
    }
    if (options?.profesionales !== undefined) {
      client.setQueryData(["negocio", "profesionales", undefined], {
        profesionales: options.profesionales,
      });
    }
  }

  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>{element}</QueryClientProvider>,
  );
  return { html, client };
}

async function withMinimalDom(fn: (container: unknown) => Promise<void>) {
  type FakeNode = {
    nodeType: number;
    nodeName: string;
    tagName?: string;
    childNodes: FakeNode[];
    parentNode: FakeNode | null;
    ownerDocument: unknown;
    nodeValue?: string;
    textContent?: string;
    data?: string;
    appendChild: (child: FakeNode) => FakeNode;
    insertBefore: (child: FakeNode, ref?: FakeNode | null) => FakeNode;
    removeChild: (child: FakeNode) => FakeNode;
    addEventListener: () => void;
    removeEventListener: () => void;
    setAttribute: () => void;
    removeAttribute: () => void;
  };
  const makeNode = (nodeType: number, name: string, doc: unknown): FakeNode => {
    const node: FakeNode = {
      nodeType,
      nodeName: name,
      tagName: nodeType === 1 ? name : undefined,
      childNodes: [],
      parentNode: null,
      ownerDocument: doc,
      appendChild(child) {
        child.parentNode = node;
        node.childNodes.push(child);
        return child;
      },
      insertBefore(child, ref) {
        child.parentNode = node;
        const idx = ref ? node.childNodes.indexOf(ref) : -1;
        if (idx === -1) node.childNodes.push(child);
        else node.childNodes.splice(idx, 0, child);
        return child;
      },
      removeChild(child) {
        const idx = node.childNodes.indexOf(child);
        if (idx !== -1) node.childNodes.splice(idx, 1);
        child.parentNode = null;
        return child;
      },
      addEventListener() {},
      removeEventListener() {},
      setAttribute() {},
      removeAttribute() {},
    };
    return node;
  };
  const doc: Record<string, unknown> = {
    nodeType: 9,
    defaultView: globalThis,
    activeElement: null,
    createElement: (tag: string) => makeNode(1, tag.toUpperCase(), doc),
    createTextNode: (t: string) =>
      Object.assign(makeNode(3, "#text", doc), { nodeValue: t, textContent: t, data: t }),
    createComment: (t: string) =>
      Object.assign(makeNode(8, "#comment", doc), { nodeValue: t, data: t }),
    addEventListener() {},
    removeEventListener() {},
  };
  const g = globalThis as Record<string, unknown>;
  const prev = {
    document: g.document,
    window: g.window,
    HTMLIFrameElement: g.HTMLIFrameElement,
    IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
  };
  g.document = doc;
  g.window = globalThis;
  g.HTMLIFrameElement = function HTMLIFrameElement() {};
  g.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await fn(makeNode(1, "DIV", doc));
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete g[k];
      else g[k] = v;
    }
  }
}

describe("Módulo de Configuración (/configuracion) — Tests de UI/UX", () => {
  it("debe renderizar el encabezado, botón de guardado y los selectores de pestañas", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage />);
    client.clear();

    expect(html).toContain("Configuración");
    expect(html).toContain("Administra los parámetros comerciales");
    expect(html).toContain("Guardar cambios");
    expect(html).toContain("Perfil Comercial");
    expect(html).toContain("Políticas y Reservas");
    expect(html).toContain("Plan y Suscripción");
  });

  it("debe renderizar los datos del Perfil Comercial con el slug en Space Mono y el enlace del portal", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage initialTab="perfil" />);
    client.clear();

    expect(html).toContain("Barbería &amp; Spa Vintage");
    expect(html).toContain("barberia-vintage");
    expect(html).toContain("agendur.com/reserva/");
    expect(html).toContain("Copiar enlace");
    expect(html).toContain("Abrir portal");
    expect(html).toContain("Moneda Comercial");
    expect(html).toContain("MXN ($) — Peso Mexicano");
    expect(html).toContain("Ciudad de México / Centro (GMT-6)");
    expect(html).toContain("Zona de peligro");
    expect(html).toContain("Eliminar mi cuenta");
    expect(html).toContain("conservaremos el historial");
  });

  it("debe renderizar la pestaña de Políticas y Reservas con anticipo, switches y campos Próximamente deshabilitados", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage initialTab="politicas" />);
    client.clear();

    expect(html).toContain("Cobro de Anticipo / Depósito");
    expect(html).toContain("Exigir anticipo obligatorio en el portal público");
    expect(html).toContain("20%");
    expect(html).toContain("Preajustes rápidos:");
    expect(html).toContain("Datos Requeridos al Cliente");
    expect(html).toContain("Teléfono obligatorio");
    expect(html).toContain("Correo electrónico obligatorio");
    expect(html).toContain("Permitir notas y comentarios del cliente");
    expect(html).toContain("Política de Cancelación y Reembolsos");
    expect(html).toContain("Cancelaciones con al menos 24 horas de anticipación.");
    expect(html).toContain("Ventana de Anticipación para Reservas");
    expect(html).toContain("Próximamente");
    expect(html).toMatch(/<select[^>]*id="anticipacionMinima"[^>]*disabled/);
    expect(html).toMatch(/<select[^>]*id="anticipacionMaxima"[^>]*disabled/);
    expect(html).toContain("opacity-60 cursor-not-allowed");
  });

  it("debe renderizar Plantillas de Notificaciones con Próximamente, editor deshabilitado y selectores de previsualización activos", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage initialTab="plantillas" />);
    client.clear();

    expect(html).toContain("Plantillas de Notificaciones");
    expect(html).toContain("Próximamente");
    expect(html).toContain("Personalización y envío automatizado próximamente disponible");
    expect(html).toMatch(/<textarea[^>]*id="templateText"[^>]*disabled/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>\{cliente\}<\/button>/);
    expect(html).toMatch(/<button[^>]*>.*WhatsApp.*<\/button>/);
    expect(html).toMatch(/<button[^>]*>.*SMS.*<\/button>/);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Confirmación inmediata<\/button>/);
    expect(html).toContain("Guardar cambios");
  });

  it("debe aislar el estado de plantillas por canal y tipo en useConfiguracionForm sin sobrescribirse entre tipos", async () => {
    await withMinimalDom(async (container) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      let latestForm!: ReturnType<typeof useConfiguracionForm>;

      function Harness() {
        latestForm = useConfiguracionForm(mockConfiguracion, "plantillas");
        return null;
      }

      const root = createRoot(container as unknown as Element);
      await act(async () => {
        root.render(
          <QueryClientProvider client={client}>
            <Harness />
          </QueryClientProvider>,
        );
      });

      const initialRecWa = latestForm.plantillaWhatsApp;
      const initialRecSms = latestForm.plantillaSMS;

      await act(async () => {
        latestForm.setTipoPlantilla("confirmacion");
      });
      const initialConfWa = latestForm.plantillaWhatsApp;
      expect(initialConfWa).not.toBe(initialRecWa);

      await act(async () => {
        latestForm.setPlantillaWhatsApp("Confirmación personalizada");
        latestForm.setCanalPlantilla("sms");
      });
      await act(async () => {
        latestForm.insertVariable("{cliente}");
        latestForm.setTipoPlantilla("cancelacion");
      });
      expect(latestForm.plantillaWhatsApp).not.toBe("Confirmación personalizada");

      await act(async () => {
        latestForm.setTipoPlantilla("recordatorio");
      });
      expect(latestForm.plantillaWhatsApp).toBe(initialRecWa);
      expect(latestForm.plantillaSMS).toBe(initialRecSms);

      await act(async () => {
        latestForm.setTipoPlantilla("confirmacion");
      });
      expect(latestForm.plantillaWhatsApp).toBe("Confirmación personalizada");
      expect(latestForm.plantillaSMS).toContain("{cliente}");

      await act(async () => {
        root.unmount();
      });
      client.clear();
    });
  });

  it("debe ocultar 'Guardar cambios' en Usuarios y roles y Plan y facturación", () => {
    const usuariosRes = renderWithClient(<ConfiguracionPage initialTab="usuarios" />, {
      profesionales: [],
    });
    usuariosRes.client.clear();
    expect(usuariosRes.html).not.toContain("Guardar cambios");

    const suscripcionRes = renderWithClient(<ConfiguracionPage initialTab="suscripcion" />);
    suscripcionRes.client.clear();
    expect(suscripcionRes.html).not.toContain("Guardar cambios");
  });

  it("debe eliminar la fila ficticia 'Gerente de Operaciones' en Usuarios y mostrar estado vacío limpio", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage initialTab="usuarios" />, {
      profesionales: [],
    });
    client.clear();

    expect(html).not.toContain("Gerente de Operaciones");
    expect(html).not.toContain("gerencia@negocio.com");
    expect(html).not.toContain("Matriz Centro");
    expect(html).toContain("Aún no hay especialistas adicionales registrados en el equipo.");
  });

  it("no debe disparar queries de suscripción ni profesionales cuando faltan capacidades billing:read y staff:read", () => {
    const usuariosRes = renderWithClient(<ConfiguracionPage initialTab="usuarios" />, {
      capabilities: ["config:read"],
      suscripcion: null,
    });
    expect(usuariosRes.client.getQueryCache().find({ queryKey: ["negocio", "profesionales", undefined] })).toBeUndefined();
    expect(usuariosRes.client.getQueryCache().find({ queryKey: ["negocio", "suscripcion"] })?.state.fetchStatus).toBe("idle");
    usuariosRes.client.clear();

    const withStaff = renderWithClient(<ConfiguracionPage initialTab="usuarios" />, {
      capabilities: ["config:read", "staff:read"],
      profesionales: [
        {
          id: "pro-1",
          nombre: "Carlos",
          apellido: "Ruiz",
          cargo: "Barbero Senior",
          email: "carlos@barberia.com",
          activo: true,
          serviciosIds: [],
        },
      ],
    });
    withStaff.client.clear();
    expect(withStaff.html).toContain("Carlos Ruiz");
    expect(withStaff.html).toContain("Barbero Senior");
  });

  it("debe renderizar la pestaña de Plan y Suscripción con capacidad de sedes, botón Stripe y badge real por estado", () => {
    const { html, client } = renderWithClient(
      <ConfiguracionPage initialTab="suscripcion" />,
    );
    client.clear();

    expect(html).toContain("Plan Pro Multi-Sede");
    expect(html).toContain("Activo");
    expect(html).toContain("Capacidad de sucursales:");
    expect(html).toContain("2 de 3 sedes");
    expect(html).toContain("Gestionar facturación y pagos");
    expect(html).toContain("Citas y reservas ilimitadas");
    expect(html).toContain("Recordatorios automáticos");

    const cases: Array<[string | undefined, string]> = [
      ["active", "Activo"],
      ["trialing", "Periodo de prueba"],
      ["past_due", "Pago vencido"],
      ["paused", "En pausa"],
      ["canceled", "Cancelado"],
      [undefined, "Sin plan"],
    ];
    for (const [estadoSuscripcion, expectedLabel] of cases) {
      const badgeHtml = renderToStaticMarkup(
        <ConfiguracionTabSuscripcion
          planNombre="Pro"
          estadoSuscripcion={estadoSuscripcion}
          sucursalesUsadas={1}
          sucursalesLimite={3}
          portalLoading={false}
          onOpenStripePortal={() => {}}
        />,
      );
      expect(badgeHtml).toContain(expectedLabel);
    }
  });

  it("debe mostrar el esqueleto de carga cuando la consulta está en progreso", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage />, { isLoading: true });
    client.clear();

    expect(html).toContain("animate-pulse");
    expect(html).toContain('data-testid="config-loading"');
  });

  it("debe renderizar el banner accesible de error con botón de reintento si no se encuentra configuración", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage />, { config: null });
    client.clear();

    expect(html).toContain("No se pudo cargar la configuración");
    expect(html).toContain("Reintentar");
    expect(html).toContain('role="alert"');
  });
});
