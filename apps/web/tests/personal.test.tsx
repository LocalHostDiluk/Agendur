import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PersonalPage from "@/app/(negocio)/personal/PersonalView";
import ConfiguracionView from "@/app/(negocio)/configuracion/ConfiguracionView";
import { ModalEditarColaborador } from "@/components/negocio/modales/ModalEditarColaborador";
import { PersonalColaboradorActions } from "@/components/negocio/personal/PersonalColaboradorActions";
import { PersonalHorarioRow } from "@/components/negocio/personal/PersonalHorarioRow";
import { PersonalHorarios } from "@/components/negocio/personal/PersonalHorarios";
import { PersonalRolesModal } from "@/components/negocio/personal/PersonalRolesModal";
import { SidebarNav } from "@/components/negocio/shell/SidebarNav";
import { useModalColaboradorCreate } from "@/lib/hooks/use-modal-colaborador-create";
import { useModalColaboradorEdit } from "@/lib/hooks/use-modal-colaborador-edit";
import { usePersonalActions } from "@/lib/hooks/use-personal-actions";
import {
  useBranchWeeklySchedule,
  useProfessionalWeeklySchedule,
  useSaveBranchWeeklySchedule,
  useSaveProfessionalWeeklySchedule,
} from "@/lib/hooks/use-negocio-horarios";
import { filterNavModules, navModules } from "@/lib/utils/shell-navigation";
import { ROLE_CAPABILITIES, type NegocioRole } from "@/lib/auth/negocio-access";
import type { UnifiedColaborador } from "@/lib/types";

const mockSucursales = [
  {
    id: "suc-1",
    nombre: "Sucursal Central Polanco",
    es_matriz: true,
    direccion: "Av. Horacio 450",
    ciudad: "CDMX",
    telefono: "+52 55 4160 0001",
    activa: true,
    personalCount: 2,
  },
  {
    id: "suc-2",
    nombre: "Sucursal Roma Norte",
    es_matriz: false,
    direccion: "Colima 180",
    ciudad: "CDMX",
    telefono: "+52 55 4160 0002",
    activa: true,
    personalCount: 1,
  },
];

const mockServicios = [
  {
    id: "serv-1",
    nombre: "Corte Clásico",
    duracion_minutos: 45,
    precio: 350,
    activo: true,
  },
  {
    id: "serv-2",
    nombre: "Afeitado Tradicional",
    duracion_minutos: 30,
    precio: 280,
    activo: true,
  },
];

const mockProfesionales: UnifiedColaborador[] = [
  {
    id: "prof-1",
    nombre: "Alejandro",
    apellido: "Vargas",
    sucursal_id: "suc-1",
    avatar_url: null,
    activo: true,
    serviciosIds: ["serv-1", "serv-2"],
    kind: "professional",
  },
  {
    id: "prof-2",
    nombre: "Beatriz",
    apellido: "Luna",
    sucursal_id: "suc-1",
    avatar_url: null,
    activo: true,
    serviciosIds: ["serv-1"],
    kind: "professional",
  },
];

function renderWithClient(
  element: React.ReactElement,
  options?: {
    profesionales?: Array<(typeof mockProfesionales)[number] & { cargo?: string; telefono?: string }>;
    isLoading?: boolean;
  },
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  client.setQueryData(["auth", "me"], {
    access: { role: "owner", capabilities: ROLE_CAPABILITIES.owner },
    negocio: {
      id: "neg-1",
      nombre_comercial: "Barbería Elite",
      slug: "barberia-elite",
    },
  });

  client.setQueryData(["negocio", "sucursales"], {
    sucursales: mockSucursales,
  });

  client.setQueryData(["negocio", "servicios"], {
    servicios: mockServicios,
  });

  client.setQueryData(["negocio", "citas"], {
    citas: [],
  });

  if (options?.isLoading) {
    // Leave queries uninitialized to test loading
  } else {
    const profs =
      options?.profesionales !== undefined
        ? options.profesionales
        : mockProfesionales;

    client.setQueryData(["negocio", "profesionales", undefined], {
      profesionales: profs,
    });

    client.setQueryData(["cliente", "catalogo", "barberia-elite"], {
      data: {
        negocio: { id: "neg-1", slug: "barberia-elite" },
        sucursales: mockSucursales,
        servicios: mockServicios,
        profesionales: profs,
      },
    });
  }

  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      {element}
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

function render(role: NegocioRole, tab: "directorio" | "horarios" = "directorio", empty = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["auth", "me"], {
    negocio: { id: "business", slug: "business" },
    access: { role, capabilities: ROLE_CAPABILITIES[role] },
  });
  client.setQueryData(["negocio", "sucursales"], { sucursales: [{ id: "branch", nombre: "Central" }] });
  client.setQueryData(["negocio", "servicios"], { servicios: [{ id: "service", nombre: "Corte" }] });
  client.setQueryData(["negocio", "profesionales", undefined], {
    profesionales: empty ? [] : [{
      id: "professional", nombre: "Ana", apellido: "López",
      email: "ana@example.com", cargo: "professional", sucursal_id: "branch",
      activo: true, serviciosIds: ["service"],
      horarios: [{ dia_semana: 1, hora_inicio: "08:30:00", hora_fin: "12:00:00" }],
    }],
  });
  const html = renderToStaticMarkup(<QueryClientProvider client={client}><PersonalPage initialTab={tab} /></QueryClientProvider>);
  client.clear();
  return html;
}

describe("Directorio real de personal", () => {
  it("muestra datos del backend y controles sólo al dueño", () => {
    const html = render("owner");
    for (const value of ["Ana", "López", "Central", "Corte", "Registrar Colaborador", "Desactivar"]) expect(html).toContain(value);
  });
  it("mantiene el directorio de recepción sin botón de registrar colaborador", () => {
    const html = render("receptionist");
    expect(html).toContain("Ana");
    expect(html).not.toContain("Registrar Colaborador");
    expect(html).toContain("Desactivar");
  });
  it("no expone el directorio al profesional", () => {
    const html = render("professional");
    expect(html).toContain("No tienes permiso");
    expect(html).not.toContain("ana@example.com");
  });
  it("muestra únicamente horarios almacenados, no turnos inventados", () => {
    const html = render("owner", "horarios");
    expect(html).toContain("08:30");
    expect(html).toContain("12:00");
    expect(html).not.toContain("09:00–18:00");
  });
  it("ofrece un estado vacío real", () => {
    expect(render("owner", "directorio", true)).toContain("Aún no tienes personal registrado");
  });

  it("debe renderizar roles con Badge de diseño (Administrador, Especialista, Recepcionista)", () => {
    const html = renderWithClient(<PersonalPage initialTab="directorio" />, {
      profesionales: [
        {
          id: "prof-admin",
          nombre: "Laura",
          apellido: "Gerente",
          sucursal_id: "suc-1",
          avatar_url: null,
          activo: true,
          cargo: "Administrador",
          serviciosIds: [],
          kind: "professional",
        },
        {
          id: "prof-recep",
          nombre: "Diana",
          apellido: "Recepción",
          sucursal_id: "suc-1",
          avatar_url: null,
          activo: true,
          cargo: "Recepcionista",
          serviciosIds: [],
          kind: "professional",
        },
      ],
    });

    expect(html).toContain("Administrador");
    expect(html).toContain("Recepcionista");
    // Badge variant class checks
    expect(html).toContain("text-grape bg-grape-soft"); // Administrador / grape
  });

  it("debe renderizar el modal de Roles y Permisos con PendingBadge para permisos en desarrollo (§10)", () => {
    const html = renderWithClient(
      <PersonalPage initialPermisosOpen={true} />
    );

    expect(html).toContain("Roles y Permisos del Personal");
    expect(html).toContain("Gestión de Permisos Granulares");
    expect(html).toContain("Pendiente");
    expect(html).toContain("Gestión avanzada de permisos en desarrollo");
  });

  it("debe transformar la vista en mobile (<640px) como tarjetas limpias apiladas (§8)", () => {
    const html = renderWithClient(<PersonalPage initialTab="directorio" />);

    // Contenedor mobile específico
    expect(html).toContain('data-testid="colaboradores-mobile-list"');
    expect(html).toContain("sm:hidden");
    // Tabla para desktop
    expect(html).toContain("hidden sm:block");
  });

  it("debe formatear teléfonos en Space Mono (font-mono tabular-nums)", () => {
    const html = renderWithClient(<PersonalPage initialTab="directorio" />, {
      profesionales: [
        {
          id: "prof-tel",
          nombre: "Carlos",
          apellido: "Teléfono",
          sucursal_id: "suc-1",
          avatar_url: null,
          activo: true,
          telefono: "+52 55 1234 5678",
          serviciosIds: [],
          kind: "professional",
        },
      ],
    });

    expect(html).toContain("+52 55 1234 5678");
    expect(html).toContain("font-mono tabular-nums");
  });

  it("debe renderizar el botón para eliminar colaborador con aria-label para Confirmación Nivel 2 (§5.11)", () => {
    const html = renderWithClient(<PersonalPage initialTab="directorio" />);

    expect(html).toContain('aria-label="Eliminar a Alejandro"');
    expect(html).toContain('aria-label="Eliminar a Beatriz"');
  });

  it("muestra tarjeta de acceso denegado estructurada con enlace al dashboard en PersonalView y ConfiguracionView (URG-30.1, URG-30.5)", () => {
    const personalHtml = render("professional");
    expect(personalHtml).toContain('role="alert"');
    expect(personalHtml).toContain("No tienes permiso para consultar el directorio del personal.");
    expect(personalHtml).toContain('href="/dashboard"');
    expect(personalHtml).toContain("Volver al dashboard");

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["auth", "me"], {
      negocio: { id: "business", slug: "business" },
      access: { role: "manager", capabilities: ROLE_CAPABILITIES.manager },
    });
    const configHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <ConfiguracionView />
      </QueryClientProvider>,
    );
    client.clear();

    expect(configHtml).toContain('role="alert"');
    expect(configHtml).toContain("No tienes permiso para administrar la configuración.");
    expect(configHtml).toContain('href="/dashboard"');
    expect(configHtml).toContain("Volver al dashboard");
  });

  it("pasa canWriteStaff a PersonalHorarios para permitir edición de horarios especiales a roles con staff:write", () => {
    const ownerHtml = render("owner", "horarios");
    expect(ownerHtml).toContain("Guardar horario");

    const managerHtml = render("manager", "horarios");
    expect(managerHtml).toContain("Guardar horario");

    const receptionistHtml = render("receptionist", "horarios");
    expect(receptionistHtml).toContain("Guardar horario");
  });
});

describe("RBAC en SidebarNav y shell-navigation (URG-30.3)", () => {
  it("mantiene visibles los 7 módulos cuando capabilities no está definido", () => {
    expect(filterNavModules(navModules)).toHaveLength(7);
    const html = renderToStaticMarkup(<SidebarNav pathname="/dashboard" isCollapsed={false} />);
    expect(html).toContain('href="/personal"');
    expect(html).toContain('href="/pagos"');
    expect(html).toContain('href="/configuracion"');
  });

  it("filtra módulos según capabilities por prop y vía useAuthMe", () => {
    const profHtml = renderToStaticMarkup(
      <SidebarNav
        pathname="/dashboard"
        isCollapsed={false}
        capabilities={[...ROLE_CAPABILITIES.professional]}
      />,
    );
    expect(profHtml).toContain('href="/dashboard"');
    expect(profHtml).toContain('href="/agendas"');
    expect(profHtml).toContain('href="/sucursales"');
    expect(profHtml).toContain('href="/reportes"');
    expect(profHtml).not.toContain('href="/personal"');
    expect(profHtml).not.toContain('href="/pagos"');
    expect(profHtml).not.toContain('href="/configuracion"');

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["auth", "me"], {
      access: { role: "manager", capabilities: ROLE_CAPABILITIES.manager },
    });
    const managerHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <SidebarNav pathname="/personal" isCollapsed={false} />
      </QueryClientProvider>,
    );
    client.clear();

    expect(managerHtml).toContain('href="/personal"');
    expect(managerHtml).not.toContain('href="/pagos"');
    expect(managerHtml).not.toContain('href="/configuracion"');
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

describe("Horarios semanales en PersonalHorarios, ModalEditarColaborador y hooks (INC-03)", () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("PersonalHorarios muestra el control de horario semanal de sucursal solo cuando canWrite es true", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["negocio", "horarios-sucursal", "suc-1"], {
      horarios: [{ dia_semana: 1, hora_apertura: "08:00:00", hora_cierre: "16:00:00" }],
    });

    const writableHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PersonalHorarios
          colaboradoresFiltrados={[]}
          todosLosColaboradores={[]}
          sucursales={mockSucursales}
          canWrite={true}
        />
      </QueryClientProvider>,
    );
    expect(writableHtml).toContain("Horario Semanal de Sucursal");
    expect(writableHtml).toContain("Guardar horario de sede");
    expect(writableHtml).toContain('aria-pressed="true" aria-label="Lun: abierto"');
    expect(writableHtml).toContain('aria-pressed="false" aria-label="Mar: cerrado"');
    expect(writableHtml).toContain('<option value="08:00" selected="">08:00</option>');
    expect(writableHtml).toContain('<option value="16:00" selected="">16:00</option>');

    const readonlyHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PersonalHorarios
          colaboradoresFiltrados={[]}
          todosLosColaboradores={[]}
          sucursales={mockSucursales}
          canWrite={false}
        />
      </QueryClientProvider>,
    );
    expect(readonlyHtml).not.toContain("Horario Semanal de Sucursal");
    expect(readonlyHtml).not.toContain("Guardar horario de sede");
    client.clear();
  });

  it("PersonalHorarioRow usa horario consultado cuando existe en caché y respeta RBAC en Editar horario", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["negocio", "horarios-profesional", "prof-1"], {
      horarios: [{ dia_semana: 2, hora_inicio: "10:30:00", hora_fin: "19:00:00" }],
    });

    const rowEditable = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <table>
          <tbody>
            <PersonalHorarioRow
              colab={mockProfesionales[0]}
              sucursal={mockSucursales[0]}
              dias={[{ dia: 1 }, { dia: 2 }]}
              canWrite={true}
              onEditHorario={() => {}}
            />
          </tbody>
        </table>
      </QueryClientProvider>,
    );
    expect(rowEditable).toContain("10:30");
    expect(rowEditable).toContain("19:00");
    expect(rowEditable).toContain("Editar horario");

    const rowReadonly = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <table>
          <tbody>
            <PersonalHorarioRow
              colab={mockProfesionales[0]}
              sucursal={mockSucursales[0]}
              dias={[{ dia: 1 }, { dia: 2 }]}
              canWrite={false}
              onEditHorario={() => {}}
            />
          </tbody>
        </table>
      </QueryClientProvider>,
    );
    expect(rowReadonly).not.toContain("Editar horario");
    client.clear();
  });

  it("ModalEditarColaborador incluye Horario Laboral Semanal inicializado desde colaborador.horarios o defaults", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const withScheduleHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <ModalEditarColaborador
          isOpen={true}
          onClose={() => {}}
          colaborador={{
            ...mockProfesionales[0],
            horarios: [{ dia_semana: 1, hora_inicio: "08:30:00", hora_fin: "12:00:00" }],
          }}
          sucursales={mockSucursales}
          servicios={mockServicios}
        />
      </QueryClientProvider>,
    );
    expect(withScheduleHtml).toContain("Horario Laboral Semanal");
    expect(withScheduleHtml).toContain('aria-pressed="true" aria-label="Lun: laborable"');
    expect(withScheduleHtml).toContain('aria-pressed="false" aria-label="Mar: no laborable"');
    expect(withScheduleHtml).toContain('value="08:30" selected=""');
    expect(withScheduleHtml).toContain('value="12:00" selected=""');

    const defaultHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <ModalEditarColaborador
          isOpen={true}
          onClose={() => {}}
          colaborador={{ ...mockProfesionales[1], horarios: [] }}
          sucursales={mockSucursales}
          servicios={mockServicios}
        />
      </QueryClientProvider>,
    );
    expect(defaultHtml).toContain("Horario Laboral Semanal");
    expect(defaultHtml).toContain('value="09:00" selected=""');
    expect(defaultHtml).toContain('value="18:00" selected=""');
    client.clear();
  });

  it("hooks de horarios semanales consultan, guardan e invalidan las query keys esperadas", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const calls: { url: string; method: string }[] = [];
    globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), method: init?.method ?? "GET" });
      return Promise.resolve(
        new Response(JSON.stringify({ horarios: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as unknown as typeof fetch;

    const invalidateSpy = spyOn(client, "invalidateQueries");
    expect(renderHook(() => useBranchWeeklySchedule(undefined), client).fetchStatus).toBe("idle");
    expect(renderHook(() => useProfessionalWeeklySchedule(undefined), client).fetchStatus).toBe("idle");

    renderHook(() => useBranchWeeklySchedule("suc-1"), client);
    renderHook(() => useProfessionalWeeklySchedule("prof-1"), client);
    const branchQuery = client.getQueryCache().find({ queryKey: ["negocio", "horarios-sucursal", "suc-1"] });
    const profQuery = client.getQueryCache().find({ queryKey: ["negocio", "horarios-profesional", "prof-1"] });
    await (branchQuery?.options.queryFn as () => Promise<unknown>)();
    await (profQuery?.options.queryFn as () => Promise<unknown>)();

    const saveBranch = renderHook(() => useSaveBranchWeeklySchedule(), client);
    await saveBranch.mutateAsync({
      sucursalId: "suc-1",
      horarios: [{ dia_semana: 1, hora_apertura: "09:00", hora_cierre: "18:00" }],
    });

    const saveProf = renderHook(() => useSaveProfessionalWeeklySchedule(), client);
    await saveProf.mutateAsync({
      profesionalId: "prof-1",
      horarios: [{ dia_semana: 1, hora_inicio: "09:00", hora_fin: "18:00" }],
    });

    expect(calls).toEqual([
      { url: "/api/negocio/sucursales/horarios?sucursalId=suc-1", method: "GET" },
      { url: "/api/negocio/profesionales/horarios?profesionalId=prof-1", method: "GET" },
      { url: "/api/negocio/sucursales/horarios", method: "PUT" },
      { url: "/api/negocio/profesionales/horarios", method: "PUT" },
    ]);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "horarios-sucursal", "suc-1"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "horarios-profesional", "prof-1"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "profesionales"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["cliente", "catalogo"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["cliente", "disponibilidad"] });
    client.clear();
  });

  it("useModalColaboradorEdit guarda el perfil y el horario semanal y propaga horarios actualizados", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const calls: { url: string; method: string; body: unknown }[] = [];
    const expectedHorarios = [{ dia_semana: 1, hora_inicio: "08:30", hora_fin: "12:00" }];
    globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url: String(url), method: init?.method ?? "GET", body });
      if (String(url) === "/api/negocio/profesionales") {
        return Promise.resolve(
          new Response(JSON.stringify({
            profesional: {
              id: "prof-1", nombre: "Alejandro", apellido: "Vargas",
              sucursal_id: "suc-1", cargo: "Especialista", serviciosIds: ["serv-1", "serv-2"], activo: true,
            },
          }), { status: 200, headers: { "Content-Type": "application/json" } }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ horarios: expectedHorarios }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as unknown as typeof fetch;

    let updatedColab: Record<string, unknown> | undefined;
    let closed = false;
    const form = renderHook(
      () =>
        useModalColaboradorEdit({
          colaborador: {
            ...mockProfesionales[0],
            horarios: [{ dia_semana: 1, hora_inicio: "08:30:00", hora_fin: "12:00:00" }],
          },
          sucursales: mockSucursales,
          servicios: mockServicios,
          onClose: () => { closed = true; },
          onColaboradorActualizado: (colab) => { updatedColab = colab as unknown as Record<string, unknown>; },
        }),
      client,
    );

    expect(form.diasLaborables).toEqual([1]);
    expect(form.horaInicio).toBe("08:30");
    expect(form.horaFin).toBe("12:00");

    await form.handleSubmit({ preventDefault() {} } as React.FormEvent);

    expect(closed).toBe(true);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "PATCH /api/negocio/profesionales",
      "PUT /api/negocio/profesionales/horarios",
    ]);
    expect(calls[1]?.body).toEqual({ profesionalId: "prof-1", horarios: expectedHorarios });
    expect(updatedColab?.horarios).toEqual(expectedHorarios);
    client.clear();
  });
});

describe("Edición rápida de horarios, backdrop de roles y sincronización de sucursal en Personal (T5)", () => {
  it("render('owner', 'horarios') muestra 'Editar horario' y lo muestra también para receptionist", () => {
    const ownerHtml = render("owner", "horarios");
    expect(ownerHtml).toContain("Editar horario");

    const recepHtml = render("receptionist", "horarios");
    expect(recepHtml).toContain("Editar horario");
  });

  it("usePersonalActions expone openEditarModal y PersonalColaboradorActions abre edición al pulsar 'Ver horarios'", () => {
    let edited: unknown = null;
    let isOpen = false;
    let tab = "directorio";
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const actions = renderHook(
      () =>
        usePersonalActions({
          setColaboradoresLocales: () => {},
          refetchProfesionales: () => {},
          refetchCatalogo: () => {},
          refetchSucursales: () => {},
          setColaboradorAEditar: (c) => { edited = c; },
          setIsEditModalOpen: (open) => { isOpen = open; },
        }),
      client,
    );
    actions.openEditarModal(mockProfesionales[0]);
    expect((edited as { id: string } | null)?.id).toBe("prof-1");
    expect(isOpen).toBe(true);

    edited = null;
    isOpen = false;
    const actionsEl = PersonalColaboradorActions({
      colab: mockProfesionales[1],
      esActivo: true,
      setActiveTab: (nextTab) => { tab = nextTab; },
      setColaboradorAEditar: (c) => { edited = c; },
      setIsEditModalOpen: (open) => { isOpen = open; },
      handleToggleActivo: async () => {},
      handleEliminarColaborador: async () => {},
    });
    const firstBtn = (actionsEl.props as { children: React.ReactElement[] }).children[0];
    (firstBtn.props as { onClick: () => void }).onClick();
    expect(tab).toBe("horarios");
    expect((edited as { id: string } | null)?.id).toBe("prof-2");
    expect(isOpen).toBe(true);
    client.clear();
  });

  it("PersonalRolesModal cierra al hacer clic en el backdrop exterior pero no en el contenido interno", async () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const makeNode = (nodeType: number, name: string) => {
      const n = {
        nodeType, nodeName: name, tagName: nodeType === 1 ? name : undefined,
        childNodes: [] as unknown[], parentNode: null as unknown, ownerDocument: null as unknown,
        style: {}, nodeValue: "", textContent: "", data: "",
        appendChild(c: unknown) { n.childNodes.push(c); return c; },
        insertBefore(c: unknown) { n.childNodes.push(c); return c; },
        removeChild(c: unknown) { n.childNodes = n.childNodes.filter((x) => x !== c); return c; },
        addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {},
      };
      return n;
    };
    const fakeDoc = {
      nodeType: 9, defaultView: globalThis, activeElement: null, body: makeNode(1, "BODY"),
      createElement: (t: string) => Object.assign(makeNode(1, t.toUpperCase()), { ownerDocument: fakeDoc }),
      createElementNS: (_ns: string, t: string) => Object.assign(makeNode(1, t.toUpperCase()), { ownerDocument: fakeDoc }),
      createTextNode: (t: string) => Object.assign(makeNode(3, "#text"), { nodeValue: t, textContent: t, data: t, ownerDocument: fakeDoc }),
      createComment: (t: string) => Object.assign(makeNode(8, "#comment"), { nodeValue: t, data: t, ownerDocument: fakeDoc }),
      addEventListener() {}, removeEventListener() {},
    };
    const prev = {
      document: g.document, window: g.window, HTMLIFrameElement: g.HTMLIFrameElement,
      HTMLElement: g.HTMLElement, IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    };
    g.document = fakeDoc;
    g.window = { addEventListener() {}, removeEventListener() {} };
    g.HTMLIFrameElement = function FakeHTMLIFrameElement() {};
    g.HTMLElement = class {};
    g.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      let closedCount = 0;
      const container = fakeDoc.createElement("DIV");
      const root = createRoot(container as unknown as Element);
      await act(async () => {
        root.render(React.createElement(PersonalRolesModal, { isOpen: true, onClose: () => { closedCount += 1; } }));
      });
      const dialogNode = container.childNodes[0] as Record<string, unknown>;
      const innerCard = (dialogNode.childNodes as unknown[])[0];
      const propsKey = Object.keys(dialogNode).find((k) => k.startsWith("__reactProps$"));
      expect(propsKey).toBeDefined();
      const reactProps = dialogNode[propsKey!] as { onClick: (e: { target: unknown; currentTarget: unknown }) => void };

      reactProps.onClick({ target: innerCard, currentTarget: dialogNode });
      expect(closedCount).toBe(0);

      reactProps.onClick({ target: dialogNode, currentTarget: dialogNode });
      expect(closedCount).toBe(1);

      await act(async () => { root.unmount(); });
    } finally {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete g[k];
        else g[k] = v;
      }
    }
  });

  it("useModalColaboradorCreate sincroniza sucursalId con defaultSucursalId cuando sucursales cargan después del montaje", async () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const makeNode = (nodeType: number, name: string) => {
      const n = {
        nodeType, nodeName: name, tagName: nodeType === 1 ? name : undefined,
        childNodes: [] as unknown[], parentNode: null as unknown, ownerDocument: null as unknown,
        style: {}, nodeValue: "", textContent: "", data: "",
        appendChild(c: unknown) { n.childNodes.push(c); return c; },
        insertBefore(c: unknown) { n.childNodes.push(c); return c; },
        removeChild(c: unknown) { n.childNodes = n.childNodes.filter((x) => x !== c); return c; },
        addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {},
      };
      return n;
    };
    const fakeDoc = {
      nodeType: 9, defaultView: globalThis, activeElement: null, body: makeNode(1, "BODY"),
      createElement: (t: string) => Object.assign(makeNode(1, t.toUpperCase()), { ownerDocument: fakeDoc }),
      createElementNS: (_ns: string, t: string) => Object.assign(makeNode(1, t.toUpperCase()), { ownerDocument: fakeDoc }),
      createTextNode: (t: string) => Object.assign(makeNode(3, "#text"), { nodeValue: t, textContent: t, data: t, ownerDocument: fakeDoc }),
      createComment: (t: string) => Object.assign(makeNode(8, "#comment"), { nodeValue: t, data: t, ownerDocument: fakeDoc }),
      addEventListener() {}, removeEventListener() {},
    };
    const prev = {
      document: g.document, window: g.window, HTMLIFrameElement: g.HTMLIFrameElement,
      HTMLElement: g.HTMLElement, IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    };
    g.document = fakeDoc;
    g.window = { addEventListener() {}, removeEventListener() {} };
    g.HTMLIFrameElement = function FakeHTMLIFrameElement() {};
    g.HTMLElement = class {};
    g.IS_REACT_ACT_ENVIRONMENT = true;

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    try {
      let form!: ReturnType<typeof useModalColaboradorCreate>;
      function Harness({ sucursales }: { sucursales: typeof mockSucursales }) {
        form = useModalColaboradorCreate({ sucursales, servicios: mockServicios, onClose: () => {} });
        return null;
      }
      const root = createRoot(fakeDoc.createElement("DIV") as unknown as Element);
      const wrap = (sucursales: typeof mockSucursales) =>
        React.createElement(QueryClientProvider, { client }, React.createElement(Harness, { sucursales }));

      await act(async () => { root.render(wrap([])); });
      expect(form.sucursalId).toBe("");

      await act(async () => {
        root.render(wrap([
          { ...mockSucursales[1], es_matriz: false },
          { ...mockSucursales[0], es_matriz: true },
        ]));
      });
      expect(form.sucursalId).toBe("suc-1");

      await act(async () => { form.setSucursalId("suc-2"); });
      expect(form.sucursalId).toBe("suc-2");

      await act(async () => { root.unmount(); });
    } finally {
      client.clear();
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete g[k];
        else g[k] = v;
      }
    }
  });
});
