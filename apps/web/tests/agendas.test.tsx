import { describe, expect, it, mock } from "bun:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AgendasPage from "@/app/(negocio)/agendas/page";
import AgendasView from "@/app/(negocio)/agendas/AgendasView";
import { CitaDetailDrawer } from "@/components/negocio";
import { ColaboradorModalAvatarField } from "@/components/negocio/modales/ColaboradorModalEditExtras";
import { optimizeImageFile } from "@/components/negocio/ImageUploadButton";
import { AgendaCronogramaRow } from "@/components/negocio/agendas/AgendaCronogramaRow";
import { AgendaMonth } from "@/components/negocio/agendas/AgendaMonth";
import { AgendaMonthCell } from "@/components/negocio/agendas/AgendaMonthCell";
import { AgendaWeekCita } from "@/components/negocio/agendas/AgendaWeekCita";
import { useAgendaDerived } from "@/lib/hooks/use-agenda-derived";
import { useAgendaUi } from "@/lib/hooks/use-agenda-ui";
import { useCitaManualForm } from "@/lib/hooks/use-cita-manual-form";
import type { Cita, Servicio, Sucursal, Profesional } from "@/lib/types";
import { getBusinessToday } from "@/lib/utils/business-date";

const today =
  getBusinessToday("America/Mexico_City") ??
  new Date().toISOString().slice(0, 10);

const mockCitas: Cita[] = [
  {
    id: "cita-123456",
    negocio_id: "neg-1",
    sucursal_id: "suc-1",
    servicio_id: "serv-1",
    profesional_id: "prof-1",
    cliente_nombre: "Juan",
    cliente_apellido: "Pérez",
    cliente_telefono: "+525512345678",
    cliente_email: "juan@example.com",
    fecha: today,
    hora_inicio: "10:00",
    hora_fin: "10:45",
    estado: "confirmada",
    precio_total: 350,
    notas_cliente: "Primera vez en el local",
  },
  {
    id: "cita-789012",
    negocio_id: "neg-1",
    sucursal_id: "suc-1",
    servicio_id: "serv-2",
    profesional_id: "prof-1",
    cliente_nombre: "María",
    cliente_apellido: "González",
    cliente_telefono: "+525598765432",
    cliente_email: "maria@example.com",
    fecha: today,
    hora_inicio: "12:30",
    hora_fin: "13:00",
    estado: "pendiente_pago",
    precio_total: 280,
    notas_cliente: null,
  },
];

const mockSucursales: Sucursal[] = [
  {
    id: "suc-1",
    nombre: "Sucursal Central",
    es_matriz: true,
    direccion: "Av. Principal 100",
    ciudad: "CDMX",
    telefono: "+525511112222",
    activa: true,
  },
];

const mockServicios: Servicio[] = [
  {
    id: "serv-1",
    nombre: "Corte de Cabello",
    duracion_minutos: 45,
    precio: 350,
    activo: true,
  },
  {
    id: "serv-2",
    nombre: "Barba & Toalla",
    duracion_minutos: 30,
    precio: 280,
    activo: true,
  },
];

const mockProfesionales: Profesional[] = [
  {
    id: "prof-1",
    nombre: "Carlos",
    apellido: "Méndez",
    sucursal_id: "suc-1",
  },
];

function renderComponent(
  element: React.ReactElement,
  options?: {
    citas?: Cita[];
    sucursales?: typeof mockSucursales;
    servicios?: typeof mockServicios;
    isLoading?: boolean;
  },
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  });

  client.setQueryData(["auth", "me"], {
    negocio: {
      id: "neg-1",
      nombre_comercial: "Barbería Agendur",
      slug: "barberia-agendur",
      zona_horaria: "America/Mexico_City",
    },
  });

  client.setQueryData(["negocio", "sucursales"], {
    sucursales: options?.sucursales ?? mockSucursales,
  });

  client.setQueryData(["negocio", "servicios"], {
    servicios: options?.servicios ?? mockServicios,
  });

  client.setQueryData(["cliente", "catalogo", "barberia-agendur"], {
    data: {
      profesionales: mockProfesionales,
    },
  });

  const citasData = { citas: options?.citas ?? mockCitas };

  if (!options?.isLoading) {
    client.setQueryData(
      ["negocio", "citas", { fechaInicio: today, fechaFin: today }],
      citasData,
    );
    client.setQueryData(["negocio", "citas", undefined], citasData);
    client.setQueryData(["negocio", "citas", {}], citasData);
  }

  const html = renderToStaticMarkup(
    React.createElement(QueryClientProvider, { client }, element),
  );
  client.clear();
  return html;
}

describe("Página de Calendario y Agendas (apps/web/app/(negocio)/agendas/page.tsx)", () => {
  it("renderiza el encabezado con Bricolage Grotesque y botón primario de cita manual", () => {
    const html = renderComponent(<AgendasPage />);

    expect(html).toContain("Calendario &amp; Agendas");
    expect(html).toContain("font-bricolage");
    expect(html).toContain("Agendar Cita Manual");
    expect(html).toContain("bg-grape");
  });

  it("renderiza la barra de navegación de fechas y alternador de las 3 vistas (Cronograma / Día, Semanal, Mes)", () => {
    const html = renderComponent(<AgendasPage />);

    // Navegación de fechas accesible
    expect(html).toContain("Hoy");
    expect(html).toContain('aria-label="Fecha anterior"');
    expect(html).toContain('aria-label="Fecha siguiente"');
    expect(html).toContain('aria-label="Seleccionar fecha específica"');

    // Alternador de las 3 vistas (§10)
    expect(html).toContain('role="tablist"');
    expect(html).toContain("Día (Cronograma)");
    expect(html).toContain("Semana");
    expect(html).toContain("Mes");
    expect(html).not.toContain("Próximamente");

    // Filtros
    expect(html).toContain("Todos los estados");
    expect(html).toContain("Todos los profesionales");
    expect(html).not.toContain("Filtrado por profesional en desarrollo");
  });

  it("renderiza citas en vista de cronograma con folios y horas en Space Mono (font-mono), clientes y badges semánticos con dot", () => {
    const html = renderComponent(<AgendasPage />);

    // Accesibilidad por teclado en filas del cronograma (MEJ-13)
    expect(html).toContain('role="button"');
    expect(html).toContain('tabindex="0"');

    // Folios y horas en Space Mono (font-mono, tabular-nums)
    expect(html).toContain("#AG-CITA-1");
    expect(html).toContain("#AG-CITA-7");
    expect(html).toContain("font-mono");
    expect(html).toContain("10:00");
    expect(html).toContain("12:30");

    // Datos del cliente en Bricolage Grotesque
    expect(html).toContain("Juan Pérez");
    expect(html).toContain("María González");

    // Badges semánticos oficiales con dot (§5.12)
    expect(html).toContain("CONFIRMADA");
    expect(html).toContain("PENDIENTE PAGO");
    expect(html).toContain("bg-success");
    expect(html).toContain("bg-warning");
    expect(html).toContain("rounded-full");
  });

  it("renderiza estado vacío con mensaje descriptivo y botón primario", () => {
    const html = renderComponent(<AgendasPage />, {
      citas: [],
    });

    expect(html).toContain("No hay citas programadas para este período");
    expect(html).toContain(
      "Las citas reservadas por clientes o agendadas desde recepción aparecerán aquí organizadas por horario.",
    );
    expect(html).toContain("Agendar Cita Manual");
    expect(html).toContain("bg-grape");
    expect(html).toContain("border-dashed");
    expect(html).toContain("AG-TICKET");
  });

  it("renderiza estado de carga con skeletons risográficos cuando está en progreso", () => {
    const html = renderComponent(<AgendasPage />, { isLoading: true });

    expect(html).toContain('data-testid="agenda-loading"');
    expect(html).toContain("skel-block");
    expect(html).toContain("skel-text");
  });
});

describe("Drawer de Detalle de Cita (apps/web/components/negocio/CitaDetailDrawer.tsx)", () => {
  it("renderiza dimensiones responsivas (§5.10) y animación slide-in de 250ms ease-out", () => {
    const html = renderComponent(
      <CitaDetailDrawer
        isOpen={true}
        onClose={() => {}}
        cita={mockCitas[0]}
        servicios={mockServicios}
        sucursales={mockSucursales}
        profesionales={mockProfesionales}
      />,
    );

    // Dimensiones responsivas: 420px en desktop, full-screen en móvil
    expect(html).toContain("w-full");
    expect(html).toContain("sm:w-[420px]");
    expect(html).toContain("max-w-full");
    expect(html).toContain("h-full");

    // Animación slide-in
    expect(html).toContain("transition-transform");
    expect(html).toContain("duration-250");
    expect(html).toContain("ease-out");
  });

  it("renderiza la ficha del cliente embebida con avatar, teléfono en Space Mono y acciones rápidas", () => {
    const html = renderComponent(
      <CitaDetailDrawer
        isOpen={true}
        onClose={() => {}}
        cita={mockCitas[0]}
        servicios={mockServicios}
        sucursales={mockSucursales}
        profesionales={mockProfesionales}
      />,
    );

    // Avatar con inicial en bg-grape-soft text-grape font-bricolage
    expect(html).toContain("bg-grape-soft");
    expect(html).toContain("text-grape");
    expect(html).toContain("font-bricolage");
    expect(html).toContain("J"); // Inicial de Juan

    // Nombre completo en font-bricolage font-bold text-text-primary
    expect(html).toContain("Juan Pérez");

    // Teléfono en Space Mono tabular-nums
    expect(html).toContain("font-mono");
    expect(html).toContain("tabular-nums");
    expect(html).toContain("+525512345678");

    // Botones de acción rápida: WhatsApp y Llamar
    expect(html).toContain("WhatsApp");
    expect(html).toContain("href=\"https://wa.me/525512345678\"");
    expect(html).toContain("Llamar");
    expect(html).toContain("href=\"tel:525512345678\"");

    // Etiqueta de cliente nuevo / recurrente
    expect(html).toContain("Cliente nuevo");
    expect(html).toContain("Historial resumido");
  });

  it("utiliza primitivas oficiales Badge y Button con ConfirmDialog conectado", () => {
    const html = renderComponent(
      <CitaDetailDrawer
        isOpen={true}
        onClose={() => {}}
        cita={mockCitas[0]}
        servicios={mockServicios}
        sucursales={mockSucursales}
        profesionales={mockProfesionales}
      />,
    );

    // Badge oficial de estado con dot (§5.12)
    expect(html).toContain("Confirmada");
    expect(html).toContain("bg-success-soft");
    expect(html).toContain("text-[var(--success-text)]");

    // Botón oficial Button variant="primary" para completar (§5.13)
    expect(html).toContain("Marcar completada");
    expect(html).toContain("bg-[var(--action-bg)]");

    // Botón oficial Button variant="destructive" para cancelar
    expect(html).toContain("Cancelar cita");
    expect(html).toContain("bg-[var(--danger-action)]");

    // Botón oficial Button variant="secondary" para guardar notas
    expect(html).toContain("Guardar notas");
  });
});

describe("Accesibilidad por teclado, retiro de Próximamente y sincronización global de sucursal en Agendas (T5)", () => {
  it("expone role='button', tabindex='0' y activación con Enter/Space en AgendaCronogramaRow, AgendaWeekCita y AgendaMonthCell", () => {
    const selectedCitas: Cita[] = [];
    let selectedDate = "";
    let selectedMode = "";

    const rowEl = AgendaCronogramaRow({
      c: mockCitas[0], sucursales: mockSucursales, servicios: mockServicios, profesionales: mockProfesionales,
      setSelectedCita: (c) => { selectedCitas.push(c); },
    });
    const weekEl = AgendaWeekCita({
      c: mockCitas[1], servicios: mockServicios, setSelectedCita: (c) => { selectedCitas.push(c); },
    });
    const cellEl = AgendaMonthCell({
      cell: { ymd: today, dayNumber: 15, isCurrentMonth: true, isToday: true },
      citasByDay: { [today]: [mockCitas[0]] },
      todayStr: today, selectedDate: today,
      setSelectedDate: (d) => { selectedDate = typeof d === "function" ? d("") : d; },
      setViewMode: (m) => { selectedMode = typeof m === "function" ? m("cronograma") : m; },
    });

    for (const el of [rowEl, weekEl, cellEl]) {
      const html = renderToStaticMarkup(el);
      expect(html).toContain('role="button"');
      expect(html).toContain('tabindex="0"');
    }

    let prevented = 0;
    const enterEvt = { key: "Enter", preventDefault: () => { prevented += 1; } } as unknown as React.KeyboardEvent<HTMLDivElement>;
    const spaceEvt = { key: " ", preventDefault: () => { prevented += 1; } } as unknown as React.KeyboardEvent<HTMLDivElement>;

    (rowEl.props as { onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void }).onKeyDown(enterEvt);
    expect(selectedCitas.at(-1)?.id).toBe("cita-123456");
    (weekEl.props as { onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void }).onKeyDown(spaceEvt);
    expect(selectedCitas.at(-1)?.id).toBe("cita-789012");
    (cellEl.props as { onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void }).onKeyDown(enterEvt);
    expect(selectedDate).toBe(today);
    expect(selectedMode).toBe("cronograma");
    expect(prevented).toBe(3);

    const monthHtml = renderToStaticMarkup(
      <AgendaMonth
        loadingCitas={false} errorCitas={false} citas={mockCitas} viewMode="mensual"
        monthDays={[{ ymd: today, dayNumber: 15, isCurrentMonth: true, isToday: true }]}
        citasByDay={{ [today]: mockCitas }} todayStr={today} selectedDate={today}
        setSelectedDate={() => {}} setViewMode={() => {}}
      />,
    );
    expect(monthHtml).not.toContain("Próximamente");
  });

  it("useAgendaUi inicializa y sincroniza filterSucursal con agendur_selected_sucursal_id y eventos globales", async () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const listeners = new Map<string, Set<(evt: Event) => void>>();
    const storage = new Map<string, string>([["agendur_selected_sucursal_id", "suc-2"]]);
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
      document: g.document, window: g.window, localStorage: g.localStorage,
      CustomEvent: g.CustomEvent, HTMLIFrameElement: g.HTMLIFrameElement,
      HTMLElement: g.HTMLElement, IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    };

    g.document = fakeDoc;
    g.HTMLIFrameElement = function FakeHTMLIFrameElement() {};
    g.HTMLElement = class {};
    g.IS_REACT_ACT_ENVIRONMENT = true;
    g.localStorage = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
    };
    g.CustomEvent = class<T> {
      type: string; detail: T | undefined;
      constructor(type: string, init?: { detail?: T }) { this.type = type; this.detail = init?.detail; }
    };
    g.window = {
      addEventListener: (t: string, cb: (e: Event) => void) => {
        const s = listeners.get(t) ?? new Set(); s.add(cb); listeners.set(t, s);
      },
      removeEventListener: (t: string, cb: (e: Event) => void) => listeners.get(t)?.delete(cb),
      dispatchEvent: (e: Event) => { for (const cb of listeners.get(e.type) ?? []) cb(e); return true; },
    };

    try {
      let ui!: ReturnType<typeof useAgendaUi>;
      function Harness() { ui = useAgendaUi("America/Mexico_City"); return null; }
      const container = fakeDoc.createElement("DIV");
      const root = createRoot(container as unknown as Element);

      await act(async () => { root.render(React.createElement(Harness)); });
      expect(ui.filterSucursal).toBe("suc-2");

      await act(async () => {
        (g.window as { dispatchEvent: (e: Event) => boolean }).dispatchEvent(
          new CustomEvent("agendur:branch-change", { detail: { sucursalId: "suc-1" } }) as unknown as Event,
        );
      });
      expect(ui.filterSucursal).toBe("suc-1");

      await act(async () => {
        (g.window as { dispatchEvent: (e: Event) => boolean }).dispatchEvent(
          new CustomEvent("agendur:branch-change", { detail: { sucursalId: "todas" } }) as unknown as Event,
        );
      });
      expect(ui.filterSucursal).toBe("");

      await act(async () => { root.unmount(); });
    } finally {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete g[k];
        else g[k] = v;
      }
    }
  });
});

describe("Optimizaciones Oleada 3B: SSR/containment en Agendas, guard isOpen y compresión de imágenes", () => {
  it("AgendasView aplica panel-grid-isolated, min-h-[320px], initialDate, panel-row-deferred y usa useProfesionales sin montar modales cerrados", () => {
    const manyCitas: Cita[] = Array.from({ length: 8 }, (_, idx) => ({
      ...mockCitas[0],
      id: `cita-extra-${idx}`,
      hora_inicio: `1${idx}:00`,
      cliente_nombre: `Cliente ${idx}`,
    }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(["auth", "me"], {
      negocio: { id: "neg-1", nombre_comercial: "Barbería Agendur", slug: "barberia-agendur", zona_horaria: "America/Mexico_City" },
    });
    client.setQueryData(["negocio", "sucursales"], { sucursales: mockSucursales });
    client.setQueryData(["negocio", "servicios"], { servicios: mockServicios });
    client.setQueryData(["negocio", "profesionales", undefined], { profesionales: mockProfesionales });
    client.setQueryData(["negocio", "citas", { fechaInicio: "2026-10-15", fechaFin: "2026-10-15" }], { citas: manyCitas });

    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <AgendasView initialDate="2026-10-15" />
      </QueryClientProvider>,
    );
    client.clear();

    expect(html).toContain("panel-grid-isolated");
    expect(html).toContain("min-h-[320px]");
    expect(html).toContain("panel-row-deferred");
    expect(html).toContain('value="2026-10-15"');
    expect(html).toContain("Carlos");
    expect(html).not.toContain('id="drawer-cita-title"');
    expect(html).not.toContain('id="modal-manual-title"');
  });

  it("useAgendaDerived precalcula Maps O(1) para sucursales, servicios y profesionales", () => {
    let derived!: ReturnType<typeof useAgendaDerived>;
    function Probe() {
      derived = useAgendaDerived({
        citasData: { citas: mockCitas },
        filterProfesional: "",
        mondayYMD: today,
        todayStr: today,
        selectedDate: today,
        sucursales: mockSucursales,
        servicios: mockServicios,
        profesionales: mockProfesionales,
      });
      return null;
    }
    renderToStaticMarkup(<Probe />);
    expect(derived.sucursalById.get("suc-1")?.nombre).toBe("Sucursal Central");
    expect(derived.servicioById.get("serv-1")?.nombre).toBe("Corte de Cabello");
    expect(derived.profesionalById.get("prof-1")?.nombre).toBe("Carlos");
  });

  it("useCitaManualForm no dispara fetches cuando isOpen es false", async () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const prevFetch = g.fetch;
    const prevDoc = g.document;
    const prevWin = g.window;
    const prevIframe = g.HTMLIFrameElement;
    const prevAct = g.IS_REACT_ACT_ENVIRONMENT;

    const fetchSpy = mock(async () => new Response(JSON.stringify({}), { status: 200 }));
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
    const createElement = (t: string): unknown => Object.assign(makeNode(1, t.toUpperCase()), { ownerDocument: fakeDoc });
    const fakeDoc: {
      nodeType: number; defaultView: typeof globalThis; activeElement: null; body: ReturnType<typeof makeNode>;
      createElement: (t: string) => unknown; createElementNS: (_ns: string, t: string) => unknown;
      createTextNode: (t: string) => unknown; createComment: (t: string) => unknown;
      addEventListener: () => void; removeEventListener: () => void;
    } = {
      nodeType: 9, defaultView: globalThis, activeElement: null, body: makeNode(1, "BODY"),
      createElement,
      createElementNS: (_ns: string, t: string) => Object.assign(makeNode(1, t.toUpperCase()), { ownerDocument: fakeDoc }),
      createTextNode: (t: string) => Object.assign(makeNode(3, "#text"), { nodeValue: t, textContent: t, data: t, ownerDocument: fakeDoc }),
      createComment: (t: string) => Object.assign(makeNode(8, "#comment"), { nodeValue: t, data: t, ownerDocument: fakeDoc }),
      addEventListener() {}, removeEventListener() {},
    };
    g.fetch = fetchSpy;
    g.document = fakeDoc;
    g.window = { addEventListener() {}, removeEventListener() {} };
    g.HTMLIFrameElement = function FakeHTMLIFrameElement() {};
    g.IS_REACT_ACT_ENVIRONMENT = true;

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["auth", "me"], { negocio: { id: "neg-1", slug: "s", zona_horaria: "America/Mexico_City" } });
    try {
      function Harness() {
        useCitaManualForm({
          isOpen: false,
          onClose: () => {},
          sucursales: mockSucursales,
          servicios: mockServicios,
        });
        return null;
      }
      const root = createRoot(fakeDoc.createElement("DIV") as unknown as Element);
      await act(async () => {
        root.render(
          <QueryClientProvider client={client}>
            <Harness />
          </QueryClientProvider>,
        );
      });
      expect(fetchSpy).not.toHaveBeenCalled();
      await act(async () => { root.unmount(); });
    } finally {
      client.clear();
      g.fetch = prevFetch;
      if (prevDoc === undefined) delete g.document; else g.document = prevDoc;
      if (prevWin === undefined) delete g.window; else g.window = prevWin;
      if (prevIframe === undefined) delete g.HTMLIFrameElement; else g.HTMLIFrameElement = prevIframe;
      if (prevAct === undefined) delete g.IS_REACT_ACT_ENVIRONMENT; else g.IS_REACT_ACT_ENVIRONMENT = prevAct;
    }
  });

  it("ColaboradorModalAvatarField expone width=48, height=48 y decoding='async', y optimizeImageFile comprime o hace fallback limpio", async () => {
    const avatarHtml = renderToStaticMarkup(
      <ColaboradorModalAvatarField
        avatarUrl="https://cdn.test/avatar.webp"
        nombre="Carlos"
        sucursalId="suc-1"
        colaboradorId="prof-1"
        onUploaded={() => {}}
      />,
    );
    expect(avatarHtml).toContain('width="48"');
    expect(avatarHtml).toContain('height="48"');
    expect(avatarHtml).toContain('decoding="async"');

    const rawFile = new File([new Uint8Array([1, 2, 3])], "foto.png", { type: "image/png" });
    const fallbackResult = await optimizeImageFile(rawFile);
    expect(fallbackResult).toBe(rawFile);

    const g = globalThis as unknown as Record<string, unknown>;
    const prevDoc = g.document;
    const prevBitmap = g.createImageBitmap;
    let drawnArgs: number[] = [];
    let closed = false;
    try {
      g.createImageBitmap = async () => ({
        width: 1024,
        height: 512,
        close: () => { closed = true; },
      });
      g.document = {
        createElement: () => {
          const canvas = {
            width: 0,
            height: 0,
            getContext: () => ({
              drawImage: (_img: unknown, _x: number, _y: number, w: number, h: number) => {
                drawnArgs = [w, h];
              },
            }),
            toBlob: (cb: (b: Blob | null) => void, type?: string) => {
              cb(new Blob(["webp-bytes"], { type: type ?? "image/webp" }));
            },
          };
          return canvas;
        },
      };
      const compressed = await optimizeImageFile(rawFile);
      expect(drawnArgs).toEqual([512, 256]);
      expect(closed).toBe(true);
      expect(compressed.type).toBe("image/webp");
      expect(compressed.name).toBe("foto.webp");
    } finally {
      if (prevDoc === undefined) delete g.document; else g.document = prevDoc;
      if (prevBitmap === undefined) delete g.createImageBitmap; else g.createImageBitmap = prevBitmap;
    }
  });
});
