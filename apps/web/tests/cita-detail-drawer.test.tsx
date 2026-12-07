import { describe, expect, it } from "bun:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CitaDetailDrawer } from "@/components/negocio";
import { useCitaDrawerState } from "@/lib/hooks/use-cita-drawer-state";
import { useAgendaUi } from "@/lib/hooks/use-agenda-ui";
import { getTodayString, addDaysYMD } from "@/lib/utils/agenda-date";
import type { Cita, Servicio, Sucursal, Profesional } from "@/lib/types";

function renderWithQuery(element: React.ReactElement) {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    React.createElement(QueryClientProvider, { client }, element)
  );
  client.clear();
  return html;
}

const mockCita: Cita = {
  id: "cita-998877",
  fecha: "2026-09-25",
  hora_inicio: "10:00",
  hora_fin: "10:45",
  estado: "pendiente_pago",
  servicio_id: "srv-corte",
  sucursal_id: "suc-roma",
  profesional_id: "prof-carlos",
  cliente_nombre: "Santiago",
  cliente_apellido: "Pérez",
  cliente_telefono: "5512345678",
  cliente_email: "santiago@ejemplo.com",
  precio_total: 450,
  notas_cliente: "Preferencia por corte con tijera y poco desvanecido.",
  notas_internas: "Llegar 10 min antes para diagnóstico.",
};

const mockServicios: Servicio[] = [
  {
    id: "srv-corte",
    nombre: "Corte y Estilizado",
    duracion_minutos: 45,
    precio: 450,
  },
];

const mockSucursales: Sucursal[] = [
  {
    id: "suc-roma",
    nombre: "Sucursal Roma Norte",
    direccion: "Colima 123",
    ciudad: "CDMX",
    telefono: "5587654321",
    activa: true,
  },
];

const mockProfesionales: Profesional[] = [
  {
    id: "prof-carlos",
    nombre: "Carlos",
    apellido: "Mendoza",
  },
];

describe("CitaDetailDrawer Component", () => {
  it("no renderiza nada cuando isOpen es false y no hay cita previa activa", () => {
    const html = renderWithQuery(
      <CitaDetailDrawer isOpen={false} onClose={() => {}} cita={null} />
    );
    expect(html).toBe("");
  });

  it("renderiza estructura completa, accesibilidad y tokens de diseño cuando isOpen es true", () => {
    const html = renderWithQuery(
      <CitaDetailDrawer
        isOpen={true}
        onClose={() => {}}
        cita={mockCita}
        servicios={mockServicios}
        sucursales={mockSucursales}
        profesionales={mockProfesionales}
      />
    );

    // 1. Accesibilidad
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="drawer-cita-title"');
    expect(html).toContain('aria-label="Cerrar detalle"');

    // 2. Tokens de diseño y dimensiones (§5.10)
    expect(html).toContain("bg-surface");
    expect(html).toContain("border-border");
    expect(html).toContain("font-bricolage");
    expect(html).toContain("font-mono");
    expect(html).toContain("sm:w-[420px]");
    expect(html).toContain("duration-250");
    expect(html).toContain("ease-out");

    // 3. Encabezado y Folio Space Mono
    expect(html).toContain("#AG-CITA-9");
    expect(html).toContain("Detalle de Cita");

    // 4. Badge oficial con dot para estado pendiente_pago (§5.12)
    expect(html).toContain("Pendiente de pago");
    expect(html).toContain("bg-warning-soft");
    expect(html).toContain("text-[var(--warning-text)]");

    // 5. Sección Cliente con avatar, etiqueta y enlaces directos
    expect(html).toContain("Santiago Pérez");
    expect(html).toContain("5512345678");
    expect(html).toContain("bg-grape-soft");
    expect(html).toContain("Cliente");
    expect(html).toContain('href="https://wa.me/525512345678"');
    expect(html).toContain("WhatsApp");
    expect(html).toContain('href="tel:5512345678"');
    expect(html).toContain("Llamar");
    expect(html).toContain('href="mailto:santiago@ejemplo.com"');

    // 6. Sección Servicio y Ticket
    expect(html).toContain("Corte y Estilizado");
    expect(html).toContain("45 min");
    expect(html).toContain("$450.00 MXN");
    expect(html).toContain("Carlos Mendoza");
    expect(html).toContain("Sucursal Roma Norte");
    expect(html).toContain("10:00 - 10:45");

    // 7. Notas internas vs nota del cliente
    expect(html).toContain("Nota del cliente");
    expect(html).toContain("Preferencia por corte con tijera y poco desvanecido.");
    expect(html).toContain("Notas Internas");
    expect(html).toContain("Llegar 10 min antes para diagnóstico.");
    expect(html).toContain("Guardar notas");

    // 8. Botones de acción rápida con primitivas oficiales (§5.13): al ser pendiente_pago, Confirmar cita y Cancelar cita
    expect(html).toContain("Confirmar cita");
    expect(html).toContain("bg-[var(--action-bg)]");
    expect(html).toContain("Cancelar cita");
    expect(html).toContain("bg-[var(--danger-action)]");
    expect(html).not.toContain("Marcar completada");
    expect(html).not.toContain("Marcar no asistió");
  });

  it("no filtra notas_cliente hacia el textarea de Notas Internas cuando notas_internas es null", () => {
    const html = renderWithQuery(
      <CitaDetailDrawer
        isOpen={true}
        onClose={() => {}}
        cita={{ ...mockCita, notas_internas: null }}
        servicios={mockServicios}
      />
    );

    const textareaMatch = html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/);
    expect(textareaMatch).not.toBeNull();
    expect(textareaMatch?.[1]).toBe("");
    expect(html).toContain("Preferencia por corte con tijera y poco desvanecido.");
  });

  it("renderiza 'Marcar completada', 'Marcar no asistió' y 'Cancelar cita' cuando está confirmada", () => {
    const citaConfirmada: Cita = {
      ...mockCita,
      estado: "confirmada",
    };

    const html = renderWithQuery(
      <CitaDetailDrawer
        isOpen={true}
        onClose={() => {}}
        cita={citaConfirmada}
        servicios={mockServicios}
      />
    );

    // Badge oficial de éxito (§5.12)
    expect(html).toContain("Confirmada");
    expect(html).toContain("bg-success-soft");
    expect(html).toContain("text-[var(--success-text)]");

    // Botones de cita confirmada
    expect(html).toContain("Marcar completada");
    expect(html).toContain("Marcar no asistió");
    expect(html).toContain("bg-[var(--action-bg)]");
    expect(html).toContain("Cancelar cita");
    expect(html).not.toContain("Confirmar cita");
  });

  it("oculta botones de mutación de estado en estados terminales (cancelada, completada, no_asistio)", () => {
    const casos: Array<{ estado: Cita["estado"]; badge: string; badgeBg: string; badgeText: string }> = [
      { estado: "cancelada", badge: "Cancelada", badgeBg: "bg-danger-soft", badgeText: "text-[var(--danger-text)]" },
      { estado: "completada", badge: "Completada", badgeBg: "bg-grape-soft", badgeText: "text-grape" },
      { estado: "no_asistio", badge: "No asistió", badgeBg: "bg-surface-alt", badgeText: "text-text-secondary" },
    ];

    for (const caso of casos) {
      const html = renderWithQuery(
        <CitaDetailDrawer
          isOpen={true}
          onClose={() => {}}
          cita={{ ...mockCita, estado: caso.estado }}
          servicios={mockServicios}
        />
      );

      expect(html).toContain(caso.badge);
      expect(html).toContain(caso.badgeBg);
      expect(html).toContain(caso.badgeText);
      expect(html).not.toContain("Confirmar cita");
      expect(html).not.toContain("Marcar completada");
      expect(html).not.toContain("Marcar no asistió");
      expect(html).not.toContain("Cancelar cita");
      expect(html).toContain("Guardar notas");
    }
  });
});

interface MinimalNode {
  nodeType: number;
  tagName: string;
  nodeName: string;
  childNodes: MinimalNode[];
  style: Record<string, string>;
  ownerDocument: unknown;
  parentNode: MinimalNode | null;
  textContent: string;
  nodeValue?: string;
  data?: string;
  appendChild: (child: MinimalNode) => MinimalNode;
  removeChild: (child: MinimalNode) => MinimalNode;
  insertBefore: (child: MinimalNode, ref: MinimalNode | null) => MinimalNode;
  addEventListener: () => void;
  removeEventListener: () => void;
}

async function withDomHarness(fn: (container: MinimalNode) => Promise<void>): Promise<void> {
  const makeNode = (nodeType: number, tagName = ""): MinimalNode => {
    const node: MinimalNode = {
      nodeType,
      tagName,
      nodeName: tagName,
      childNodes: [],
      style: {},
      ownerDocument: null,
      parentNode: null,
      textContent: "",
      appendChild(child) {
        child.parentNode = node;
        node.childNodes.push(child);
        return child;
      },
      removeChild(child) {
        node.childNodes = node.childNodes.filter((item) => item !== child);
        child.parentNode = null;
        return child;
      },
      insertBefore(child, ref) {
        child.parentNode = node;
        const index = ref ? node.childNodes.indexOf(ref) : -1;
        if (index === -1) node.childNodes.push(child);
        else node.childNodes.splice(index, 0, child);
        return child;
      },
      addEventListener() {},
      removeEventListener() {},
    };
    return node;
  };
  const doc = {
    nodeType: 9,
    defaultView: globalThis,
    body: makeNode(1, "BODY"),
    createElement: (tag: string) => Object.assign(makeNode(1, tag.toUpperCase()), { ownerDocument: doc }),
    createElementNS: (_ns: string, tag: string) => Object.assign(makeNode(1, tag.toUpperCase()), { ownerDocument: doc }),
    createTextNode: (text: string) => Object.assign(makeNode(3), { nodeValue: text, textContent: text, data: text, ownerDocument: doc }),
    createComment: (text: string) => Object.assign(makeNode(8), { nodeValue: text, data: text, ownerDocument: doc }),
    activeElement: null,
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
  g.window = { ...globalThis, addEventListener() {}, removeEventListener() {} };
  g.HTMLIFrameElement = function HTMLIFrameElement() {};
  g.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await fn(doc.createElement("div"));
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete g[k];
      else g[k] = v;
    }
  }
}

describe("useCitaDrawerState y useAgendaUi sincronización", () => {
  it("actualiza activeCita/currentCita, notas y llama onCitaUpdated tras mutar", async () => {
    const originalFetch = globalThis.fetch;
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const updatedFromApi: Cita = {
      ...mockCita,
      estado: "confirmada",
      notas_internas: "Nota guardada",
    };

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true, success: true, cita: updatedFromApi }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof fetch;

    try {
      await withDomHarness(async (container) => {
        let state!: ReturnType<typeof useCitaDrawerState>;
        const notified: Cita[] = [];

        function Harness({ cita }: { cita: Cita }) {
          state = useCitaDrawerState({
            isOpen: true,
            onClose: () => {},
            cita,
            onCitaUpdated: (c) => notified.push(c),
          });
          return null;
        }

        const root = createRoot(container as unknown as Element);
        await act(async () => {
          root.render(
            React.createElement(QueryClientProvider, { client }, React.createElement(Harness, { cita: mockCita }))
          );
        });

        expect(state.notas).toBe("Llegar 10 min antes para diagnóstico.");
        expect(state.currentCita?.estado).toBe("pendiente_pago");

        await act(async () => {
          await state.handleUpdateEstado("confirmada", "#AG-CITA-9");
        });

        expect(state.currentCita?.estado).toBe("confirmada");
        expect(notified.at(-1)?.estado).toBe("confirmada");

        await act(async () => {
          state.setNotas("  Nota guardada  ");
        });
        await act(async () => {
          await state.handleGuardarNotas();
        });

        expect(state.notas).toBe("Nota guardada");
        expect(state.currentCita?.notas_internas).toBe("Nota guardada");

        await act(async () => {
          root.unmount();
        });
      });
    } finally {
      globalThis.fetch = originalFetch;
      client.clear();
    }
  });

  it("sincroniza selectedDate con negocioTz si no hubo navegación manual y respeta navegación manual", async () => {
    const localToday = getTodayString(undefined);
    const altTz = getTodayString("Pacific/Kiritimati") !== localToday ? "Pacific/Kiritimati" : "America/Pago_Pago";
    const altToday = getTodayString(altTz);

    await withDomHarness(async (container) => {
      let ui!: ReturnType<typeof useAgendaUi>;
      function Harness({ tz }: { tz?: string }) {
        ui = useAgendaUi(tz);
        return null;
      }

      const root = createRoot(container as unknown as Element);
      await act(async () => {
        root.render(React.createElement(Harness, { tz: undefined }));
      });
      expect(ui.selectedDate).toBe(localToday);

      await act(async () => {
        root.render(React.createElement(Harness, { tz: altTz }));
      });
      expect(ui.selectedDate).toBe(altToday);

      const manualDate = addDaysYMD(localToday, 2);
      const manualContainer = container.ownerDocument
        ? (container.ownerDocument as { createElement: (tag: string) => MinimalNode }).createElement("div")
        : container;
      const rootManual = createRoot(manualContainer as unknown as Element);
      await act(async () => {
        root.unmount();
      });
      await act(async () => {
        rootManual.render(React.createElement(Harness, { tz: undefined }));
      });
      await act(async () => {
        ui.setSelectedDate(manualDate);
      });
      await act(async () => {
        rootManual.render(React.createElement(Harness, { tz: altTz }));
      });
      expect(ui.selectedDate).toBe(manualDate);

      await act(async () => {
        rootManual.unmount();
      });
    });
  });
});
