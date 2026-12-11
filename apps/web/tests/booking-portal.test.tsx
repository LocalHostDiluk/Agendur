import { describe, expect, it, test } from "bun:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BookingPortal } from "@/components/cliente/BookingPortal";
import { PortalSkeletons } from "@/components/cliente/PortalSkeletons";
import { BookingMobileBar } from "@/components/cliente/BookingMobileBar";
import { BookingSummaryTicket } from "@/components/cliente/BookingSummaryTicket";
import { BookingConfirmationTicket } from "@/components/cliente/BookingConfirmationTicket";
import { BookingStepDatos } from "@/components/cliente/BookingStepDatos";
import { BookingStepServicio } from "@/components/cliente/BookingStepServicio";
import { BookingCalendar } from "@/components/cliente/BookingCalendar";
import { BookingCalendarGrid } from "@/components/cliente/BookingCalendarGrid";
import { ModalCitaManualClientFields } from "@/components/negocio/modales/ModalCitaManualClientFields";
import { useBookingForm } from "@/lib/hooks/use-booking-form";
import { buildIcsContent, getGoogleCalendarUrl } from "@/lib/utils/calendar-event";
import type { Cita, Negocio, Servicio, Sucursal } from "@/lib/types";

const BASE_NEGOCIO: Negocio = {
  id: "neg-real",
  owner_id: "owner-1",
  nombre_comercial: "Negocio real",
  slug: "negocio-real",
  logo_url: null,
  giro_comercial: "Salón",
  moneda_principal: "MXN",
  zona_horaria: "America/Monterrey",
  porcentaje_anticipo_default: 0,
  telefono_cliente_requerido: false,
  email_cliente_requerido: true,
  notas_cliente_habilitadas: false,
  politica_cancelacion: "Cancelar con anticipación.",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const BASE_SUCURSAL: Sucursal = {
  id: "sucursal-real",
  nombre: "Centro",
  direccion: "Calle Uno",
  ciudad: "Monterrey",
  telefono: "+528112345678",
  zona_horaria: "America/Monterrey",
  activa: true,
};

const BASE_SERVICIO: Servicio = {
  id: "servicio-real",
  nombre: "Corte",
  duracion_minutos: 30,
  precio: 250,
};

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
    style: Record<string, string>;
    appendChild: (child: FakeNode) => FakeNode;
    insertBefore: (child: FakeNode, ref?: FakeNode | null) => FakeNode;
    removeChild: (child: FakeNode) => FakeNode;
    addEventListener: () => void;
    removeEventListener: () => void;
    setAttribute: () => void;
    removeAttribute: () => void;
    [key: string]: unknown;
  };
  const makeNode = (nodeType: number, name: string, doc: unknown): FakeNode => {
    const node: FakeNode = {
      nodeType, nodeName: name, tagName: nodeType === 1 ? name : undefined,
      childNodes: [], parentNode: null, ownerDocument: doc, style: {},
      appendChild(child) { child.parentNode = node; node.childNodes.push(child); return child; },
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
      addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {},
      setAttributeNS() {}, removeAttributeNS() {}, hasAttribute: () => false, getAttribute: () => null,
    };
    return node;
  };
  const doc: Record<string, unknown> = {
    nodeType: 9, defaultView: globalThis, activeElement: null,
    createElement: (tag: string) => makeNode(1, tag.toUpperCase(), doc),
    createElementNS: (_ns: string, tag: string) => makeNode(1, tag.toUpperCase(), doc),
    createTextNode: (t: string) => Object.assign(makeNode(3, "#text", doc), { nodeValue: t, textContent: t, data: t }),
    createComment: (t: string) => Object.assign(makeNode(8, "#comment", doc), { nodeValue: t, data: t }),
    addEventListener() {}, removeEventListener() {},
  };
  const g = globalThis as Record<string, unknown>;
  const prev = {
    document: g.document, window: g.window, matchMedia: g.matchMedia,
    HTMLIFrameElement: g.HTMLIFrameElement, IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
  };
  const fakeWindow = Object.assign(Object.create(globalThis), {
    matchMedia: () => ({ matches: true }),
  });
  g.document = doc;
  g.window = fakeWindow;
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

test("el portal usa la configuración real y no muestra opciones de demostración", () => {
  const client = new QueryClient();
  client.setQueryData(["cliente", "catalogo", "negocio-real"], {
    data: {
      negocio: {
        id: "neg-real",
        nombre_comercial: "Negocio real",
        moneda_principal: "MXN",
        telefono_cliente_requerido: false,
        email_cliente_requerido: true,
        notas_cliente_habilitadas: false,
        politica_cancelacion: "Cancelar con anticipación.",
      },
      sucursales: [{ id: "sucursal-real", nombre: "Centro", direccion: "Calle Uno" }],
      servicios: [{ id: "servicio-real", nombre: "Corte", duracion_minutos: 30, precio: 250 }],
      profesionales: [{ id: "profesional-real", sucursal_id: "sucursal-real", nombre: "Ana", apellido: "Pérez", serviciosIds: ["servicio-real"] }],
    },
  });

  const html = renderToStaticMarkup(
    React.createElement(QueryClientProvider, { client }, React.createElement(BookingPortal, { negocioSlug: "negocio-real" })),
  );

  expect(html).toContain("Negocio real");
  expect(html).toContain("sucursal-real");
  expect(html).toContain("servicio-real");
  expect(html).toContain("Cancelar con anticipación.");
  expect(html).toMatch(/id="reserva-email"[^>]*required/);
  expect(html).not.toMatch(/id="reserva-telefono"[^>]*required/);
  expect(html).not.toContain("reserva-notas");
  expect(html).not.toContain("cliente@ejemplo.com");
  expect(html).not.toContain("Recordatorio enviado");
});

describe("Portal Público — Aislamiento .dark, Contraste AA, E.164, Calendario y Cualquier Profesional", () => {
  it("aísla el portal y skeletons de .dark y aplica contraste WCAG AA (#736A5A) en tickets y barra móvil", () => {
    const client = new QueryClient();
    client.setQueryData(["cliente", "catalogo", "negocio-real"], {
      data: { negocio: BASE_NEGOCIO, sucursales: [BASE_SUCURSAL], servicios: [BASE_SERVICIO], profesionales: [] },
    });

    const portalHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}><BookingPortal negocioSlug="negocio-real" /></QueryClientProvider>,
    );
    const skeletonHtml = renderToStaticMarkup(<PortalSkeletons />);
    const mobileBarHtml = renderToStaticMarkup(
      <BookingMobileBar
        servicioActivo={BASE_SERVICIO} fecha="2098-01-01" horaDisponible="10:00"
        activeStepKey="hora" isReservaPending={false} isDatosValid={false} canAdvance={true} handleNextStep={() => {}}
      />,
    );
    const summaryTicketHtml = renderToStaticMarkup(
      <BookingSummaryTicket
        sucursalActiva={BASE_SUCURSAL} fecha="2098-01-01" servicioActivo={BASE_SERVICIO}
        horaDisponible="10:00" activeStepKey="hora" moneda="MXN"
      />,
    );
    const mockCita: Cita = { id: "cita-123456", fecha: "2098-01-01", hora_inicio: "10:00:00", estado: "confirmada" };
    const confirmationTicketHtml = renderToStaticMarkup(
      <BookingConfirmationTicket
        negocio={BASE_NEGOCIO} sucursalActiva={BASE_SUCURSAL} servicioActivo={BASE_SERVICIO}
        cita={mockCita} horaDisponible="10:00" profNombre="Ana López" nombre="Luis" apellido="Díaz" mapsUrl="https://maps.example"
      />,
    );

    for (const html of [portalHtml, skeletonHtml]) {
      expect(html).toContain("color-scheme:light");
      expect(html).toContain("[--surface:#FFFFFF]");
      expect(html).toContain("[--text-primary:#211A26]");
      expect(html).toContain("[--text-muted:#736A5A]");
    }
    expect(mobileBarHtml).toContain("bg-[#FFFFFF]");
    expect(mobileBarHtml).toContain("text-[#211A26]");
    expect(mobileBarHtml).toContain("text-[#6B6355]");
    expect(summaryTicketHtml).toContain("text-[#736A5A]");
    expect(summaryTicketHtml).not.toContain("#A39C8C");
    expect(confirmationTicketHtml).toContain("text-[#736A5A]");
    expect(confirmationTicketHtml).not.toContain("#A39C8C");
  });

  it("muestra estado vacío sin calendario ni barra móvil cuando el negocio tiene 0 sucursales", () => {
    const client = new QueryClient();
    client.setQueryData(["cliente", "catalogo", "negocio-sin-sedes"], {
      data: { negocio: BASE_NEGOCIO, sucursales: [], servicios: [BASE_SERVICIO], profesionales: [] },
    });

    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}><BookingPortal negocioSlug="negocio-sin-sedes" /></QueryClientProvider>,
    );

    expect(html).toContain("Sin sucursales disponibles para reservar");
    expect(html).toContain("no tiene sucursales habilitadas para reservas en línea");
    expect(html).not.toContain('role="grid"');
    expect(html).not.toContain("Fecha pendiente");
  });

  it("acepta el formato de placeholder +52 55 1234 5678 en BookingStepDatos y ModalCitaManualClientFields", () => {
    const datosHtml = renderToStaticMarkup(
      <BookingStepDatos
        activeStepKey="datos" currentStepTitle="Tus datos" nombre="" setNombre={() => {}}
        apellido="" setApellido={() => {}} telefono="" setTelefono={() => {}} email="" setEmail={() => {}}
        notas="" setNotas={() => {}} privacidad={false} setPrivacidad={() => {}}
        cancelacion={false} setCancelacion={() => {}} negocio={BASE_NEGOCIO}
        isReservaPending={false} isDatosValid={false} handlePrevStep={() => {}}
      />,
    );
    const manualHtml = renderToStaticMarkup(
      <ModalCitaManualClientFields
        clienteNombre="" onChangeNombre={() => {}} clienteApellido="" onChangeApellido={() => {}}
        clientePhone="" onChangePhone={() => {}} clienteEmail="" onChangeEmail={() => {}}
        notasCliente="" onChangeNotas={() => {}} isSubmitting={false}
      />,
    );

    const expectedPattern = "\\+?[1-9][0-9\\s\\-]{7,19}";
    expect(datosHtml).toContain(`pattern="${expectedPattern}"`);
    expect(manualHtml).toContain(`pattern="${expectedPattern}"`);
    expect(manualHtml).toContain('placeholder="+52 55 1234 5678"');
    expect(new RegExp(`^(?:${expectedPattern})$`, "v").test("+52 55 1234 5678")).toBe(true);
  });

  it("calcula el día actual según timeZone y mantiene tabIndex={0} en meses futuros", () => {
    const RealDate = globalThis.Date;
    class FixedDate extends RealDate {
      constructor(value?: string | number | Date, ...rest: number[]) {
        if (value === undefined) super("2026-09-13T05:30:00.000Z");
        else if (rest.length === 0) super(value);
        else super(Number(value), rest[0] ?? 0, rest[1] ?? 1, rest[2] ?? 0, rest[3] ?? 0, rest[4] ?? 0, rest[5] ?? 0);
      }
      static now() { return RealDate.parse("2026-09-13T05:30:00.000Z"); }
    }
    globalThis.Date = FixedDate as DateConstructor;
    try {
      const mtyHtml = renderToStaticMarkup(
        <BookingCalendar selectedDate="" onSelectDate={() => {}} timeZone="America/Monterrey" />,
      );
      const utcHtml = renderToStaticMarkup(
        <BookingCalendar selectedDate="" onSelectDate={() => {}} timeZone="UTC" />,
      );
      expect(mtyHtml).toContain("12 de Septiembre de 2026, hoy");
      expect(utcHtml).toContain("13 de Septiembre de 2026, hoy");
    } finally {
      globalThis.Date = RealDate;
    }

    const futureMonthHtml = renderToStaticMarkup(
      <BookingCalendarGrid
        calendarId="cal" currentYear={2026} currentMonth={9} todayStr="2026-09-12" maxDateStr="2026-12-11"
        selectedDate="2026-09-20" accentColor="var(--grape)" startDayOffset={3} daysInPrevMonth={30}
        totalDaysInMonth={31} onSelectDate={() => {}} onCellKeyDown={() => {}}
      />,
    );
    expect(futureMonthHtml).toMatch(/id="cal-2026-10-01"[^>]*tabindex="0"/);
    expect(futureMonthHtml).not.toMatch(/id="cal-2026-10-02"[^>]*tabindex="0"/);

    const pastSelectedMonthHtml = renderToStaticMarkup(
      <BookingCalendarGrid
        calendarId="cal" currentYear={2026} currentMonth={8} todayStr="2026-09-12" maxDateStr="2026-12-11"
        selectedDate="2026-10-05" accentColor="var(--grape)" startDayOffset={1} daysInPrevMonth={31}
        totalDaysInMonth={30} onSelectDate={() => {}} onCellKeyDown={() => {}}
      />,
    );
    expect(pastSelectedMonthHtml).toMatch(/id="cal-2026-09-12"[^>]*tabindex="0"/);
  });

  it("emite TZID en .ics y ctz en Google Calendar cuando se especifica timeZone", () => {
    const ics = buildIcsContent({
      title: "Corte", description: "Cita", location: "Centro",
      fecha: "2026-09-15", horaInicio: "10:00", duracionMinutos: 30, timeZone: "America/Monterrey",
    });
    expect(ics).toContain("DTSTART;TZID=America/Monterrey:20260915T100000");
    expect(ics).toContain("DTEND;TZID=America/Monterrey:20260915T103000");

    const gcalUrl = getGoogleCalendarUrl({
      title: "Corte", description: "Cita", location: "Centro",
      fecha: "2026-09-15", horaInicio: "10:00", duracionMinutos: 30, timeZone: "America/Mexico_City",
    });
    expect(gcalUrl).toContain("ctz=America%2FMexico_City");
  });

  it("permanece en servicio al pulsar un chip de getNext3Days mientras consulta o si no hay horarios, y avanza solo si hay cupo", async () => {
    await withMinimalDom(async (container) => {
      const steps: string[] = [];
      const setFechaCalls: string[] = [];
      let currentProps = {
        activeStepKey: "servicio", currentStepTitle: "Elige servicio", fecha: "2026-09-12",
        servicios: [BASE_SERVICIO], servicioActivo: BASE_SERVICIO, moneda: "MXN",
        sucursalActiva: BASE_SUCURSAL, isFetchingDisponibilidad: false, horarios: [] as string[],
        handleSelectServicio: () => {},
        setFecha: (f: string) => { setFechaCalls.push(f); },
        setHora: () => {},
        setCurrentStepKey: (s: string) => { steps.push(s); },
        handlePrevStep: () => {}, isServicioValid: true, handleNextStep: () => {},
      };

      const readText = (node: unknown): string => {
        if (!node || typeof node !== "object") return "";
        const n = node as { textContent?: string; childNodes?: unknown[] };
        return (n.textContent ?? "") + (n.childNodes?.map(readText).join("") ?? "");
      };
      const clickButtonWithText = (node: unknown, label: string): boolean => {
        if (!node || typeof node !== "object") return false;
        const n = node as Record<string, unknown> & { tagName?: string; childNodes?: unknown[] };
        if (n.tagName === "BUTTON" && readText(n).includes(label)) {
          const propsKey = Object.keys(n).find((k) => k.startsWith("__reactProps$"));
          const onClick = propsKey ? (n[propsKey] as { onClick?: () => void }).onClick : undefined;
          onClick?.();
          return Boolean(onClick);
        }
        return (n.childNodes ?? []).some((child) => clickButtonWithText(child, label));
      };

      const root = createRoot(container as unknown as Element);
      const renderStep = async () => {
        await act(async () => {
          root.render(<BookingStepServicio {...currentProps} />);
        });
      };
      await renderStep();

      let clicked = false;
      await act(async () => { clicked = clickButtonWithText(container, "Dom 13"); });
      expect(clicked).toBe(true);
      expect(setFechaCalls).toEqual(["2026-09-13"]);
      expect(steps).toEqual([]); // No salta inmediatamente a "hora"

      // Recarga en curso: sigue sin saltar
      currentProps = { ...currentProps, fecha: "2026-09-13", isFetchingDisponibilidad: true, horarios: [] };
      await renderStep();
      expect(steps).toEqual([]);

      // Termina recarga sin horarios: permanece en "servicio"
      currentProps = { ...currentProps, fecha: "2026-09-13", isFetchingDisponibilidad: false, horarios: [] };
      await renderStep();
      expect(steps).toEqual([]);

      // Segundo intento al chip "2026-09-14" que sí tiene horarios tras recarga
      await act(async () => { clicked = clickButtonWithText(container, "Lun 14"); });
      expect(clicked).toBe(true);
      expect(steps).toEqual([]);
      currentProps = { ...currentProps, fecha: "2026-09-14", isFetchingDisponibilidad: false, horarios: ["10:00"] };
      await renderStep();
      expect(steps).toEqual(["hora"]);

      await act(async () => { root.unmount(); });
    });
  });

  it("resuelve 'Cualquier profesional disponible' con disponiblesPorHora, normaliza E.164 y hace fallback ante 409", async () => {
    const originalFetch = globalThis.fetch;
    await withMinimalDom(async (container) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
      let latestForm!: ReturnType<typeof useBookingForm>;
      let conflicts = 0;
      const postedBodies: Array<Record<string, unknown>> = [];

      function Harness(props: { disponiblesPorHora?: Record<string, string[]> }) {
        latestForm = useBookingForm({
          negocio: BASE_NEGOCIO, sucursalActiva: BASE_SUCURSAL, servicioActivo: BASE_SERVICIO,
          profesionalesDisponibles: [{ id: "prof-1" }, { id: "prof-2" }],
          disponiblesPorHora: props.disponiblesPorHora, fecha: "2098-01-01", horaDisponible: "10:00",
          onSlotConflict: () => { conflicts++; },
        });
        return null;
      }

      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
        postedBodies.push(body);
        // El servidor prueba los alternos con un solo token de Turnstile (simulado aquí).
        if (body.profesionalId === "prof-1" && !(body.profesionalesAlternos as string[] | undefined)?.length) {
          return new Response(JSON.stringify({ code: "SLOT_UNAVAILABLE", error: "Ocupado" }), {
            status: 409, headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ cita: { id: "cita-ok", fecha: "2098-01-01", hora_inicio: "10:00:00", estado: "confirmada" } }), {
          status: 201, headers: { "Content-Type": "application/json" },
        });
      }) as unknown as typeof fetch;

      const root = createRoot(container as unknown as Element);
      try {
        // Caso 1: disponiblesPorHora indica que solo prof-2 está libre a las 10:00
        await act(async () => {
          root.render(<QueryClientProvider client={client}><Harness disponiblesPorHora={{ "10:00": ["prof-2"] }} /></QueryClientProvider>);
        });
        await act(async () => {
          latestForm.setNombre("Ana"); latestForm.setApellido("Pérez");
          latestForm.setTelefono("+52 55 1234 5678"); latestForm.setEmail("ana@example.com");
          latestForm.setPrivacidad(true); latestForm.setCancelacion(true);
        });
        await act(async () => {
          await latestForm.handleBooking({ preventDefault() {} } as unknown as React.FormEvent<HTMLFormElement>);
        });

        expect(postedBodies).toHaveLength(1);
        expect(postedBodies[0].profesionalId).toBe("prof-2");
        expect(postedBodies[0].clientePhone).toBe("+525512345678");
        expect(latestForm.cita?.id).toBe("cita-ok");
        expect(conflicts).toBe(0);

        // Caso 2: sin disponiblesPorHora, una sola solicitud con prof-1 y prof-2 como alterno (el servidor reintenta)
        postedBodies.length = 0;
        await act(async () => {
          root.render(<QueryClientProvider client={client}><Harness disponiblesPorHora={undefined} /></QueryClientProvider>);
        });
        await act(async () => { latestForm.setCita(null); });
        await act(async () => {
          await latestForm.handleBooking({ preventDefault() {} } as unknown as React.FormEvent<HTMLFormElement>);
        });
        expect(postedBodies).toHaveLength(1);
        expect(postedBodies[0].profesionalId).toBe("prof-1");
        expect(postedBodies[0].profesionalesAlternos).toEqual(["prof-2"]);
        expect(latestForm.cita?.id).toBe("cita-ok");
        expect(conflicts).toBe(0);

        // Caso 3: todos los candidatos dan 409 -> error corregido y onSlotConflict
        postedBodies.length = 0;
        globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
          postedBodies.push(JSON.parse(String(init?.body || "{}")) as Record<string, unknown>);
          return new Response(JSON.stringify({ code: "SLOT_UNAVAILABLE", error: "Ocupado" }), {
            status: 409, headers: { "Content-Type": "application/json" },
          });
        }) as unknown as typeof fetch;
        await act(async () => { latestForm.setCita(null); });
        await act(async () => {
          await latestForm.handleBooking({ preventDefault() {} } as unknown as React.FormEvent<HTMLFormElement>);
        });
        expect(postedBodies).toHaveLength(1);
        expect(latestForm.error).toBe("Ese horario acaba de ocuparse. Por favor elige otro horario disponible.");
        expect(conflicts).toBe(1);
      } finally {
        await act(async () => { root.unmount(); });
        client.clear();
        globalThis.fetch = originalFetch;
      }
    });
  });
});
