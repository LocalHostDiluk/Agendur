import { describe, expect, it, mock, spyOn } from "bun:test";
import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as nextNavigation from "next/navigation";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { useBookingWizard } from "@/lib/hooks/use-booking-wizard";
import { useBookingForm, type UseBookingFormOptions } from "@/lib/hooks/use-booking-form";
import { useCitaManualForm } from "@/lib/hooks/use-cita-manual-form";
import { useConfiguracionForm } from "@/lib/hooks/use-configuracion-form";
import { usePersonalMutations } from "@/lib/hooks/use-personal-mutations";
import { useConfirmDialog } from "@/lib/hooks/use-confirm-dialog";
import {
  useDeleteProfesional,
  useUpdateProfesional,
} from "@/lib/hooks/use-negocio-mutations";
import { useLoginForm } from "@/lib/hooks/use-login-form";
import { useNotificacionesForm } from "@/lib/hooks/use-notificaciones-form";
import { useOnboardingForm } from "@/lib/hooks/use-onboarding-form";
import { notify } from "@/lib/utils/toast";
import type {
  Negocio,
  Profesional,
  Servicio,
  Sucursal,
  UnifiedColaborador,
} from "@/lib/types";
import type { ConfigType } from "@/lib/utils/configuracion-constants";

interface FakeNode {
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
  setAttributeNS: () => void;
  removeAttributeNS: () => void;
  hasAttribute: () => boolean;
  getAttribute: () => string | null;
}

interface DomContext {
  container: FakeNode;
  fakeDocument: { body: FakeNode };
  fakeWindow: {
    dispatchEvent: (event: { type: string; key?: string }) => boolean;
  };
  fakeLocation: {
    href: string;
    origin: string;
    search: string;
    pathname: string;
  };
  fakeLocalStorage: Storage;
}

function createFakeStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

async function withMinimalDom(fn: (ctx: DomContext) => Promise<void>) {
  const makeNode = (nodeType: number, name: string, doc: unknown): FakeNode => {
    const node: FakeNode = {
      nodeType,
      nodeName: name,
      tagName: nodeType === 1 ? name : undefined,
      childNodes: [],
      parentNode: null,
      ownerDocument: doc,
      style: {},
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
      setAttributeNS() {},
      removeAttributeNS() {},
      hasAttribute: () => false,
      getAttribute: () => null,
    };
    return node;
  };

  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const addWindowListener = (type: string, cb: (event: unknown) => void) => {
    const set = listeners.get(type) ?? new Set<(event: unknown) => void>();
    set.add(cb);
    listeners.set(type, set);
  };
  const removeWindowListener = (type: string, cb: (event: unknown) => void) => {
    listeners.get(type)?.delete(cb);
  };
  const dispatchWindowEvent = (event: { type: string; key?: string }) => {
    const set = listeners.get(event.type);
    if (!set) return true;
    for (const cb of Array.from(set)) cb(event);
    return true;
  };

  const docObj: Record<string, unknown> = {
    nodeType: 9,
    defaultView: globalThis,
    activeElement: null,
    createElement: (tag: string) => makeNode(1, tag.toUpperCase(), docObj),
    createElementNS: (_ns: string, tag: string) => makeNode(1, tag.toUpperCase(), docObj),
    createTextNode: (t: string) =>
      Object.assign(makeNode(3, "#text", docObj), { nodeValue: t, textContent: t, data: t }),
    createComment: (t: string) =>
      Object.assign(makeNode(8, "#comment", docObj), { nodeValue: t, data: t }),
    addEventListener() {},
    removeEventListener() {},
  };
  const bodyNode = makeNode(1, "BODY", docObj);
  bodyNode.style.overflow = "auto";
  docObj.body = bodyNode;

  const fakeLocation = {
    href: "https://agendur.test/",
    origin: "https://agendur.test",
    search: "",
    pathname: "/",
  };
  const fakeLocalStorage = createFakeStorage();
  const fakeMatchMedia = () => ({
    matches: true,
    media: "(prefers-reduced-motion: reduce)",
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  });

  const fakeWindow = Object.assign(Object.create(globalThis), {
    location: fakeLocation,
    localStorage: fakeLocalStorage,
    matchMedia: fakeMatchMedia,
    addEventListener: addWindowListener,
    removeEventListener: removeWindowListener,
    dispatchEvent: dispatchWindowEvent,
  });

  class FakeHTMLElement {}
  function FakeHTMLIFrameElement() {}

  const g = globalThis as unknown as Record<string, unknown>;
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;

  const prev = {
    document: g.document,
    window: g.window,
    fetch: g.fetch,
    localStorage: g.localStorage,
    navigator: g.navigator,
    HTMLElement: g.HTMLElement,
    HTMLIFrameElement: g.HTMLIFrameElement,
    location: g.location,
    matchMedia: g.matchMedia,
    IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    setTimeout: g.setTimeout,
    clearTimeout: g.clearTimeout,
    setInterval: g.setInterval,
    clearInterval: g.clearInterval,
  };

  const pendingTimeouts = new Set<ReturnType<typeof setTimeout>>();
  const pendingIntervals = new Set<ReturnType<typeof setInterval>>();

  g.document = docObj;
  g.window = fakeWindow;
  g.location = fakeLocation;
  g.localStorage = fakeLocalStorage;
  g.navigator = { userAgent: "agendur-bun-test", language: "es-MX" };
  g.HTMLElement = FakeHTMLElement;
  g.HTMLIFrameElement = FakeHTMLIFrameElement;
  g.matchMedia = fakeMatchMedia;
  g.IS_REACT_ACT_ENVIRONMENT = true;
  g.setTimeout = ((handler: (...args: unknown[]) => void, timeout?: number, ...args: unknown[]) => {
    const timerRef: { id?: ReturnType<typeof setTimeout> } = {};
    const wrappedHandler =
      typeof handler === "function"
        ? (...cbArgs: unknown[]) => {
            if (timerRef.id !== undefined) pendingTimeouts.delete(timerRef.id);
            handler(...cbArgs);
          }
        : handler;
    const id = originalSetTimeout(wrappedHandler, timeout, ...args);
    timerRef.id = id;
    pendingTimeouts.add(id);
    return id;
  }) as typeof setTimeout;
  g.clearTimeout = ((id?: ReturnType<typeof setTimeout>) => {
    if (id !== undefined) pendingTimeouts.delete(id);
    originalClearTimeout(id);
  }) as typeof clearTimeout;
  g.setInterval = ((handler: (...args: unknown[]) => void, timeout?: number, ...args: unknown[]) => {
    const id = originalSetInterval(handler, timeout, ...args);
    pendingIntervals.add(id);
    return id;
  }) as typeof setInterval;
  g.clearInterval = ((id?: ReturnType<typeof setInterval>) => {
    if (id !== undefined) pendingIntervals.delete(id);
    originalClearInterval(id);
  }) as typeof clearInterval;

  try {
    await fn({
      container: makeNode(1, "DIV", docObj),
      fakeDocument: { body: bodyNode },
      fakeWindow: { dispatchEvent: dispatchWindowEvent },
      fakeLocation,
      fakeLocalStorage,
    });
  } finally {
    try {
      await new Promise<void>((resolve) => originalSetTimeout(resolve, 25));
    } finally {
      for (const id of pendingTimeouts) {
        originalClearTimeout(id);
      }
      pendingTimeouts.clear();
      for (const id of pendingIntervals) {
        originalClearInterval(id);
      }
      pendingIntervals.clear();
      for (const [key, value] of Object.entries(prev)) {
        if (value === undefined) delete g[key];
        else g[key] = value;
      }
    }
  }
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function createMockRouter() {
  const push = mock((href: string) => {
    void href;
  });
  const replace = mock((href: string) => {
    void href;
  });
  const refresh = mock(() => {});
  const prefetch = mock(() => {});
  const back = mock(() => {});
  const forward = mock(() => {});
  const instance = {
    push,
    replace,
    refresh,
    prefetch,
    back,
    forward,
    bfcacheId: "test-bfcache",
  } as unknown as AppRouterInstance;
  return { instance, push, replace, refresh };
}

async function mountHook<TResult, TProps = undefined>(
  container: FakeNode,
  useHook: (props: TProps) => TResult,
  initialProps: TProps,
  options?: { client?: QueryClient; withRouter?: boolean },
) {
  const client = options?.client ?? createTestQueryClient();
  const router = createMockRouter();
  const routerSpy = options?.withRouter
    ? spyOn(nextNavigation, "useRouter").mockReturnValue(router.instance)
    : null;

  let latest!: TResult;
  function Harness({ hookProps }: { hookProps: TProps }) {
    latest = useHook(hookProps);
    return null;
  }

  const root = createRoot(container as unknown as Element);

  const renderWithProps = async (props: TProps) => {
    await act(async () => {
      root.render(
        <AppRouterContext.Provider value={router.instance}>
          <QueryClientProvider client={client}>
            <Harness hookProps={props} />
          </QueryClientProvider>
        </AppRouterContext.Provider>,
      );
    });
  };

  try {
    await renderWithProps(initialProps);
  } catch (err) {
    try {
      await act(async () => {
        root.unmount();
      });
    } finally {
      client.clear();
      routerSpy?.mockRestore();
    }
    throw err;
  }

  return {
    getCurrent: () => latest,
    client,
    router,
    rerender: renderWithProps,
    unmount: async () => {
      try {
        await client.cancelQueries();
        await act(async () => {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          root.unmount();
        });
        await client.cancelQueries();
        client.clear();
        await act(async () => {
          await new Promise<void>((resolve) => setTimeout(resolve, 25));
        });
      } finally {
        client.clear();
        routerSpy?.mockRestore();
      }
    },
  };
}

function silenceNotifySpies() {
  const success = spyOn(notify, "success").mockImplementation(() => "");
  const error = spyOn(notify, "error").mockImplementation(() => "");
  const warning = spyOn(notify, "warning").mockImplementation(() => "");
  const info = spyOn(notify, "info").mockImplementation(() => "");
  return {
    success,
    error,
    warning,
    info,
    restoreAll() {
      success.mockRestore();
      error.mockRestore();
      warning.mockRestore();
      info.mockRestore();
    },
  };
}

const BASE_NEGOCIO: Negocio = {
  id: "neg-1",
  owner_id: "usr-1",
  nombre_comercial: "Estudio Agendur",
  slug: "estudio-agendur",
  logo_url: null,
  giro_comercial: "Barbería",
  moneda_principal: "MXN",
  zona_horaria: "America/Monterrey",
  porcentaje_anticipo_default: 0,
  telefono_cliente_requerido: true,
  email_cliente_requerido: true,
  notas_cliente_habilitadas: true,
  politica_cancelacion: "Cancelación con 24 horas de anticipación.",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const BASE_SUCURSAL: Sucursal = {
  id: "suc-1",
  nombre: "Sucursal Centro",
  es_matriz: true,
  direccion: "Av. Hidalgo 100",
  ciudad: "Monterrey",
  telefono: "+528112345678",
  zona_horaria: "America/Monterrey",
  activa: true,
};

const BASE_SERVICIO: Servicio = {
  id: "srv-1",
  nombre: "Corte Clásico",
  duracion_minutos: 30,
  precio: 300,
  activo: true,
};

const BASE_CONFIG: ConfigType = {
  id: "neg-1",
  nombreNegocio: "Estudio Agendur",
  slug: "estudio-agendur",
  logoUrl: null,
  giroComercial: "Barbería",
  monedaPrincipal: "MXN",
  pais: "MX",
  zonaHoraria: "America/Mexico_City",
  telefonoClienteRequerido: true,
  emailClienteRequerido: true,
  notasClienteHabilitadas: true,
  politicaCancelacion: "Cancelación con 24h",
  porcentajeAnticipo: 20,
  cobroAnticipoObligatorio: true,
};

describe("Hooks críticos de Agendur (INC-14)", () => {
  // ==========================================================================
  // 1. useBookingWizard
  // ==========================================================================
  describe("1. useBookingWizard (lib/hooks/use-booking-wizard.ts)", () => {
    it("inicia en 'fecha' cuando isMultiBranch=false y en 'sucursal' cuando isMultiBranch=true", async () => {
      await withMinimalDom(async ({ container }) => {
        const single = await mountHook(container, useBookingWizard, { isMultiBranch: false });
        try {
          expect(single.getCurrent().activeStepKey).toBe("fecha");
          expect(single.getCurrent().currentStepIndex).toBe(0);
          expect(single.getCurrent().currentStepTitle).toBe("Elige el día");
          expect(single.getCurrent().stepsList.map((s) => s.key)).toEqual([
            "fecha",
            "servicio",
            "hora",
            "datos",
          ]);
          expect(single.getCurrent().canAdvance).toBe(false);
        } finally {
          await single.unmount();
        }

        const multi = await mountHook(container, useBookingWizard, { isMultiBranch: true });
        try {
          expect(multi.getCurrent().activeStepKey).toBe("sucursal");
          expect(multi.getCurrent().currentStepIndex).toBe(0);
          expect(multi.getCurrent().currentStepTitle).toBe("¿En qué sucursal?");
          expect(multi.getCurrent().stepsList.map((s) => s.key)).toEqual([
            "sucursal",
            "fecha",
            "servicio",
            "hora",
            "datos",
          ]);
          expect(multi.getCurrent().canAdvance).toBe(false);
        } finally {
          await multi.unmount();
        }
      });
    });

    it("controla transiciones handleNextStep, handlePrevStep y handleGoToStep con validación", async () => {
      await withMinimalDom(async ({ container }) => {
        const mounted = await mountHook(container, useBookingWizard, { isMultiBranch: true });
        try {
          // Bloqueado sin sucursal seleccionada
          await act(async () => {
            mounted.getCurrent().handleNextStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("sucursal");

          // Avanza sucursal -> fecha -> servicio -> hora -> datos
          await act(async () => {
            mounted.getCurrent().handleSelectSucursal("suc-1");
          });
          expect(mounted.getCurrent().canAdvance).toBe(true);
          await act(async () => {
            mounted.getCurrent().handleNextStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("fecha");

          await act(async () => {
            mounted.getCurrent().handleSelectFecha("2098-05-10");
          });
          await act(async () => {
            mounted.getCurrent().handleNextStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("servicio");

          await act(async () => {
            mounted.getCurrent().handleSelectServicio("srv-1");
          });
          await act(async () => {
            mounted.getCurrent().handleNextStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("hora");

          await act(async () => {
            mounted.getCurrent().setHora("10:00");
          });
          await act(async () => {
            mounted.getCurrent().handleNextStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("datos");

          // No avanza más allá del último paso
          await act(async () => {
            mounted.getCurrent().handleNextStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("datos");

          // Retrocede con handlePrevStep y handleGoToStep
          await act(async () => {
            mounted.getCurrent().handlePrevStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("hora");

          await act(async () => {
            mounted.getCurrent().handleGoToStep("fecha");
          });
          expect(mounted.getCurrent().activeStepKey).toBe("fecha");

          // Ignora salto hacia adelante
          await act(async () => {
            mounted.getCurrent().handleGoToStep("datos");
          });
          expect(mounted.getCurrent().activeStepKey).toBe("fecha");

          await act(async () => {
            mounted.getCurrent().handlePrevStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("sucursal");

          // No retrocede por debajo de 0
          await act(async () => {
            mounted.getCurrent().handlePrevStep();
          });
          expect(mounted.getCurrent().activeStepKey).toBe("sucursal");
        } finally {
          await mounted.unmount();
        }
      });
    });

    it("resetea servicioId/hora y muestra aviso al cambiar sucursal o fecha", async () => {
      await withMinimalDom(async ({ container }) => {
        const mounted = await mountHook(container, useBookingWizard, { isMultiBranch: true });
        try {
          await act(async () => {
            mounted.getCurrent().handleSelectSucursal("suc-1");
            mounted.getCurrent().handleSelectFecha("2098-05-10");
            mounted.getCurrent().handleSelectServicio("srv-1");
            mounted.getCurrent().setHora("11:00");
          });
          expect(mounted.getCurrent().notice).toBe("");

          // Seleccionar la misma sucursal no resetea ni emite aviso
          await act(async () => {
            mounted.getCurrent().handleSelectSucursal("suc-1");
          });
          expect(mounted.getCurrent().servicioId).toBe("srv-1");
          expect(mounted.getCurrent().hora).toBe("11:00");
          expect(mounted.getCurrent().notice).toBe("");

          // Cambiar sucursal limpia servicioId, hora y muestra aviso
          await act(async () => {
            mounted.getCurrent().handleSelectSucursal("suc-2");
          });
          expect(mounted.getCurrent().selectedSucursalId).toBe("suc-2");
          expect(mounted.getCurrent().servicioId).toBe("");
          expect(mounted.getCurrent().hora).toBe("");
          expect(mounted.getCurrent().notice).toBe("Actualizamos los horarios disponibles.");

          // Volver a llenar servicio/hora y cambiar fecha
          await act(async () => {
            mounted.getCurrent().setNotice("");
            mounted.getCurrent().handleSelectServicio("srv-2");
            mounted.getCurrent().setHora("12:30");
          });
          await act(async () => {
            mounted.getCurrent().handleSelectFecha("2098-05-11");
          });
          expect(mounted.getCurrent().fecha).toBe("2098-05-11");
          expect(mounted.getCurrent().servicioId).toBe("");
          expect(mounted.getCurrent().hora).toBe("");
          expect(mounted.getCurrent().notice).toBe("Actualizamos los horarios disponibles.");
        } finally {
          await mounted.unmount();
        }
      });
    });
  });

  // ==========================================================================
  // 2. useBookingForm
  // ==========================================================================
  describe("2. useBookingForm (lib/hooks/use-booking-form.ts)", () => {
    it("valida isDatosValid según email_cliente_requerido, telefono_cliente_requerido, privacidad y politica_cancelacion", async () => {
      await withMinimalDom(async ({ container }) => {
        const mounted = await mountHook(container, useBookingForm, {
          negocio: BASE_NEGOCIO,
          sucursalActiva: BASE_SUCURSAL,
          servicioActivo: BASE_SERVICIO,
          profesionalesDisponibles: [{ id: "prof-1" }],
          fecha: "2098-05-10",
          horaDisponible: "10:00",
        });

        try {
          expect(mounted.getCurrent().isDatosValid).toBe(false);

          await act(async () => {
            mounted.getCurrent().setNombre("María");
            mounted.getCurrent().setApellido("López");
            mounted.getCurrent().setPrivacidad(true);
            mounted.getCurrent().setCancelacion(false);
            mounted.getCurrent().setEmail("");
            mounted.getCurrent().setTelefono(" - () ");
          });
          expect(mounted.getCurrent().isDatosValid).toBe(false);

          // Completa email, teléfono y cancelación
          await act(async () => {
            mounted.getCurrent().setEmail("maria@example.com");
            mounted.getCurrent().setTelefono("+52 81 1111 2222");
            mounted.getCurrent().setCancelacion(true);
          });
          expect(mounted.getCurrent().isDatosValid).toBe(true);

          // Si falta política de cancelación cuando negocio.politica_cancelacion tiene texto -> inválido
          await act(async () => {
            mounted.getCurrent().setCancelacion(false);
          });
          expect(mounted.getCurrent().isDatosValid).toBe(false);

          // Cuando el negocio no requiere email, teléfono ni política de cancelación -> válido
          await mounted.rerender({
            negocio: {
              ...BASE_NEGOCIO,
              email_cliente_requerido: false,
              telefono_cliente_requerido: false,
              politica_cancelacion: null,
            },
            sucursalActiva: BASE_SUCURSAL,
            servicioActivo: BASE_SERVICIO,
            profesionalesDisponibles: [{ id: "prof-1" }],
            fecha: "2098-05-10",
            horaDisponible: "10:00",
          });
          await act(async () => {
            mounted.getCurrent().setEmail("");
            mounted.getCurrent().setTelefono("");
          });
          expect(mounted.getCurrent().isDatosValid).toBe(true);
        } finally {
          await mounted.unmount();
        }
      });
    });

    it("selecciona profesional vía disponiblesPorHora, normaliza E.164, maneja 409 fallback y dispara onSlotConflict", async () => {
      await withMinimalDom(async ({ container }) => {
        const postedBodies: Array<Record<string, unknown>> = [];
        let mode: "success" | "partial-409" | "all-409" | "server-500" = "success";

        globalThis.fetch = mock((_url: string | URL | Request, init?: RequestInit) => {
          const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          postedBodies.push(body);
          // El servidor prueba los alternos con un solo token de Turnstile (simulado aquí).
          if (mode === "partial-409" && body.profesionalId === "prof-1" && !(body.profesionalesAlternos as string[] | undefined)?.length) {
            return Promise.resolve(
              new Response(JSON.stringify({ code: "SLOT_UNAVAILABLE", error: "Ocupado" }), {
                status: 409,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          if (mode === "all-409") {
            return Promise.resolve(
              new Response(JSON.stringify({ code: "SLOT_UNAVAILABLE", error: "Ocupado" }), {
                status: 409,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          if (mode === "server-500") {
            return Promise.resolve(
              new Response(JSON.stringify({ error: "Error interno de reservas" }), {
                status: 500,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.resolve(
            new Response(
              JSON.stringify({
                cita: { id: "cita-100", fecha: "2098-05-10", hora_inicio: "10:00:00", estado: "confirmada" },
              }),
              { status: 201, headers: { "Content-Type": "application/json" } },
            ),
          );
        }) as unknown as typeof fetch;

        let conflicts = 0;
        const mounted = await mountHook<ReturnType<typeof useBookingForm>, UseBookingFormOptions>(
          container,
          useBookingForm,
          {
            negocio: BASE_NEGOCIO,
            sucursalActiva: BASE_SUCURSAL,
            servicioActivo: BASE_SERVICIO,
            profesionalesDisponibles: [{ id: "prof-1" }, { id: "prof-2" }],
            disponiblesPorHora: { "10:00": ["prof-2"] },
            fecha: "2098-05-10",
            horaDisponible: "10:00",
            onSlotConflict: () => {
              conflicts += 1;
            },
          },
        );

        try {
          await act(async () => {
            mounted.getCurrent().setNombre("Luis");
            mounted.getCurrent().setApellido("García");
            mounted.getCurrent().setTelefono("+52 (55) 1234-5678");
            mounted.getCurrent().setEmail("luis@example.com");
            mounted.getCurrent().setNotas("Corte bajo");
            mounted.getCurrent().setPrivacidad(true);
            mounted.getCurrent().setCancelacion(true);
          });

          // Caso 1: disponiblesPorHora selecciona solo a prof-2 y normaliza teléfono E.164
          await act(async () => {
            await mounted.getCurrent().handleBooking({
              preventDefault() {},
            } as unknown as React.FormEvent<HTMLFormElement>);
          });
          expect(postedBodies).toHaveLength(1);
          expect(postedBodies[0].profesionalId).toBe("prof-2");
          expect(postedBodies[0].clientePhone).toBe("+525512345678");
          expect(postedBodies[0].notasCliente).toBe("Corte bajo");
          expect(mounted.getCurrent().cita?.id).toBe("cita-100");
          expect(conflicts).toBe(0);

          // Caso 2: sin disponiblesPorHora, una sola solicitud con prof-1 y prof-2 como alterno
          postedBodies.length = 0;
          mode = "partial-409";
          await mounted.rerender({
            negocio: BASE_NEGOCIO,
            sucursalActiva: BASE_SUCURSAL,
            servicioActivo: BASE_SERVICIO,
            profesionalesDisponibles: [{ id: "prof-1" }, { id: "prof-2" }],
            disponiblesPorHora: undefined,
            fecha: "2098-05-10",
            horaDisponible: "10:00",
            onSlotConflict: () => {
              conflicts += 1;
            },
          });
          await act(async () => {
            mounted.getCurrent().setCita(null);
          });
          await act(async () => {
            await mounted.getCurrent().handleBooking({
              preventDefault() {},
            } as unknown as React.FormEvent<HTMLFormElement>);
          });
          expect(postedBodies).toHaveLength(1);
          expect(postedBodies[0].profesionalId).toBe("prof-1");
          expect(postedBodies[0].profesionalesAlternos).toEqual(["prof-2"]);
          expect(mounted.getCurrent().cita?.id).toBe("cita-100");
          expect(conflicts).toBe(0);

          // Caso 3: todos los candidatos dan 409 -> error y onSlotConflict
          postedBodies.length = 0;
          mode = "all-409";
          await act(async () => {
            mounted.getCurrent().setCita(null);
          });
          await act(async () => {
            await mounted.getCurrent().handleBooking({
              preventDefault() {},
            } as unknown as React.FormEvent<HTMLFormElement>);
          });
          expect(postedBodies).toHaveLength(1);
          expect(mounted.getCurrent().error).toBe(
            "Ese horario acaba de ocuparse. Por favor elige otro horario disponible.",
          );
          expect(conflicts).toBe(1);

          // Caso 4: error 500 detiene al primer intento sin llamar onSlotConflict
          postedBodies.length = 0;
          mode = "server-500";
          await act(async () => {
            await mounted.getCurrent().handleBooking({
              preventDefault() {},
            } as unknown as React.FormEvent<HTMLFormElement>);
          });
          expect(postedBodies).toHaveLength(1);
          expect(mounted.getCurrent().error).toBe("Error interno de reservas");
          expect(conflicts).toBe(1);

          // Caso 5: hora vacía en disponiblesPorHora con profesionalesDisponibles dispara onSlotConflict sin fetch
          postedBodies.length = 0;
          await mounted.rerender({
            negocio: BASE_NEGOCIO,
            sucursalActiva: BASE_SUCURSAL,
            servicioActivo: BASE_SERVICIO,
            profesionalesDisponibles: [{ id: "prof-1" }],
            disponiblesPorHora: { "10:00": [] },
            fecha: "2098-05-10",
            horaDisponible: "10:00",
            onSlotConflict: () => {
              conflicts += 1;
            },
          });
          await act(async () => {
            await mounted.getCurrent().handleBooking({
              preventDefault() {},
            } as unknown as React.FormEvent<HTMLFormElement>);
          });
          expect(postedBodies).toHaveLength(0);
          expect(conflicts).toBe(2);
          expect(mounted.getCurrent().error).toBe(
            "Ese horario acaba de ocuparse. Por favor elige otro horario disponible.",
          );

          // Caso 6: sin profesionalesDisponibles muestra mensaje específico sin onSlotConflict
          await mounted.rerender({
            negocio: BASE_NEGOCIO,
            sucursalActiva: BASE_SUCURSAL,
            servicioActivo: BASE_SERVICIO,
            profesionalesDisponibles: [],
            fecha: "2098-05-10",
            horaDisponible: "10:00",
            onSlotConflict: () => {
              conflicts += 1;
            },
          });
          await act(async () => {
            await mounted.getCurrent().handleBooking({
              preventDefault() {},
            } as unknown as React.FormEvent<HTMLFormElement>);
          });
          expect(postedBodies).toHaveLength(0);
          expect(conflicts).toBe(2);
          expect(mounted.getCurrent().error).toBe(
            "No hay personal disponible para este servicio en esta fecha.",
          );

          // Caso 7: contexto incompleto bloquea sin fetch
          await mounted.rerender({
            negocio: BASE_NEGOCIO,
            sucursalActiva: undefined,
            servicioActivo: BASE_SERVICIO,
            profesionalesDisponibles: [{ id: "prof-1" }],
            fecha: "2098-05-10",
            horaDisponible: "10:00",
          });
          await act(async () => {
            await mounted.getCurrent().handleBooking({
              preventDefault() {},
            } as unknown as React.FormEvent<HTMLFormElement>);
          });
          expect(postedBodies).toHaveLength(0);
          expect(mounted.getCurrent().error).toBe(
            "Por favor completa todos los pasos de la cita antes de confirmar.",
          );
        } finally {
          await mounted.unmount();
        }
      });
    });
  });

  // ==========================================================================
  // 3. useCitaManualForm
  // ==========================================================================
  describe("3. useCitaManualForm (lib/hooks/use-cita-manual-form.ts)", () => {
    it("inicializa sucursalId, servicioId, profesionalId elegible y fecha en zona horaria del negocio", async () => {
      const RealDate = globalThis.Date;
      class FixedDate extends RealDate {
        constructor(value?: string | number | Date, ...rest: number[]) {
          if (value === undefined) super("2026-09-13T05:30:00.000Z");
          else if (rest.length === 0) super(value);
          else super(Number(value), rest[0] ?? 0, rest[1] ?? 1, rest[2] ?? 0, rest[3] ?? 0, rest[4] ?? 0, rest[5] ?? 0);
        }
        static now() {
          return RealDate.parse("2026-09-13T05:30:00.000Z");
        }
      }

      await withMinimalDom(async ({ container, fakeDocument, fakeWindow }) => {
        globalThis.Date = FixedDate as DateConstructor;
        try {
          globalThis.fetch = mock(() =>
            Promise.resolve(
              new Response(JSON.stringify({ horarios: ["11:00", "11:30"] }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            ),
          ) as unknown as typeof fetch;

          const client = createTestQueryClient();
          client.setQueryData(["auth", "me"], {
            negocio: { ...BASE_NEGOCIO, zona_horaria: "America/Monterrey" },
          });
          client.setQueryData(["cliente", "catalogo", BASE_NEGOCIO.slug], {
            data: { negocio: BASE_NEGOCIO, sucursales: [], servicios: [], profesionales: [] },
          });
          const profs: Array<Profesional & { serviciosIds: string[] }> = [
            {
              id: "prof-inactivo",
              nombre: "Inactivo",
              sucursal_id: "suc-matriz",
              activo: false,
              serviciosIds: ["srv-activo"],
            },
            {
              id: "prof-otra-sede",
              nombre: "Otra",
              sucursal_id: "suc-sec",
              activo: true,
              serviciosIds: ["srv-activo"],
            },
            {
              id: "prof-elegible",
              nombre: "Carlos",
              apellido: "Méndez",
              sucursal_id: "suc-matriz",
              activo: true,
              serviciosIds: ["srv-activo"],
            },
          ];
          client.setQueryData(["negocio", "profesionales", { sucursalId: "suc-matriz", activo: true }], {
            profesionales: profs,
          });
          client.setQueryData(["cliente", "disponibilidad", "suc-matriz", "srv-activo", "2026-09-12", "prof-elegible"], {
            horarios: ["11:00", "11:30"],
          });

          let closedCount = 0;
          const mounted = await mountHook(
            container,
            useCitaManualForm,
            {
              isOpen: true,
              onClose: () => {
                closedCount += 1;
              },
              sucursales: [
                { ...BASE_SUCURSAL, id: "suc-sec", es_matriz: false, activa: true },
                { ...BASE_SUCURSAL, id: "suc-matriz", es_matriz: true, activa: true },
              ],
              servicios: [
                { ...BASE_SERVICIO, id: "srv-off", activo: false },
                { ...BASE_SERVICIO, id: "srv-activo", activo: true },
              ],
            },
            { client },
          );

          try {
            expect(mounted.getCurrent().sucursalId).toBe("suc-matriz");
            expect(mounted.getCurrent().servicioId).toBe("srv-activo");
            expect(mounted.getCurrent().profesionales.map((p) => p.id)).toEqual(["prof-elegible"]);
            expect(mounted.getCurrent().profesionalId).toBe("prof-elegible");
            expect(mounted.getCurrent().fecha).toBe("2026-09-12");
            expect(mounted.getCurrent().horariosDisponibles).toEqual(["11:00", "11:30"]);
            expect(mounted.getCurrent().hora).toBe("11:00");
            expect(fakeDocument.body.style.overflow).toBe("hidden");

            await act(async () => {
              fakeWindow.dispatchEvent({ type: "keydown", key: "Escape" });
            });
            expect(closedCount).toBe(1);
          } finally {
            await mounted.unmount();
            expect(fakeDocument.body.style.overflow).toBe("auto");
          }
        } finally {
          globalThis.Date = RealDate;
        }
      });
    });

    it("bloquea envío si faltan campos o profesional, y envía POST /api/negocio/citas sin UUID nulo", async () => {
      await withMinimalDom(async ({ container }) => {
        const spies = silenceNotifySpies();
        const postCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
        let shouldFailPost = false;

        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          const method = init?.method ?? "GET";
          if (method === "POST" && String(url) === "/api/negocio/citas") {
            const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
            postCalls.push({ url: String(url), body });
            if (shouldFailPost) {
              return Promise.resolve(
                new Response(JSON.stringify({ error: "Horario no disponible" }), {
                  status: 409,
                  headers: { "Content-Type": "application/json" },
                }),
              );
            }
            return Promise.resolve(
              new Response(JSON.stringify({ cita: { id: "cita-man-1", fecha: "2098-06-01", estado: "confirmada" } }), {
                status: 201,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify({ horarios: ["09:00", "10:00"], profesionales: [] }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const client = createTestQueryClient();
        const invalidateSpy = spyOn(client, "invalidateQueries");
        client.setQueryData(["auth", "me"], { negocio: BASE_NEGOCIO });
        client.setQueryData(["negocio", "profesionales", { sucursalId: "suc-1", activo: true }], {
          profesionales: [],
        });
        client.setQueryData(["cliente", "disponibilidad", "suc-1", "srv-1", "2098-06-01", undefined], {
          horarios: ["09:00", "10:00"],
        });

        let successCount = 0;
        let closeCount = 0;
        const mounted = await mountHook(
          container,
          useCitaManualForm,
          {
            isOpen: true,
            initialFecha: "2098-06-01",
            onClose: () => {
              closeCount += 1;
            },
            onSuccess: () => {
              successCount += 1;
            },
            sucursales: [BASE_SUCURSAL],
            servicios: [BASE_SERVICIO],
          },
          { client },
        );

        try {
          // 1. Sin profesional elegible -> bloqueado sin usar UUID nulo
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(postCalls).toHaveLength(0);
          expect(spies.warning).toHaveBeenCalledWith(
            "Sin profesional disponible",
            "Selecciona un profesional con horario activo para este servicio.",
          );

          // 2. Con profesional elegible pero faltan datos del cliente -> bloqueado
          client.setQueryData(["negocio", "profesionales", { sucursalId: "suc-1", activo: true }], {
            profesionales: [
              { id: "prof-real-1", nombre: "Sofía", sucursal_id: "suc-1", activo: true, serviciosIds: ["srv-1"] },
            ],
          });
          await mounted.rerender({
            isOpen: true,
            initialFecha: "2098-06-01",
            onClose: () => {
              closeCount += 1;
            },
            onSuccess: () => {
              successCount += 1;
            },
            sucursales: [BASE_SUCURSAL],
            servicios: [BASE_SERVICIO],
          });

          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(postCalls).toHaveLength(0);
          expect(spies.warning).toHaveBeenCalledWith(
            "Campos incompletos",
            "Por favor completa todos los campos requeridos para agendar.",
          );

          // 3. Error del servidor mantiene datos y no cierra modal
          shouldFailPost = true;
          await act(async () => {
            mounted.getCurrent().setClienteNombre("Pedro");
            mounted.getCurrent().setClienteApellido("Ruiz");
            mounted.getCurrent().setClientePhone("+52 55 1234 5678");
          });
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(postCalls).toHaveLength(1);
          expect(spies.error).toHaveBeenCalled();
          expect(closeCount).toBe(0);
          expect(mounted.getCurrent().clienteNombre).toBe("Pedro");

          // 4. Envío exitoso invalida ["negocio", "citas"], nunca usa UUID nulo y resetea
          postCalls.length = 0;
          shouldFailPost = false;
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(postCalls).toHaveLength(1);
          expect(postCalls[0].body.profesionalId).toBe("prof-real-1");
          expect(postCalls[0].body.profesionalId).not.toBe("00000000-0000-0000-0000-000000000000");
          expect(postCalls[0].body.clientePhone).toBe("+525512345678");
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "citas"] });
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["cliente", "disponibilidad"] });
          expect(spies.success).toHaveBeenCalled();
          expect(successCount).toBe(1);
          expect(closeCount).toBe(1);
          expect(mounted.getCurrent().clienteNombre).toBe("");
        } finally {
          invalidateSpy.mockRestore();
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });
  });

  // ==========================================================================
  // 4. useConfiguracionForm
  // ==========================================================================
  describe("4. useConfiguracionForm (lib/hooks/use-configuracion-form.ts)", () => {
    it("sincroniza pestaña por ?tab= en useConfiguracionForm y aísla plantillas por evento/canal en useNotificacionesForm", async () => {
      await withMinimalDom(async ({ container, fakeLocation }) => {
        fakeLocation.search = "?tab=plan";
        const cfgMounted = await mountHook(
          container,
          ({ cfg, tab }: { cfg: ConfigType; tab: "perfil" }) => useConfiguracionForm(cfg, tab),
          { cfg: BASE_CONFIG, tab: "perfil" },
        );

        try {
          expect(cfgMounted.getCurrent().activeTab).toBe("suscripcion");
        } finally {
          await cfgMounted.unmount();
        }

        const notifMounted = await mountHook(container, () => useNotificacionesForm(false), undefined);
        try {
          const recWaInicial = notifMounted.getCurrent().config.plantillas.recordatorio.whatsapp;
          const recSmsInicial = notifMounted.getCurrent().config.plantillas.recordatorio.sms;

          await act(async () => {
            notifMounted.getCurrent().setEventoActivo("confirmacion");
            notifMounted.getCurrent().setCanalActivo("whatsapp");
          });
          await act(async () => {
            notifMounted.getCurrent().setBodyActual("Confirmación WA personalizada");
            notifMounted.getCurrent().setCanalActivo("sms");
          });
          await act(async () => {
            notifMounted.getCurrent().insertVariable("{cliente}");
            notifMounted.getCurrent().setEventoActivo("cancelacion");
          });
          expect(notifMounted.getCurrent().bodyActual).not.toBe("Confirmación WA personalizada");

          await act(async () => {
            notifMounted.getCurrent().setEventoActivo("recordatorio");
          });
          expect(notifMounted.getCurrent().config.plantillas.recordatorio.whatsapp).toBe(recWaInicial);
          expect(notifMounted.getCurrent().config.plantillas.recordatorio.sms).toBe(recSmsInicial);

          await act(async () => {
            notifMounted.getCurrent().setEventoActivo("confirmacion");
          });
          expect(notifMounted.getCurrent().config.plantillas.confirmacion.whatsapp).toBe(
            "Confirmación WA personalizada",
          );
          expect(notifMounted.getCurrent().config.plantillas.confirmacion.sms).toContain("{cliente}");
        } finally {
          await notifMounted.unmount();
        }
      });
    });

    it("valida isFormValid y envía payload limpio a PUT /api/negocio/configuracion", async () => {
      await withMinimalDom(async ({ container }) => {
        const spies = silenceNotifySpies();
        const putCalls: Array<{ url: string; method: string; body: Record<string, unknown> }> = [];
        let failPut = false;

        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          const method = init?.method ?? "GET";
          if (method === "PUT") {
            const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
            putCalls.push({ url: String(url), method, body });
            if (failPut) {
              return Promise.resolve(
                new Response(JSON.stringify({ error: "Fallo al guardar configuración" }), {
                  status: 500,
                  headers: { "Content-Type": "application/json" },
                }),
              );
            }
          }
          return Promise.resolve(
            new Response(JSON.stringify({ configuracion: BASE_CONFIG }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const client = createTestQueryClient();
        const invalidateSpy = spyOn(client, "invalidateQueries");
        const mounted = await mountHook(
          container,
          (cfg: ConfigType) => useConfiguracionForm(cfg, "perfil"),
          BASE_CONFIG,
          { client },
        );

        try {
          expect(mounted.getCurrent().isFormValid).toBe(true);

          // Nombre vacío -> inválido y bloquea PUT
          await act(async () => {
            mounted.getCurrent().setNombreNegocio("   ");
          });
          expect(mounted.getCurrent().isFormValid).toBe(false);
          await act(async () => {
            await mounted.getCurrent().handleSave({ preventDefault() {} } as React.FormEvent);
          });
          expect(putCalls).toHaveLength(0);
          expect(spies.error).toHaveBeenCalledWith("El nombre del negocio no puede estar vacío.");

          // Sin ningún medio de contacto -> inválido y bloquea PUT
          await act(async () => {
            mounted.getCurrent().setNombreNegocio("  Estudio Agendur VIP  ");
            mounted.getCurrent().setTelefonoRequerido(false);
            mounted.getCurrent().setEmailRequerido(false);
          });
          expect(mounted.getCurrent().hasContactMethod).toBe(false);
          expect(mounted.getCurrent().isFormValid).toBe(false);
          await act(async () => {
            await mounted.getCurrent().handleSave();
          });
          expect(putCalls).toHaveLength(0);
          expect(spies.error).toHaveBeenCalledWith(
            "Debes mantener al menos un medio de contacto (teléfono o correo).",
          );

          // Datos válidos -> envía payload limpio y normalizado
          await act(async () => {
            mounted.getCurrent().setEmailRequerido(true);
            mounted.getCurrent().setGiroComercial("  Spa y Barbería  ");
            mounted.getCurrent().setLogoUrl("   ");
            mounted.getCurrent().setPoliticaCancelacion("   ");
            mounted.getCurrent().setCobroAnticipo(false);
          });
          expect(mounted.getCurrent().isFormValid).toBe(true);

          await act(async () => {
            await mounted.getCurrent().handleSave();
          });
          expect(putCalls).toHaveLength(1);
          expect(putCalls[0]).toEqual({
            url: "/api/negocio/configuracion",
            method: "PUT",
            body: {
              nombreNegocio: "Estudio Agendur VIP",
              giroComercial: "Spa y Barbería",
              logoUrl: null,
              pais: "MX",
              zonaHoraria: "America/Mexico_City",
              monedaPrincipal: "MXN",
              porcentajeAnticipo: 20,
              anticipoHabilitado: false,
              minutosPagoAnticipo: 30,
              politicaReembolso: "24h",
              telefonoClienteRequerido: false,
              emailClienteRequerido: true,
              notasClienteHabilitadas: true,
              politicaCancelacion: null,
              anticipacionMinimaMinutos: 0,
              anticipacionMaximaDias: 90,
            },
          });
          expect(spies.success).toHaveBeenCalledWith(
            "Configuración guardada",
            "Los cambios han sido aplicados con éxito.",
          );
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "configuracion"] });
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["auth", "me"] });

          // Error del servidor
          failPut = true;
          await act(async () => {
            await mounted.getCurrent().handleSave();
          });
          expect(spies.error).toHaveBeenCalledTimes(3);
        } finally {
          invalidateSpy.mockRestore();
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });
  });

  // ==========================================================================
  // 5. usePersonalMutations
  // ==========================================================================
  describe("5. usePersonalMutations (lib/hooks/use-personal-mutations.ts)", () => {
    function usePersonalHarness(initialList: UnifiedColaborador[]) {
      const confirmDialog = useConfirmDialog();
      const updateProfesional = useUpdateProfesional();
      const deleteProfesional = useDeleteProfesional();
      const [colaboradores, setColaboradores] = useState<UnifiedColaborador[]>(initialList);
      const mutations = usePersonalMutations({
        confirmDialog,
        updateProfesional,
        deleteProfesional,
        setColaboradoresLocales: setColaboradores,
      });
      return { confirmDialog, colaboradores, ...mutations };
    }

    const INITIAL_STAFF: UnifiedColaborador[] = [
      {
        id: "prof-1",
        nombre: "Ana",
        apellido: "Torres",
        sucursal_id: "suc-1",
        activo: true,
        serviciosIds: ["srv-1"],
        kind: "professional",
      },
      {
        id: "prof-2",
        nombre: "Diego",
        apellido: "Lara",
        sucursal_id: "suc-1",
        activo: true,
        serviciosIds: ["srv-1"],
        kind: "professional",
      },
    ];

    it("handleToggleActivo requiere confirmación Nivel 1 al desactivar y no muta estado si el servidor falla", async () => {
      await withMinimalDom(async ({ container }) => {
        const spies = silenceNotifySpies();
        let patchStatus = 200;
        const patchCalls: Array<Record<string, unknown>> = [];

        globalThis.fetch = mock((_url: string | URL | Request, init?: RequestInit) => {
          if (init?.method === "PATCH") {
            patchCalls.push(JSON.parse(String(init.body || "{}")) as Record<string, unknown>);
            if (patchStatus !== 200) {
              return Promise.resolve(
                new Response(JSON.stringify({ error: "Sin permisos para modificar" }), {
                  status: patchStatus,
                  headers: { "Content-Type": "application/json" },
                }),
              );
            }
          }
          return Promise.resolve(
            new Response(JSON.stringify({ profesional: { id: "prof-1", activo: false } }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const mounted = await mountHook(container, usePersonalHarness, INITIAL_STAFF);
        try {
          // 1. Cancelar confirmación Nivel 1 -> no llama PATCH ni cambia estado
          let pendingToggle!: Promise<void>;
          await act(async () => {
            pendingToggle = mounted.getCurrent().handleToggleActivo(mounted.getCurrent().colaboradores[0]);
          });
          expect(mounted.getCurrent().confirmDialog.isOpen).toBe(true);
          expect(mounted.getCurrent().confirmDialog.dialogProps.level).toBe(1);
          await act(async () => {
            mounted.getCurrent().confirmDialog.dialogProps.onCancel();
            await pendingToggle;
          });
          expect(patchCalls).toHaveLength(0);
          expect(mounted.getCurrent().colaboradores[0].activo).toBe(true);

          // 2. Confirmar desactivación cuando servidor rechaza (403) -> NO muta estado local
          patchStatus = 403;
          await act(async () => {
            pendingToggle = mounted.getCurrent().handleToggleActivo(mounted.getCurrent().colaboradores[0]);
          });
          await act(async () => {
            await mounted.getCurrent().confirmDialog.dialogProps.onConfirm();
            await pendingToggle;
          });
          expect(patchCalls).toHaveLength(1);
          expect(mounted.getCurrent().colaboradores[0].activo).toBe(true);
          expect(spies.error).toHaveBeenCalledWith("No se pudo actualizar", "Sin permisos para modificar");

          // 3. Confirmar desactivación con éxito (200) -> actualiza a inactivo
          patchStatus = 200;
          await act(async () => {
            pendingToggle = mounted.getCurrent().handleToggleActivo(mounted.getCurrent().colaboradores[0]);
          });
          await act(async () => {
            await mounted.getCurrent().confirmDialog.dialogProps.onConfirm();
            await pendingToggle;
          });
          expect(mounted.getCurrent().colaboradores[0].activo).toBe(false);
          expect(mounted.getCurrent().colaboradores[1].activo).toBe(true);
          expect(spies.success).toHaveBeenCalled();

          // 4. Reactivar (activo: false -> true) no abre diálogo y reactiva con 200
          await act(async () => {
            await mounted.getCurrent().handleToggleActivo(mounted.getCurrent().colaboradores[0]);
          });
          expect(mounted.getCurrent().confirmDialog.isOpen).toBe(false);
          expect(mounted.getCurrent().colaboradores[0].activo).toBe(true);
        } finally {
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });

    it("handleEliminarColaborador usa confirmación Nivel 2 y nunca elimina localmente si DELETE rechaza (403/409/500)", async () => {
      await withMinimalDom(async ({ container }) => {
        const spies = silenceNotifySpies();
        let deleteStatus = 409;
        const deleteUrls: string[] = [];

        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          if (init?.method === "DELETE") {
            deleteUrls.push(String(url));
            if (deleteStatus !== 200) {
              return Promise.resolve(
                new Response(JSON.stringify({ error: `Fallo ${deleteStatus} en servidor` }), {
                  status: deleteStatus,
                  headers: { "Content-Type": "application/json" },
                }),
              );
            }
          }
          return Promise.resolve(
            new Response(JSON.stringify({ success: true, id: "prof-1" }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const mounted = await mountHook(container, usePersonalHarness, INITIAL_STAFF);
        try {
          for (const status of [403, 409, 500] as const) {
            deleteStatus = status;
            let pendingDelete!: Promise<void>;
            await act(async () => {
              pendingDelete = mounted
                .getCurrent()
                .handleEliminarColaborador(mounted.getCurrent().colaboradores[0]);
            });
            expect(mounted.getCurrent().confirmDialog.isOpen).toBe(true);
            expect(mounted.getCurrent().confirmDialog.dialogProps.level).toBe(2);
            expect(mounted.getCurrent().confirmDialog.dialogProps.type).toBe("eliminar_personal");
            expect(mounted.getCurrent().confirmDialog.dialogProps.verificationText).toBe("Ana Torres");

            await act(async () => {
              await mounted.getCurrent().confirmDialog.dialogProps.onConfirm();
              await pendingDelete;
            });

            // El colaborador debe seguir intacto en colaboradoresLocales
            expect(mounted.getCurrent().colaboradores).toHaveLength(2);
            expect(mounted.getCurrent().colaboradores.map((c) => c.id)).toEqual(["prof-1", "prof-2"]);
            expect(spies.error).toHaveBeenCalledWith("No se pudo eliminar", `Fallo ${status} en servidor`);
          }

          // Éxito 200 sí remueve al colaborador
          deleteStatus = 200;
          let pendingOk!: Promise<void>;
          await act(async () => {
            pendingOk = mounted
              .getCurrent()
              .handleEliminarColaborador(mounted.getCurrent().colaboradores[0]);
          });
          await act(async () => {
            await mounted.getCurrent().confirmDialog.dialogProps.onConfirm();
            await pendingOk;
          });
          expect(deleteUrls).toContain("/api/negocio/profesionales?id=prof-1");
          expect(mounted.getCurrent().colaboradores.map((c) => c.id)).toEqual(["prof-2"]);
          expect(spies.success).toHaveBeenCalledWith(
            "Colaborador eliminado",
            "Ana Torres ha sido removido del equipo exitosamente.",
          );
        } finally {
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });
  });

  // ==========================================================================
  // 6. useLoginForm
  // ==========================================================================
  describe("6. useLoginForm (lib/hooks/use-login-form.ts)", () => {
    it("valida inline antes de fetch, maneja 401 y redirige a /dashboard en éxito", async () => {
      await withMinimalDom(async ({ container, fakeLocation }) => {
        const spies = silenceNotifySpies();
        fakeLocation.search = "?error=auth-code-error";
        let loginStatus = 401;
        const loginCalls: Array<Record<string, unknown>> = [];

        globalThis.fetch = mock((_url: string | URL | Request, init?: RequestInit) => {
          loginCalls.push(JSON.parse(String(init?.body || "{}")) as Record<string, unknown>);
          if (loginStatus === 401) {
            return Promise.resolve(
              new Response(JSON.stringify({ success: false, error: "Credenciales inválidas." }), {
                status: 401,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify({ success: true }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const mounted = await mountHook(container, useLoginForm, undefined, { withRouter: true });
        try {
          // Aviso inicial por ?error=auth-code-error
          expect(spies.error).toHaveBeenCalledWith(
            "Enlace inválido o expirado",
            "El enlace de verificación ya no es válido o ha expirado. Por favor solicita uno nuevo o inicia sesión.",
          );

          // Validación inline email
          await act(async () => {
            mounted.getCurrent().setEmail("correo-invalido");
          });
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(mounted.getCurrent().emailError).toBe("Ingresa un correo electrónico válido.");
          expect(loginCalls).toHaveLength(0);

          // Validación inline contraseña
          await act(async () => {
            mounted.getCurrent().setEmail("  owner@agendur.app  ");
            mounted.getCurrent().setPassword("123");
          });
          expect(mounted.getCurrent().emailError).toBe("");
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(mounted.getCurrent().passwordError).toBe("Ingresa tu contraseña (mínimo 6 caracteres).");
          expect(loginCalls).toHaveLength(0);

          // Error 401 en POST /api/auth/login
          await act(async () => {
            mounted.getCurrent().setPassword("secret123");
          });
          expect(mounted.getCurrent().passwordError).toBe("");
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(loginCalls).toHaveLength(1);
          expect(loginCalls[0]).toEqual({ email: "owner@agendur.app", password: "secret123" });
          expect(mounted.getCurrent().passwordError).toBe("Credenciales inválidas.");
          expect(mounted.getCurrent().loading).toBe(false);
          expect(mounted.router.push).not.toHaveBeenCalled();

          // Éxito 200 redirige a /dashboard y refresca
          loginStatus = 200;
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(spies.success).toHaveBeenCalledWith("¡Bienvenido de nuevo!", "Sesión iniciada correctamente");
          expect(mounted.router.push).toHaveBeenCalledWith("/dashboard");
          expect(mounted.router.refresh).toHaveBeenCalledTimes(1);
        } finally {
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });

    it("ejecuta handleForgotPassword mediante POST /api/auth/forgot-password con validación y fallback seguro", async () => {
      await withMinimalDom(async ({ container, fakeLocation }) => {
        const spies = silenceNotifySpies();
        fakeLocation.origin = "https://app.agendur.test";
        const forgotCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
        let failFetch = false;

        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          if (failFetch) return Promise.reject(new Error("Network error"));
          const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          forgotCalls.push({ url: String(url), body });
          return Promise.resolve(
            new Response(JSON.stringify({ success: true, ok: true }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const mounted = await mountHook(container, useLoginForm, undefined, { withRouter: true });
        try {
          await act(async () => {
            await mounted.getCurrent().handleForgotPassword();
          });
          expect(mounted.getCurrent().emailError).toContain("Ingresa tu correo electrónico arriba");
          expect(spies.warning).toHaveBeenCalledTimes(1);
          expect(forgotCalls).toHaveLength(0);

          await act(async () => {
            mounted.getCurrent().setEmail("owner@agendur.app");
          });
          await act(async () => {
            await mounted.getCurrent().handleForgotPassword();
          });
          expect(forgotCalls).toEqual([
            {
              url: "/api/auth/forgot-password",
              body: { email: "owner@agendur.app" },
            },
          ]);
          expect(mounted.getCurrent().resetMessage).toContain("datesync@datesync.me");
          expect(mounted.getCurrent().resetLoading).toBe(false);
          expect(spies.info).toHaveBeenCalledTimes(1);

          failFetch = true;
          await act(async () => {
            await mounted.getCurrent().handleForgotPassword();
          });
          expect(mounted.getCurrent().resetMessage).toContain("datesync@datesync.me");
          expect(mounted.getCurrent().resetLoading).toBe(false);
        } finally {
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });

    it("redirige a /onboarding cuando login responde onboardingStatus='required' y respeta ?redirectTo si está completo", async () => {
      await withMinimalDom(async ({ container, fakeLocation }) => {
        const spies = silenceNotifySpies();
        let onboardingStatus: "required" | "complete" = "required";
        globalThis.fetch = mock(() =>
          Promise.resolve(
            new Response(JSON.stringify({ success: true, ok: true, onboardingStatus }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          ),
        ) as unknown as typeof fetch;

        fakeLocation.search = "?redirectTo=%2Fagendas";
        const mounted = await mountHook(container, useLoginForm, undefined, { withRouter: true });
        try {
          await act(async () => {
            mounted.getCurrent().setEmail("owner@agendur.app");
            mounted.getCurrent().setPassword("secret123");
          });
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(mounted.router.push).toHaveBeenCalledWith("/onboarding");

          onboardingStatus = "complete";
          mounted.router.push.mockClear();
          await act(async () => {
            await mounted.getCurrent().handleSubmit({ preventDefault() {} } as React.FormEvent);
          });
          expect(mounted.router.push).toHaveBeenCalledWith("/agendas");
        } finally {
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });
  });

  // ==========================================================================
  // 7. useOnboardingForm
  // ==========================================================================
  describe("7. useOnboardingForm (lib/hooks/use-onboarding-form.ts)", () => {
    it("redirige a /login cuando useAuthMe responde HTTP 401", async () => {
      await withMinimalDom(async ({ container }) => {
        globalThis.fetch = mock((url: string | URL | Request) => {
          if (String(url) === "/api/auth/me") {
            return Promise.resolve(
              new Response(JSON.stringify({ error: "No autenticado" }), {
                status: 401,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify({ configuracion: BASE_CONFIG, sucursales: [] }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const mounted = await mountHook(container, useOnboardingForm, undefined, { withRouter: true });
        try {
          await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 10));
          });
          expect(mounted.router.replace).toHaveBeenCalledWith("/login");
        } finally {
          await mounted.unmount();
        }
      });
    });

    it("ejecuta la secuencia completa de save, invalida cachés y maneja 409 FIRST_BRANCH_EXISTS", async () => {
      await withMinimalDom(async ({ container }) => {
        const spies = silenceNotifySpies();
        const requestLog: Array<{ method: string; url: string; body?: Record<string, unknown> }> = [];
        let branchStatus = 201;
        let failConfigPut = false;

        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          const method = init?.method ?? "GET";
          const urlStr = String(url);
          const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
          if (method !== "GET") {
            requestLog.push({ method, url: urlStr, body });
          }

          if (method === "PUT" && urlStr === "/api/negocio/configuracion" && failConfigPut) {
            return Promise.resolve(
              new Response(JSON.stringify({ error: "Error guardando configuración" }), {
                status: 500,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }

          if (method === "POST" && urlStr === "/api/negocio/sucursales" && branchStatus === 409) {
            return Promise.resolve(
              new Response(
                JSON.stringify({ code: "FIRST_BRANCH_EXISTS", error: "La primera sucursal ya fue creada." }),
                { status: 409, headers: { "Content-Type": "application/json" } },
              ),
            );
          }

          if (urlStr === "/api/auth/me") {
            return Promise.resolve(
              new Response(JSON.stringify({ negocio: BASE_NEGOCIO }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          if (urlStr === "/api/negocio/configuracion") {
            return Promise.resolve(
              new Response(JSON.stringify({ configuracion: BASE_CONFIG }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify({ sucursales: [], ok: true }), {
              status: branchStatus === 201 && method === "POST" ? 201 : 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }) as unknown as typeof fetch;

        const client = createTestQueryClient();
        const invalidateSpy = spyOn(client, "invalidateQueries");
        client.setQueryData(["auth", "me"], {
          perfil: { nombres: "Ana", apellidos: "López", telefono: "+528100000000", rol: "Dueño", locale: "es-MX" },
          negocio: BASE_NEGOCIO,
        });
        client.setQueryData(["negocio", "configuracion"], { configuracion: BASE_CONFIG });
        client.setQueryData(["negocio", "sucursales"], { sucursales: [] });

        const mounted = await mountHook(container, useOnboardingForm, undefined, { client, withRouter: true });
        try {
          await act(async () => {
            mounted.getCurrent().setters.setZonaHoraria("America/Monterrey");
            mounted.getCurrent().setters.setNombreSucursal("Sede Norte");
            mounted.getCurrent().setters.setDireccion("Av. Universidad 500");
            mounted.getCurrent().setters.setCiudad("Monterrey");
            mounted.getCurrent().setters.setEstadoProvincia("Nuevo León");
            mounted.getCurrent().setters.setCodigoPostal("64000");
            mounted.getCurrent().setters.setTelefonoSucursal("+528111112222");
          });

          // Caso 0: si falla PUT /api/negocio/configuracion, detiene la secuencia antes de crear sucursal
          failConfigPut = true;
          await act(async () => {
            await mounted.getCurrent().save({ preventDefault() {} } as React.FormEvent<HTMLFormElement>);
          });
          expect(requestLog.map((r) => `${r.method} ${r.url}`)).toEqual([
            "PUT /api/auth/profile",
            "PUT /api/negocio/configuracion",
          ]);
          expect(mounted.getCurrent().formError).toBe("Error guardando configuración");
          expect(mounted.getCurrent().saving).toBe(false);
          failConfigPut = false;
          requestLog.length = 0;

          // Caso 1: 409 FIRST_BRANCH_EXISTS invalida sucursales y expone formError sin navegar
          branchStatus = 409;
          await act(async () => {
            await mounted.getCurrent().save({ preventDefault() {} } as React.FormEvent<HTMLFormElement>);
          });
          expect(requestLog.map((r) => `${r.method} ${r.url}`)).toEqual([
            "PUT /api/auth/profile",
            "PUT /api/negocio/configuracion",
            "POST /api/negocio/sucursales",
          ]);
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "sucursales"] });
          expect(mounted.getCurrent().formError).toBe("La primera sucursal ya fue creada.");
          expect(mounted.getCurrent().saving).toBe(false);
          expect(mounted.router.replace).not.toHaveBeenCalled();

          // Caso 2: Secuencia exitosa completa
          requestLog.length = 0;
          invalidateSpy.mockClear();
          branchStatus = 201;
          await act(async () => {
            await mounted.getCurrent().save({ preventDefault() {} } as React.FormEvent<HTMLFormElement>);
          });

          expect(requestLog).toEqual([
            {
              method: "PUT",
              url: "/api/auth/profile",
              body: { nombres: "Ana", apellidos: "López", telefono: "+528100000000" },
            },
            {
              method: "PUT",
              url: "/api/negocio/configuracion",
              body: {
                nombreNegocio: "Estudio Agendur",
                giroComercial: "Barbería",
                pais: "MX",
                zonaHoraria: "America/Monterrey",
              },
            },
            {
              method: "POST",
              url: "/api/negocio/sucursales",
              body: {
                primeraSucursal: true,
                nombre: "Sede Norte",
                direccion: "Av. Universidad 500",
                ciudad: "Monterrey",
                estado_provincia: "Nuevo León",
                codigo_postal: "64000",
                telefono: "+528111112222",
                zona_horaria: "America/Monterrey",
              },
            },
          ]);
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["auth", "me"] });
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "sucursales"] });
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "configuracion"] });
          expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["negocio", "suscripcion"] });
          expect(spies.success).toHaveBeenCalledWith("Negocio listo", "Tu primera sucursal ya está registrada.");
          expect(mounted.router.replace).toHaveBeenCalledWith("/dashboard");
          expect(mounted.getCurrent().saving).toBe(false);

          // Caso 3: si ya existe al menos una sucursal, save no realiza ninguna petición
          requestLog.length = 0;
          client.setQueryData(["negocio", "sucursales"], { sucursales: [BASE_SUCURSAL] });
          await mounted.rerender(undefined);
          await act(async () => {
            await mounted.getCurrent().save({ preventDefault() {} } as React.FormEvent<HTMLFormElement>);
          });
          expect(requestLog).toHaveLength(0);
        } finally {
          invalidateSpy.mockRestore();
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });

    it("pre-llena zonaHoraria, ciudad y telefonoSucursal desde auth/config, normaliza espacios y refresca la ruta", async () => {
      await withMinimalDom(async ({ container }) => {
        const spies = silenceNotifySpies();
        const requestLog: Array<{ url: string; body: Record<string, unknown> }> = [];

        globalThis.fetch = mock((url: string | URL | Request, init?: RequestInit) => {
          const urlStr = String(url);
          if (init?.method && init.method !== "GET") {
            requestLog.push({ url: urlStr, body: JSON.parse(String(init.body || "{}")) as Record<string, unknown> });
            return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: init.method === "POST" ? 201 : 200, headers: { "Content-Type": "application/json" } }));
          }
          if (urlStr === "/api/auth/me") {
            return Promise.resolve(new Response(JSON.stringify({
              perfil: { nombres: "Ana", apellidos: "López", telefono: "+52 81 1234 5678", locale: "es-MX" },
              negocio: { ...BASE_NEGOCIO, ciudad: "Monterrey", zona_horaria: "America/Monterrey" },
            }), { status: 200, headers: { "Content-Type": "application/json" } }));
          }
          if (urlStr === "/api/negocio/configuracion") {
            return Promise.resolve(new Response(JSON.stringify({ configuracion: { ...BASE_CONFIG, zonaHoraria: "America/Monterrey" } }), { status: 200, headers: { "Content-Type": "application/json" } }));
          }
          return Promise.resolve(new Response(JSON.stringify({ sucursales: [] }), { status: 200, headers: { "Content-Type": "application/json" } }));
        }) as unknown as typeof fetch;

        const client = createTestQueryClient();
        client.setQueryData(["auth", "me"], {
          perfil: { nombres: "Ana", apellidos: "López", telefono: "+52 81 1234 5678", locale: "es-MX" },
          negocio: { ...BASE_NEGOCIO, ciudad: "Monterrey", zona_horaria: "America/Monterrey" },
        });
        client.setQueryData(["negocio", "configuracion"], {
          configuracion: { ...BASE_CONFIG, zonaHoraria: "America/Monterrey" },
        });
        client.setQueryData(["negocio", "sucursales"], { sucursales: [] });

        const mounted = await mountHook(container, useOnboardingForm, undefined, { client, withRouter: true });
        try {
          expect(mounted.getCurrent().values.zonaHoraria).toBe("America/Monterrey");
          expect(mounted.getCurrent().values.ciudad).toBe("Monterrey");
          expect(mounted.getCurrent().values.telefonoSucursal).toBe("+52 81 1234 5678");

          await act(async () => {
            mounted.getCurrent().setters.setNombreSucursal("Matriz");
            mounted.getCurrent().setters.setDireccion("Av. Constitución 10");
            mounted.getCurrent().setters.setEstadoProvincia("Nuevo León");
            mounted.getCurrent().setters.setCodigoPostal("64000");
          });
          await act(async () => {
            await mounted.getCurrent().save({ preventDefault() {} } as React.FormEvent<HTMLFormElement>);
          });

          expect(requestLog.find((r) => r.url === "/api/auth/profile")?.body.telefono).toBe("+528112345678");
          expect(requestLog.find((r) => r.url === "/api/negocio/sucursales")?.body.telefono).toBe("+528112345678");
          expect(mounted.router.refresh).toHaveBeenCalledTimes(1);
        } finally {
          spies.restoreAll();
          await mounted.unmount();
        }
      });
    });
  });
});
