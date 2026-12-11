import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextRequest } from "next/server";
import SucursalesPage from "@/app/(negocio)/sucursales/page";
import { PATCH as patchBranch } from "@/app/api/negocio/sucursales/route";
import {
  SucursalesHeader,
  SucursalesBranchCard,
  SucursalesServiceCatalog,
  SucursalesServiceCard,
  ModalNuevaSucursal,
  ModalNuevoServicio,
} from "@/components/negocio";
import { useModalSucursalForm } from "@/lib/hooks/use-modal-sucursal-form";
import { useModalServicioForm } from "@/lib/hooks/use-modal-servicio-form";
import { useSucursalesMutations } from "@/lib/hooks/use-sucursales-mutations";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";
import { ROLE_CAPABILITIES } from "@/lib/auth/negocio-access";

const mockSucursales = [
  {
    id: "suc-1",
    nombre: "Sucursal Central Polanco",
    es_matriz: true,
    direccion: "Av. Horacio 450",
    ciudad: "CDMX",
    estado_provincia: "CDMX",
    codigo_postal: "11560",
    telefono: "+52 55 4160 0001",
    activa: true,
    personalCount: 5,
  },
  {
    id: "suc-2",
    nombre: "Sucursal Roma Norte",
    es_matriz: false,
    direccion: "Colima 180",
    ciudad: "CDMX",
    estado_provincia: "CDMX",
    codigo_postal: "06700",
    telefono: "+52 55 4160 0002",
    activa: false,
    personalCount: 2,
  },
];

const mockServicios = [
  {
    id: "serv-1",
    nombre: "Corte de Cabello Clásico",
    descripcion: "Corte tradicional con lavado y peinado",
    duracion_minutos: 45,
    precio: 350,
    moneda: "MXN",
    activo: true,
  },
  {
    id: "serv-2",
    nombre: "Afeitado con Toalla Caliente",
    descripcion: "Ritual completo de afeitado tradicional",
    duracion_minutos: 30,
    precio: 280,
    moneda: "MXN",
    activo: false,
  },
];

function renderComponent(
  element: React.ReactElement,
  options?: {
    auth?: unknown;
    sucursales?: unknown[];
    servicios?: unknown[];
  },
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  client.setQueryData(
    ["auth", "me"],
    options?.auth ?? {
      negocio: {
        id: "neg-1",
        nombre_comercial: "Barbería Agendur",
        slug: "barberia-agendur",
      },
    },
  );

  client.setQueryData(["negocio", "sucursales"], {
    sucursales: options?.sucursales ?? mockSucursales,
  });

  client.setQueryData(["negocio", "servicios"], {
    servicios: options?.servicios ?? mockServicios,
  });

  const html = renderToStaticMarkup(
    React.createElement(QueryClientProvider, { client }, element),
  );
  client.clear();
  return html;
}

describe("Página de Sucursales y Servicios (apps/web/app/(negocio)/sucursales/page.tsx)", () => {
  it("renderiza el encabezado principal con tipografía Bricolage y selector de pestañas", () => {
    const html = renderComponent(<SucursalesPage />);

    // Encabezado
    expect(html).toContain("Servicios y sucursales");
    expect(html).toContain("font-bricolage");
    expect(html).toContain("Administra las sedes físicas de tu negocio");

    // Selector de pestañas accesible
    expect(html).toContain('role="tablist"');
    expect(html).toContain('id="tab-sucursales"');
    expect(html).toContain('id="tab-servicios"');
    expect(html).toContain("Sucursales");
    expect(html).toContain("Servicios");

    // Botón de acción
    expect(html).toContain("Agregar Sucursal");
  });

  it("renderiza tarjetas de sucursales con badge MATRIZ, estado ACTIVA/INACTIVA y enlace a portal", () => {
    const html = renderComponent(<SucursalesPage />);

    // Datos de la primera sucursal (Matriz y Activa)
    expect(html).toContain("Sucursal Central Polanco");
    expect(html).toContain("MATRIZ");
    expect(html).toContain("ACTIVA");
    expect(html).toContain("Av. Horacio 450");
    expect(html).toContain("+52 55 4160 0001");
    expect(html).toContain("5 Profesionales");

    // Enlace público al portal
    expect(html).toContain("/reserva/barberia-agendur");
    expect(html).toContain("Portal público");

    // Datos de la segunda sucursal (Inactiva)
    expect(html).toContain("Sucursal Roma Norte");
    expect(html).toContain("INACTIVA");
    expect(html).toContain("+52 55 4160 0002");
    expect(html).toContain("2 Profesionales");
  });

  it("renderiza estado vacío cuando no existen sucursales registradas", () => {
    const html = renderComponent(<SucursalesPage />, {
      sucursales: [],
    });

    expect(html).toContain("Aún no tienes sucursales registradas");
    expect(html).toContain("Crear primera sucursal");
  });

  it("cumple tokens de pestañas canónicas y botón de acción contextual con Button primitivo", () => {
    const html = renderComponent(<SucursalesPage />);

    // Tokens canónicos de pestañas (§5.4, §5.5)
    expect(html).toContain(
      "bg-surface-alt/70 border border-border rounded-xl text-xs sm:text-sm font-medium",
    );

    // Botón primario oficial Button
    expect(html).toContain("bg-[var(--action-bg)] text-[var(--action-fg)]");
    expect(html).toContain("Agregar Sucursal");
  });

  it("implementa transformación responsive (§8): tabla desktop (hidden sm:table) y lista de cards (block sm:hidden)", () => {
    const html = renderComponent(<SucursalesPage />);

    // Tabla desktop
    expect(html).toContain("hidden sm:table");

    // Cards mobile apiladas
    expect(html).toContain("block sm:hidden");

    // Tipografía Bricolage Grotesque y Space Mono en cards
    expect(html).toContain("font-bricolage");
    expect(html).toContain("font-mono");

    // Pares clave:valor en vista móvil
    expect(html).toContain("Dirección:");
    expect(html).toContain("Teléfono:");
    expect(html).toContain("Equipo:");
  });

  it("utiliza primitivas oficiales Badge y Button con acciones accesibles", () => {
    const html = renderComponent(<SucursalesPage />);

    // Badge oficial
    expect(html).toContain("inline-flex items-center gap-x-1.5 font-medium rounded-full");
    expect(html).toContain("text-[var(--success-text)] bg-success-soft");

    // Botones con variante danger para eliminación
    expect(html).toContain("bg-[var(--danger-action)] text-white");
    expect(html).toContain("aria-label=\"Eliminar sucursal Sucursal Central Polanco\"");
  });

  it("no muestra la sincronización con Google Business ni marcas de pendiente", () => {
    const html = renderComponent(<SucursalesPage />);

    expect(html).not.toContain("Google Business");
    expect(html).not.toContain("border-amber-500/30");
  });

  it("oculta controles de escritura de sucursales cuando el rol carece de branches:write (URG-30.2)", () => {
    for (const role of ["receptionist", "professional"] as const) {
      const html = renderComponent(<SucursalesPage />, {
        auth: {
          negocio: { id: "neg-1", nombre_comercial: "Barbería Agendur", slug: "barberia-agendur" },
          access: { role, capabilities: ROLE_CAPABILITIES[role] },
        },
      });
      expect(html).toContain("Sucursal Central Polanco");
      expect(html).toContain("Portal público");
      expect(html).not.toContain("Agregar Sucursal");
      expect(html).not.toContain("Eliminar");

      const emptyHtml = renderComponent(<SucursalesPage />, {
        sucursales: [],
        auth: {
          negocio: { id: "neg-1", nombre_comercial: "Barbería Agendur", slug: "barberia-agendur" },
          access: { role, capabilities: ROLE_CAPABILITIES[role] },
        },
      });
      expect(emptyHtml).not.toContain("Crear primera sucursal");
    }

    const managerHtml = renderComponent(<SucursalesPage />, {
      auth: {
        negocio: { id: "neg-1", nombre_comercial: "Barbería Agendur", slug: "barberia-agendur" },
        access: { role: "manager", capabilities: ROLE_CAPABILITIES.manager },
      },
    });
    expect(managerHtml).toContain("Agregar Sucursal");
    expect(managerHtml).toContain("Eliminar");
  });

  it("deshabilita Agregar Sucursal y explica el límite cuando el plan está lleno", () => {
    const html = renderToStaticMarkup(
      <SucursalesHeader
        activeTab="sucursales"
        limiteSucursales={1}
        onOpenModalSucursal={() => {}}
        onOpenModalServicio={() => {}}
      />,
    );
    expect(html).toContain("Tu plan permite 1 sucursal.");
    expect(html).toMatch(/<button[^>]*disabled/);
  });

  it("oculta controles de escritura de servicios cuando falta services:write (URG-30.2)", () => {
    const readOnlyHeader = renderToStaticMarkup(
      <SucursalesHeader
        activeTab="servicios"
        canWriteBranches={false}
        canWriteServices={false}
        onOpenModalSucursal={() => {}}
        onOpenModalServicio={() => {}}
      />,
    );
    expect(readOnlyHeader).not.toContain("Agregar Servicio");

    const readOnlyCatalog = renderToStaticMarkup(
      <SucursalesServiceCatalog
        servicios={mockServicios}
        isLoading={false}
        isError={false}
        updatingServiceId={null}
        canWriteServices={false}
        onRetry={() => {}}
        onCreateFirst={() => {}}
        onToggleActivo={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(readOnlyCatalog).toContain("Corte de Cabello Clásico");
    expect(readOnlyCatalog).toContain("ACTIVA");
    expect(readOnlyCatalog).toContain("PAUSADA");
    expect(readOnlyCatalog).not.toContain("Pausar");
    expect(readOnlyCatalog).not.toContain("Activar");
    expect(readOnlyCatalog).not.toContain("Eliminar");

    const emptyReadOnlyCatalog = renderToStaticMarkup(
      <SucursalesServiceCatalog
        servicios={[]}
        isLoading={false}
        isError={false}
        updatingServiceId={null}
        canWriteServices={false}
        onRetry={() => {}}
        onCreateFirst={() => {}}
        onToggleActivo={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(emptyReadOnlyCatalog).not.toContain("Crear primer servicio");

    const writableCatalog = renderToStaticMarkup(
      <SucursalesServiceCatalog
        servicios={mockServicios}
        isLoading={false}
        isError={false}
        updatingServiceId={null}
        canWriteServices={true}
        onRetry={() => {}}
        onCreateFirst={() => {}}
        onToggleActivo={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(writableCatalog).toContain("Pausar");
    expect(writableCatalog).toContain("Activar");
    expect(writableCatalog).toContain("Eliminar");
  });

  it("muestra acciones de editar y pausar/activar según branches:write y services:write (INC-15)", () => {
    const writableHtml = renderComponent(<SucursalesPage />);
    expect(writableHtml).toContain('aria-label="Editar sucursal Sucursal Central Polanco"');
    expect(writableHtml).toContain('aria-label="Editar sucursal Sucursal Roma Norte"');
    // Pausar/activar es ahora un interruptor (role="switch") cuyo estado lo da aria-checked.
    expect(writableHtml).toContain('role="switch" aria-checked="true" aria-label="Disponible para reservas: Sucursal Central Polanco" title="La sucursal matriz no puede pausarse" disabled=""');
    expect(writableHtml).toContain('role="switch" aria-checked="false" aria-label="Disponible para reservas: Sucursal Roma Norte" title="Activar sucursal"');

    for (const role of ["receptionist", "professional"] as const) {
      const readOnlyHtml = renderComponent(<SucursalesPage />, {
        auth: {
          negocio: { id: "neg-1", nombre_comercial: "Barbería Agendur", slug: "barberia-agendur" },
          access: { role, capabilities: ROLE_CAPABILITIES[role] },
        },
      });
      expect(readOnlyHtml).not.toContain("Editar sucursal");
      expect(readOnlyHtml).not.toContain("Pausar sucursal");
      expect(readOnlyHtml).not.toContain("Activar sucursal");
      expect(readOnlyHtml).not.toContain('role="switch"');
    }

    const readOnlyCard = renderToStaticMarkup(
      <SucursalesBranchCard sucursal={mockSucursales[1]} canWrite={false} onDelete={() => {}} />,
    );
    expect(readOnlyCard).not.toContain("Editar");
    expect(readOnlyCard).not.toContain("Activar");
    expect(readOnlyCard).not.toContain("Eliminar");

    const writableServiceCatalog = renderToStaticMarkup(
      <SucursalesServiceCatalog
        servicios={mockServicios}
        isLoading={false}
        isError={false}
        updatingServiceId={null}
        canWriteServices={true}
        onRetry={() => {}}
        onCreateFirst={() => {}}
        onToggleActivo={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(writableServiceCatalog).toContain('aria-label="Editar servicio Corte de Cabello Clásico"');
    expect(writableServiceCatalog).toContain('aria-label="Editar servicio Afeitado con Toalla Caliente"');

    const readOnlyServiceCard = renderToStaticMarkup(
      <SucursalesServiceCard
        servicio={mockServicios[0]}
        isUpdating={false}
        canWrite={false}
        onToggleActivo={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(readOnlyServiceCard).not.toContain("Editar");
    expect(readOnlyServiceCard).not.toContain("Pausar");
    expect(readOnlyServiceCard).not.toContain("Eliminar");
  });

  it("ModalNuevaSucursal y ModalNuevoServicio soportan modo edición con precarga y horario semanal (INC-15, INC-03)", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["negocio", "horarios-sucursal", "suc-1"], {
      horarios: [{ dia_semana: 1, hora_apertura: "08:00:00", hora_cierre: "16:30:00" }],
    });

    const editBranchHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <ModalNuevaSucursal isOpen={true} onClose={() => {}} sucursalToEdit={mockSucursales[0]} />
      </QueryClientProvider>,
    );
    expect(editBranchHtml).toContain("Editar Sucursal");
    expect(editBranchHtml).toContain("Guardar Cambios");
    expect(editBranchHtml).toContain('value="Sucursal Central Polanco"');
    expect(editBranchHtml).toContain('value="Av. Horacio 450"');
    expect(editBranchHtml).toContain("Horario Semanal de la Sucursal");
    expect(editBranchHtml).toContain('aria-pressed="true" aria-label="Lun: abierto"');
    expect(editBranchHtml).toContain('aria-pressed="false" aria-label="Mar: cerrado"');
    expect(editBranchHtml).toContain('<option value="08:00" selected="">08:00</option>');
    expect(editBranchHtml).toContain('<option value="16:30" selected="">16:30</option>');

    const editServiceHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <ModalNuevoServicio isOpen={true} onClose={() => {}} servicioToEdit={mockServicios[0]} />
      </QueryClientProvider>,
    );
    expect(editServiceHtml).toContain("Editar Servicio");
    expect(editServiceHtml).toContain("Guardar Cambios");
    expect(editServiceHtml).toContain('value="Corte de Cabello Clásico"');
    expect(editServiceHtml).toContain('value="45"');
    expect(editServiceHtml).toContain('value="350"');
    client.clear();
  });
});

function renderHook<T>(hookFn: () => T, client: QueryClient): T {
  let result!: T;
  function Harness() {
    result = hookFn();
    return null;
  }
  renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
  return result;
}

describe("Hooks de edición y toggle de sucursales y servicios (INC-15, INC-03)", () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("useModalSucursalForm envía PATCH /api/negocio/sucursales y PUT /api/negocio/sucursales/horarios en edición", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["negocio", "horarios-sucursal", "suc-1"], {
      horarios: [{ dia_semana: 1, hora_apertura: "08:30:00", hora_cierre: "17:00:00" }],
    });
    const calls: { url: string; method: string; body: Record<string, unknown> | null }[] = [];
    globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url: String(url), method: init?.method ?? "GET", body });
      return Promise.resolve(
        new Response(JSON.stringify({ sucursal: mockSucursales[0], horarios: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as unknown as typeof fetch;

    const invalidateSpy = spyOn(client, "invalidateQueries");
    let closed = false;
    const form = renderHook(
      () => useModalSucursalForm({ onClose: () => { closed = true; }, sucursalToEdit: mockSucursales[0] }),
      client,
    );
    await form.handleSubmit({ preventDefault() {} } as React.FormEvent);

    expect(closed).toBe(true);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "PATCH /api/negocio/sucursales",
      "PUT /api/negocio/sucursales/horarios",
    ]);
    expect(calls[0]?.body?.id).toBe("suc-1");
    expect(calls[1]?.body).toEqual({
      sucursalId: "suc-1",
      horarios: [{ dia_semana: 1, hora_apertura: "08:30", hora_cierre: "17:00" }],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "sucursales"] });
    client.clear();
  });

  it("useModalServicioForm y useSucursalesMutations envían PATCH para editar servicio y pausar/activar sucursal", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const calls: { url: string; method: string; body: Record<string, unknown> | null }[] = [];
    globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url: String(url), method: init?.method ?? "GET", body });
      return Promise.resolve(
        new Response(JSON.stringify({ servicio: mockServicios[0], sucursal: mockSucursales[1] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as unknown as typeof fetch;

    let refetchedBranches = 0;
    const serviceForm = renderHook(
      () => useModalServicioForm({ onClose: () => {}, servicioToEdit: mockServicios[0] }),
      client,
    );
    await serviceForm.handleSubmit({ preventDefault() {} } as React.FormEvent);

    const muts = renderHook(
      () => useSucursalesMutations({ refetchSucursales: () => { refetchedBranches++; }, refetchServicios: () => {} }),
      client,
    );
    await muts.handleToggleSucursalActiva(mockSucursales[1]);

    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "PATCH /api/negocio/servicios",
      "PATCH /api/negocio/sucursales",
    ]);
    expect(calls[0]?.body).toEqual({
      id: "serv-1",
      nombre: "Corte de Cabello Clásico",
      duracion_minutos: 45,
      buffer_minutos: 0,
      precio: 350,
      descripcion: "Corte tradicional con lavado y peinado",
    });
    expect(calls[1]?.body).toEqual({ id: "suc-2", activa: true });
    expect(refetchedBranches).toBe(1);
    client.clear();
  });
});

describe("PATCH /api/negocio/sucursales (INC-15)", () => {
  let accessSpy: ReturnType<typeof spyOn>;
  let adminSpy: ReturnType<typeof spyOn>;
  let queries: number;
  let limiteSucursales: number;
  let branches: Array<Record<string, unknown>>;

  beforeEach(() => {
    queries = 0;
    limiteSucursales = 3;
    branches = [
      { id: "branch-1", negocio_id: "business-1", es_matriz: true, activa: true, nombre: "Matriz", direccion: "Av. 1", ciudad: "CDMX", telefono: "+525500000001" },
      { id: "branch-2", negocio_id: "business-1", es_matriz: false, activa: false, nombre: "Roma", direccion: "Av. 2", ciudad: "CDMX", telefono: "+525500000002" },
      { id: "foreign", negocio_id: "business-2", es_matriz: false, activa: true, nombre: "Ajena", direccion: "Av. 3", ciudad: "GDL", telefono: "+523300000003" },
    ];
    accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockResolvedValue({
      user: { id: "owner-1" }, negocioId: "business-1", role: "owner", sucursalId: null, profesionalId: null,
    } as never);
    adminSpy = spyOn(supabaseAdmin, "getAdminClient").mockImplementation(() => ({
      from(table: string) {
        queries++;
        const filters: Array<[string, unknown]> = [];
        let headCount = false;
        let updatePayload: Record<string, unknown> | null = null;
        const tables: Record<string, Array<Record<string, unknown>>> = {
          sucursales: branches,
          profesionales: [],
          suscripciones: [{
            id: "sub-1",
            negocio_id: "business-1",
            estado: "active",
            plan_nombre: "pro",
            limite_sucursales: limiteSucursales,
            limite_profesionales: 10,
            current_period_end: new Date(Date.now() + 86400000).toISOString(),
          }],
        };
        const filtered = () => (tables[table] ?? []).filter((row) => filters.every(([k, v]) => row[k] === v));
        const query = {
          select: (_cols?: string, opts?: { head?: boolean }) => { headCount = Boolean(opts?.head); return query; },
          eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
          in: (key: string, values: unknown[]) => {
            if (values.length === 0) filters.push([key, "__none__"]);
            return query;
          },
          update: (payload: Record<string, unknown>) => { updatePayload = payload; return query; },
          maybeSingle: async () => ({ data: filtered()[0] ?? null, error: null }),
          single: async () => {
            const target = filtered()[0];
            if (!target) return { data: null, error: { message: "Not found" } };
            if (updatePayload) Object.assign(target, updatePayload);
            return { data: target, error: null };
          },
          then(resolve: (value: unknown) => unknown) {
            if (headCount) return Promise.resolve({ count: filtered().length, data: null, error: null }).then(resolve);
            return Promise.resolve({ data: filtered(), error: null }).then(resolve);
          },
        };
        return query;
      },
    }) as never);
  });

  afterEach(() => {
    accessSpy.mockRestore();
    adminSpy.mockRestore();
  });

  it("exige branches:write y rechaza sucursal ajena o fuera de alcance con 404", async () => {
    accessSpy.mockRejectedValueOnce(new negocioAccess.NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "Sin permiso."));
    const denied = await patchBranch(new NextRequest("http://localhost/api/negocio/sucursales", {
      method: "PATCH",
      body: JSON.stringify({ id: "branch-2", nombre: "Nueva" }),
    }));
    expect(denied.status).toBe(403);
    expect((await denied.json()).code).toBe("BUSINESS_ACCESS_DENIED");
    expect(accessSpy.mock.calls[0]).toEqual(["branches:write"]);
    expect(queries).toBe(0);

    const foreignRes = await patchBranch(new NextRequest("http://localhost/api/negocio/sucursales", {
      method: "PATCH",
      body: JSON.stringify({ id: "foreign", nombre: "Hack" }),
    }));
    expect(foreignRes.status).toBe(404);

    accessSpy.mockResolvedValueOnce({
      user: { id: "mgr-1" }, negocioId: "business-1", role: "manager",
      sucursalId: "branch-1", sucursalIds: ["branch-1"], profesionalId: null,
    } as never);
    const outOfScope = await patchBranch(new NextRequest("http://localhost/api/negocio/sucursales", {
      method: "PATCH",
      body: JSON.stringify({ id: "branch-2", nombre: "Sin acceso" }),
    }));
    expect(outOfScope.status).toBe(404);
  });

  it("impide desactivar la sucursal matriz (409 CANNOT_DEACTIVATE_MAIN_BRANCH) y valida cuota al reactivar (409 LIMIT_EXCEEDED)", async () => {
    const mainRes = await patchBranch(new NextRequest("http://localhost/api/negocio/sucursales", {
      method: "PATCH",
      body: JSON.stringify({ id: "branch-1", activa: false }),
    }));
    expect(mainRes.status).toBe(409);
    const mainJson = await mainRes.json();
    expect(mainJson.success).toBe(false);
    expect(mainJson.code).toBe("CANNOT_DEACTIVATE_MAIN_BRANCH");

    limiteSucursales = 1;
    const limitRes = await patchBranch(new NextRequest("http://localhost/api/negocio/sucursales", {
      method: "PATCH",
      body: JSON.stringify({ id: "branch-2", activa: true }),
    }));
    expect(limitRes.status).toBe(409);
    const limitJson = await limitRes.json();
    expect(limitJson.success).toBe(false);
    expect(limitJson.code).toBe("LIMIT_EXCEEDED");
  });

  it("actualiza datos y reactiva una sucursal válida con 200 y rechaza entradas inválidas con 400", async () => {
    const invalidRes = await patchBranch(new NextRequest("http://localhost/api/negocio/sucursales", {
      method: "PATCH",
      body: JSON.stringify({ id: "branch-2", zona_horaria: "Zona/Invalida" }),
    }));
    expect(invalidRes.status).toBe(400);

    const okRes = await patchBranch(new NextRequest("http://localhost/api/negocio/sucursales", {
      method: "PATCH",
      body: JSON.stringify({ id: "branch-2", nombre: "Roma Renovada", telefono: "+525511112222", activa: true }),
    }));
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.success).toBe(true);
    expect(okJson.sucursal.nombre).toBe("Roma Renovada");
    expect(okJson.sucursal.telefono).toBe("+525511112222");
    expect(okJson.sucursal.activa).toBe(true);
  });
});

