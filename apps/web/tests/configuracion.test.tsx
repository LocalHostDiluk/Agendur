import { describe, expect, it, mock, spyOn } from "bun:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ConfiguracionPage from "@/app/(negocio)/configuracion/ConfiguracionView";
import { ConfiguracionTabSuscripcion } from "@/components/negocio/configuracion/ConfiguracionTabSuscripcion";
import { ConfiguracionTabUsuarios } from "@/components/negocio/configuracion/ConfiguracionTabUsuarios";
import { useConfiguracionForm } from "@/lib/hooks/use-configuracion-form";
import { useConfiguracionPortal } from "@/lib/hooks/use-configuracion-portal";
import { useNotificacionesForm } from "@/lib/hooks/use-notificaciones-form";
import { usePersonal, type PersonalMiembro } from "@/lib/hooks/use-negocio-queries";
import { useCreatePersonal, useUpdatePersonal } from "@/lib/hooks/use-negocio-mutations";
import { DEFAULT_NOTIFICACIONES_CONFIG } from "@/lib/utils/notificaciones-plantillas";
import type { NotificacionEnvioItem, NotificacionesConfig } from "@/lib/types";
import { notify } from "@/lib/utils/toast";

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
    sucursales_usadas: 1, // activas; el contador del plan muestra las creadas
    sucursales_creadas: 2,
    sucursales_limite: 3,
  },
};

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
}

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
    personal?: PersonalMiembro[];
    sucursales?: Array<{
      id: string;
      nombre: string;
      direccion: string;
      ciudad: string;
      telefono: string;
      activa: boolean;
    }>;
    notificaciones?: NotificacionesConfig | null;
    notificacionesHistorial?: NotificacionEnvioItem[];
  },
) {
  const client = createTestQueryClient();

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
    if (options?.personal !== undefined) {
      client.setQueryData(["negocio", "personal"], {
        personal: options.personal,
      });
    }
    if (options?.sucursales !== undefined) {
      client.setQueryData(["negocio", "sucursales"], {
        sucursales: options.sucursales,
      });
    }
    if (options?.notificaciones !== null) {
      client.setQueryData(["negocio", "notificaciones"], {
        configuracion: options?.notificaciones ?? DEFAULT_NOTIFICACIONES_CONFIG,
      });
      client.setQueryData(["negocio", "notificaciones", "historial"], {
        envios: options?.notificacionesHistorial ?? [],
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
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  const activeTimers = new Set<ReturnType<typeof setTimeout>>();
  const prev = {
    document: g.document,
    window: g.window,
    HTMLIFrameElement: g.HTMLIFrameElement,
    IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    setTimeout: g.setTimeout,
    clearTimeout: g.clearTimeout,
  };
  g.document = doc;
  g.window = globalThis;
  g.HTMLIFrameElement = function HTMLIFrameElement() {};
  g.IS_REACT_ACT_ENVIRONMENT = true;
  g.setTimeout = ((handler: (...args: unknown[]) => void, timeout?: number, ...args: unknown[]) => {
    const id = originalSetTimeout((...cbArgs: unknown[]) => {
      activeTimers.delete(id);
      if (typeof handler === "function") {
        handler(...cbArgs);
      }
    }, timeout, ...args);
    activeTimers.add(id);
    return id;
  }) as typeof setTimeout;
  g.clearTimeout = ((id?: ReturnType<typeof setTimeout>) => {
    if (id !== undefined) activeTimers.delete(id);
    originalClearTimeout(id);
  }) as typeof clearTimeout;
  try {
    await fn(makeNode(1, "DIV", doc));
  } finally {
    await act(async () => {
      await new Promise<void>((resolve) => originalSetTimeout(resolve, 25));
    });
    for (const id of activeTimers) {
      originalClearTimeout(id);
    }
    activeTimers.clear();
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete g[k];
      else g[k] = v;
    }
  }
}

async function drainMacrotasks(ms = 25) {
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, ms));
  });
}

async function cleanupMountedRoot(
  root: ReturnType<typeof createRoot> | null,
  client?: QueryClient,
) {
  if (client) {
    await client.cancelQueries();
  }
  if (root) {
    await act(async () => {
      root.unmount();
    });
  }
  if (client) {
    await client.cancelQueries();
    client.clear();
  }
  await drainMacrotasks();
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
    expect(html).toContain("datesync.me/reserva/");
    expect(html).toContain("Copiar enlace");
    expect(html).toContain("Abrir portal");
    expect(html).toContain("Moneda Comercial");
    expect(html).toContain("MXN ($) — Peso Mexicano");
    expect(html).toContain("Ciudad de México / Centro (GMT-6)");
    expect(html).toContain("Zona de peligro");
    expect(html).toContain("Eliminar mi cuenta");
    expect(html).toContain("conservaremos el historial");
  });

  it("debe renderizar la pestaña de Políticas y Reservas con anticipo deshabilitado y ventana de anticipación editable", () => {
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
    expect(html).toMatch(/<select[^>]*id="anticipacionMinima"/);
    expect(html).not.toMatch(/<select[^>]*id="anticipacionMinima"[^>]*disabled/);
    expect(html).not.toMatch(/<select[^>]*id="anticipacionMaxima"[^>]*disabled/);
    expect(html).toContain("Sin anticipación mínima");
    expect(html).toContain("opacity-60 cursor-not-allowed");
  });

  it("debe renderizar Plantillas de Notificaciones habilitada sin Próximamente/Beta con canales Email, WhatsApp y SMS", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage initialTab="plantillas" />, {
      notificaciones: {
        ...DEFAULT_NOTIFICACIONES_CONFIG,
        proveedoresEstado: { email: true, whatsapp: false, sms: false },
      },
      notificacionesHistorial: [
        {
          id: "env-1",
          citaId: null,
          evento: "prueba",
          canal: "email",
          destinatario: "cliente@correo.com",
          programadoPara: "2026-09-30T15:00:00Z",
          estado: "enviado",
          intentos: 1,
          enviadoAt: "2026-09-30T15:00:05Z",
          ultimoError: null,
          createdAt: "2026-09-30T15:00:00Z",
        },
      ],
    });
    client.clear();

    expect(html).toContain("Plantillas de Notificaciones");
    expect(html).not.toContain("Próximamente");
    expect(html).toContain("Email");
    expect(html).toContain("WhatsApp");
    expect(html).toContain("SMS");
    expect(html).toContain("Conectado");
    expect(html).toContain("Requiere configurar proveedor");
    expect(html).toContain("Asunto del correo");
    expect(html).toMatch(/<textarea[^>]*id="templateText"/);
    expect(html).not.toMatch(/<textarea[^>]*id="templateText"[^>]*disabled/);
    expect(html).toMatch(/<button[^>]*>\{cliente\}<\/button>/);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>\{cliente\}<\/button>/);
    expect(html).toContain("Vista Previa del Cliente");
    expect(html).toContain("#TK-4820");
    expect(html).toContain("border-dashed border-border");
    expect(html).toContain("w-5 h-5 rounded-full bg-background border border-border");
    expect(html).not.toContain("Beta");
    expect(html).toContain("Guardar cambios");
    expect(html).toContain("Enviar prueba");
    expect(html).toContain("cliente@correo.com");
    expect(html).toContain("Enviado");

    const loadingRes = renderWithClient(<ConfiguracionPage initialTab="plantillas" />, {
      notificaciones: null,
    });
    loadingRes.client.clear();
    expect(loadingRes.html).toContain('data-testid="notificaciones-loading"');
    expect(loadingRes.html).toContain("skel-block");
  });

  it("debe aislar estado de plantillas por canal (Email/WhatsApp/SMS) y evento en useNotificacionesForm", async () => {
    const originalFetch = globalThis.fetch;
    await withMinimalDom(async (container) => {
      const client = createTestQueryClient();
      client.setQueryData(["negocio", "notificaciones"], {
        configuracion: DEFAULT_NOTIFICACIONES_CONFIG,
      });
      client.setQueryData(["negocio", "notificaciones", "historial"], { envios: [] });
      const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];
      globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
        calls.push({
          url: String(url),
          method: init?.method || "GET",
          body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
        });
        return Promise.resolve(new Response(JSON.stringify({ ok: true, configuracion: DEFAULT_NOTIFICACIONES_CONFIG, envios: [] }), { status: 200 }));
      }) as unknown as typeof fetch;

      let latestForm!: ReturnType<typeof useNotificacionesForm>;
      function Harness() {
        latestForm = useNotificacionesForm();
        return null;
      }

      let root: ReturnType<typeof createRoot> | null = null;
      try {
        root = createRoot(container as unknown as Element);
        await act(async () => {
          root!.render(
            <QueryClientProvider client={client}>
              <Harness />
            </QueryClientProvider>,
          );
        });

        expect(latestForm.canalActivo).toBe("email");
        expect(latestForm.eventoActivo).toBe("recordatorio");
        const initialRecEmail = latestForm.bodyActual;

        await act(async () => {
          latestForm.setEventoActivo("confirmacion");
        });
        expect(latestForm.bodyActual).not.toBe(initialRecEmail);

        await act(async () => {
          latestForm.setBodyActual("Confirmación por correo personalizada");
          latestForm.setCanalActivo("whatsapp");
        });
        await act(async () => {
          latestForm.setBodyActual("Confirmación WA personalizada");
          latestForm.setCanalActivo("sms");
        });
        await act(async () => {
          latestForm.insertVariable("{cliente}");
          latestForm.setEventoActivo("cancelacion");
        });
        expect(latestForm.bodyActual).not.toContain("Confirmación");

        await act(async () => {
          latestForm.setEventoActivo("recordatorio");
          latestForm.setCanalActivo("email");
        });
        expect(latestForm.bodyActual).toBe(initialRecEmail);

        await act(async () => {
          latestForm.setEventoActivo("confirmacion");
          latestForm.setCanalActivo("email");
        });
        expect(latestForm.bodyActual).toBe("Confirmación por correo personalizada");

        await act(async () => {
          latestForm.setCanalActivo("whatsapp");
        });
        expect(latestForm.bodyActual).toBe("Confirmación WA personalizada");

        await act(async () => {
          latestForm.setCanalActivo("sms");
        });
        expect(latestForm.bodyActual).toContain("{cliente}");

        await act(async () => {
          latestForm.resetCurrentTemplate();
        });
        expect(latestForm.bodyActual).toBe(DEFAULT_NOTIFICACIONES_CONFIG.plantillas.confirmacion.sms);

        await act(async () => {
          await latestForm.handleSave();
          await latestForm.handleSendTest("5512345678");
        });
        expect(calls.some((c) => c.url === "/api/negocio/notificaciones" && c.method === "PUT")).toBe(true);
        expect(calls.some((c) => c.url === "/api/negocio/notificaciones/prueba" && c.method === "POST" && c.body?.destino === "5512345678")).toBe(true);
      } finally {
        await cleanupMountedRoot(root, client);
        notify.clear();
        globalThis.fetch = originalFetch;
      }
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

    const expiredTrialHtml = renderToStaticMarkup(
      <ConfiguracionTabSuscripcion
        planNombre="Starter"
        estadoSuscripcion="trialing"
        estaVencida={true}
        sucursalesUsadas={1}
        sucursalesLimite={1}
        portalLoading={false}
        onOpenStripePortal={() => {}}
      />,
    );
    expect(expiredTrialHtml).toContain("Prueba vencida");
    expect(expiredTrialHtml).toContain('role="status"');
    expect(expiredTrialHtml).toContain("Tu suscripción o periodo de prueba ha expirado.");

    const expiredActiveHtml = renderToStaticMarkup(
      <ConfiguracionTabSuscripcion
        planNombre="Pro"
        estadoSuscripcion="active"
        estaVencida={true}
        sucursalesUsadas={1}
        sucursalesLimite={3}
        portalLoading={false}
        onOpenStripePortal={() => {}}
      />,
    );
    expect(expiredActiveHtml).toContain("Suscripción vencida");
    expect(expiredActiveHtml).toContain('role="status"');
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

  it("INC-04: debe deshabilitar #cobroAnticipo, #porcentajeAnticipo y preajustes con Próximamente", () => {
    const { html, client } = renderWithClient(<ConfiguracionPage initialTab="politicas" />);
    client.clear();

    expect(html).toContain("Cobro de Anticipo / Depósito");
    expect(html).toContain("Próximamente");
    expect(html).toContain("Cobro de anticipos en línea mediante pasarela próximamente disponible");
    expect(html).toMatch(/<button[^>]*id="cobroAnticipo"[^>]*disabled/);
    expect(html).toMatch(/<input[^>]*id="porcentajeAnticipo"[^>]*disabled/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>20%<\/button>/);
    expect(html).toContain("opacity-60 cursor-not-allowed");
  });

  it("INC-05: debe mostrar Starter, Pro y Business y solo mostrar 'Gestionar en Stripe' cuando customerExternalId está definido", () => {
    const withoutCustomer = renderToStaticMarkup(
      <ConfiguracionTabSuscripcion
        planNombre="Starter"
        estadoSuscripcion="trialing"
        sucursalesUsadas={1}
        sucursalesLimite={1}
        portalLoading={false}
        onOpenStripePortal={() => {}}
      />,
    );
    expect(withoutCustomer).toContain("Starter");
    expect(withoutCustomer).toContain("$199 MXN/mes");
    expect(withoutCustomer).toContain("Pro");
    expect(withoutCustomer).toContain("$399 MXN/mes");
    expect(withoutCustomer).toContain("Business");
    expect(withoutCustomer).toContain("Cotización empresarial");
    expect(withoutCustomer).not.toContain("Gestionar en Stripe");

    const withCustomer = renderToStaticMarkup(
      <ConfiguracionTabSuscripcion
        planNombre="Pro"
        estadoSuscripcion="active"
        customerExternalId="cus_12345"
        sucursalesUsadas={1}
        sucursalesLimite={3}
        portalLoading={false}
        onOpenStripePortal={() => {}}
        intervaloPlan="anual"
      />,
    );
    expect(withCustomer).toContain("Gestionar en Stripe");
    expect(withCustomer).toContain("$1,908 MXN/año");
    expect(withCustomer).toContain("$3,828 MXN/año");
  });

  it("INC-05: useConfiguracionPortal debe enviar POST /api/negocio/suscripcion y manejar checkoutUrl y pending_confirmation", async () => {
    const originalFetch = globalThis.fetch;
    await withMinimalDom(async (container) => {
      let latestPortal!: ReturnType<typeof useConfiguracionPortal>;
      const g = globalThis as Record<string, unknown>;
      const prevLocation = g.location;
      const loc = { href: "https://agendur.test/configuracion?tab=suscripcion", origin: "https://agendur.test", search: "?tab=suscripcion" };
      g.location = loc;

      function Harness() {
        latestPortal = useConfiguracionPortal("mi-negocio", "owner@test.com");
        return null;
      }

      let root: ReturnType<typeof createRoot> | null = null;
      try {
        root = createRoot(container as unknown as Element);
        await act(async () => {
          root!.render(<Harness />);
        });

        const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          calls.push({ url: String(url), body });
          if (body.plan_nombre === "business") {
            return Promise.resolve(new Response(JSON.stringify({ ok: true, estado: "pending_confirmation", message: "Solicitud registrada." }), { status: 200 }));
          }
          return Promise.resolve(new Response(JSON.stringify({ ok: true, checkoutUrl: "https://checkout.stripe.test/session_1" }), { status: 200 }));
        }) as unknown as typeof fetch;

        await act(async () => {
          await latestPortal.handleCambiarPlan("pro");
        });
        expect(calls[0]).toEqual({
          url: "/api/negocio/suscripcion",
          body: {
            plan_nombre: "pro",
            intervalo: "mensual",
            pasarela: "stripe",
            successUrl: "https://agendur.test/configuracion?tab=suscripcion",
            cancelUrl: "https://agendur.test/configuracion?tab=suscripcion",
          },
        });
        expect(loc.href).toBe("https://checkout.stripe.test/session_1");

        await act(async () => {
          await latestPortal.handleCambiarPlan("business", "manual");
        });
        expect(calls[1]?.body.plan_nombre).toBe("business");
        expect(calls[1]?.body.pasarela).toBe("manual");
      } finally {
        await cleanupMountedRoot(root);
        notify.clear();
        if (prevLocation === undefined) delete g.location;
        else g.location = prevLocation;
        globalThis.fetch = originalFetch;
      }
    });
  });

  it("INC-06: useConfiguracionForm debe sincronizar activeTab con ?tab= cuando initialTab es perfil", async () => {
    await withMinimalDom(async (container) => {
      const client = createTestQueryClient();
      const g = globalThis as Record<string, unknown>;
      const prevLocation = g.location;
      g.location = { search: "?tab=suscripcion", href: "https://agendur.test/configuracion?tab=suscripcion" };

      let latestForm!: ReturnType<typeof useConfiguracionForm>;
      function Harness() {
        latestForm = useConfiguracionForm(mockConfiguracion, "perfil");
        return null;
      }

      let root: ReturnType<typeof createRoot> | null = null;
      try {
        root = createRoot(container as unknown as Element);
        await act(async () => {
          root!.render(
            <QueryClientProvider client={client}>
              <Harness />
            </QueryClientProvider>,
          );
        });
        expect(latestForm.activeTab).toBe("suscripcion");
      } finally {
        await cleanupMountedRoot(root, client);
        if (prevLocation === undefined) delete g.location;
        else g.location = prevLocation;
      }
    });
  });

  it("INC-06: ConfiguracionTabUsuarios debe listar ['negocio', 'personal'] y habilitar 'Invitar usuario' con staff:write", () => {
    const personalList: PersonalMiembro[] = [
      {
        id: "col-1",
        kind: "collaborator",
        usuarioId: "usr-2",
        nombre: "Lucía",
        apellido: "Méndez",
        email: "lucia@negocio.com",
        telefono: null,
        rol: "manager",
        sucursalId: null,
        activo: true,
        servicioIds: [],
      },
      {
        id: "pro-9",
        kind: "professional",
        usuarioId: null,
        nombre: "Diego",
        apellido: "Castro",
        email: "diego@negocio.com",
        telefono: null,
        rol: "professional",
        sucursalId: "suc-1",
        activo: false,
        servicioIds: [],
      },
    ];

    const readOnly = renderWithClient(<ConfiguracionPage initialTab="usuarios" />, {
      capabilities: ["config:read", "staff:read"],
      personal: personalList,
      sucursales: [{ id: "suc-1", nombre: "Sede Norte", direccion: "Av 1", ciudad: "MTY", telefono: "8100000000", activa: true }],
    });
    readOnly.client.clear();
    expect(readOnly.html).toContain("Lucía Méndez");
    expect(readOnly.html).toContain("Diego Castro");
    expect(readOnly.html).toContain("Todas las sedes");
    expect(readOnly.html).toContain("Sede Norte");
    expect(readOnly.html).toMatch(/<button[^>]*\sdisabled(?:=""|\s|>)[^>]*>.*?Invitar usuario.*?<\/button>/);

    const writable = renderWithClient(<ConfiguracionPage initialTab="usuarios" />, {
      capabilities: ["config:read", "staff:read", "staff:write"],
      personal: personalList,
      sucursales: [{ id: "suc-1", nombre: "Sede Norte", direccion: "Av 1", ciudad: "MTY", telefono: "8100000000", activa: true }],
    });
    writable.client.clear();
    expect(writable.html).not.toMatch(/<button[^>]*\sdisabled(?:=""|\s|>)[^>]*>.*?Invitar usuario.*?<\/button>/);
    expect(writable.html).toContain('aria-label="Rol de Lucía"');
    expect(writable.html).toContain("Desactivar");
    expect(writable.html).toContain("Activar");

    const standaloneEmpty = renderToStaticMarkup(
      <ConfiguracionTabUsuarios canWriteStaff={true} personal={[]} />,
    );
    expect(standaloneEmpty).toContain("Aún no hay especialistas adicionales registrados en el equipo.");
  });

  it("INC-06: usePersonal, useCreatePersonal y useUpdatePersonal deben usar /api/negocio/personal e invalidar cachés", async () => {
    const originalFetch = globalThis.fetch;
    await withMinimalDom(async (container) => {
      const client = createTestQueryClient();
      const invalidateSpy = spyOn(client, "invalidateQueries");
      const calls: Array<{ url: string; method: string; body?: unknown }> = [];

      let root: ReturnType<typeof createRoot> | null = null;
      try {
        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          calls.push({
            url: String(url),
            method: init?.method || "GET",
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
          });
          return Promise.resolve(new Response(JSON.stringify({ ok: true, personal: [] }), { status: 200 }));
        }) as unknown as typeof fetch;

        let createHook!: ReturnType<typeof useCreatePersonal>;
        let updateHook!: ReturnType<typeof useUpdatePersonal>;
        function Harness() {
          usePersonal(true);
          createHook = useCreatePersonal();
          updateHook = useUpdatePersonal();
          return null;
        }

        root = createRoot(container as unknown as Element);
        await act(async () => {
          root!.render(
            <QueryClientProvider client={client}>
              <Harness />
            </QueryClientProvider>,
          );
        });

        const query = client.getQueryCache().find({ queryKey: ["negocio", "personal"] });
        expect(query).toBeDefined();

        await act(async () => {
          await createHook.mutateAsync({ email: "recep@negocio.com", rol: "receptionist", sucursalId: "suc-1" });
          await updateHook.mutateAsync({ id: "col-1", kind: "collaborator", rol: "manager", activo: false });
        });

        expect(calls).toContainEqual({ url: "/api/negocio/personal", method: "GET", body: undefined });
        expect(calls).toContainEqual({
          url: "/api/negocio/personal",
          method: "POST",
          body: { email: "recep@negocio.com", rol: "receptionist", sucursalId: "suc-1" },
        });
        expect(calls).toContainEqual({
          url: "/api/negocio/personal",
          method: "PATCH",
          body: { id: "col-1", kind: "collaborator", rol: "manager", activo: false },
        });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "personal"] });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "profesionales"] });
      } finally {
        await cleanupMountedRoot(root, client);
        invalidateSpy.mockRestore();
        globalThis.fetch = originalFetch;
      }
    });
  });
});
