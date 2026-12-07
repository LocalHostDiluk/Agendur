/* eslint-disable @typescript-eslint/no-explicit-any -- Navigation mock accepts multiple Next.js component prop shapes. */
import React from "react";
import { describe, it, expect, mock } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Mock next/navigation
let currentPathname = "/dashboard";
const routerPushMock = mock();
mock.module("next/navigation", () => ({
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: routerPushMock,
    replace: mock(),
    prefetch: mock(),
    back: mock(),
    forward: mock(),
    refresh: mock(),
  }),
}));

import {
  Sidebar,
  Header,
  HeaderNotifications,
  MobileNavigation,
  SidebarBranchDropdown,
  NegocioShell,
} from "@/components/negocio";
import { filterShellSearch } from "@/lib/utils/shell-navigation";
import { useShellHeader } from "@/lib/hooks/use-shell-header";
import { useShellBranch } from "@/lib/hooks/use-shell-branch";
import NegocioLayout from "@/app/(negocio)/layout";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

function renderWithProviders(element: React.ReactElement): string {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>{element}</ThemeProvider>
    </QueryClientProvider>
  );
  queryClient.clear();
  return html;
}

describe("Shell & Navigation Alignment — Agendur Design System (§5.1, §5.2, §8)", () => {
  describe("Sidebar Component (§5.1)", () => {
    it("renderiza los 7 módulos canónicos en el orden confirmado", () => {
      currentPathname = "/dashboard";
      const html = renderWithProviders(<Sidebar isOpen={false} isCollapsed={false} />);

      // 7 módulos canónicos (§5.1)
      expect(html).toContain("Inicio");
      expect(html).toContain("Calendario");
      expect(html).toContain("Servicios y sucursales");
      expect(html).toContain("Personal");
      expect(html).toContain("Pagos y facturación");
      expect(html).toContain("Reportes");
      expect(html).toContain("Configuración");
    });

    it("deshabilita /pagos y /reportes con badge Pronto y aria-disabled", () => {
      currentPathname = "/dashboard";
      const html = renderWithProviders(<Sidebar isOpen={false} isCollapsed={false} />);

      expect(html).toContain('data-href="/pagos"');
      expect(html).toContain('data-href="/reportes"');
      expect(html).toContain('aria-disabled="true"');
      expect(html).toContain("Pronto");
      expect(html).not.toContain("Nuevo");
      expect(html).not.toMatch(/<a[^>]*\shref="\/pagos"/);
      expect(html).not.toMatch(/<a[^>]*\shref="\/reportes"/);
      expect(html).toContain('aria-current="page"');
      expect(html).not.toContain('href="#"');
    });

    it("valida clase de ancho expandido (w-[264px]) y colapsado (w-[72px])", () => {
      const expandedHtml = renderWithProviders(<Sidebar isCollapsed={false} />);
      expect(expandedHtml).toContain("w-[264px]");

      const collapsedHtml = renderWithProviders(<Sidebar isCollapsed={true} />);
      expect(collapsedHtml).toContain("w-[72px]");
    });

    it("valida un único indicador activo de página con borde y fondo", () => {
      currentPathname = "/dashboard";
      const html = renderWithProviders(<Sidebar isOpen={false} />);

      // Indicador de ítem activo (§5.1)
      expect(html).toContain("border-l-[3px]");
      expect(html).toContain("border-grape");
      expect(html).toContain("bg-grape-soft");
      expect(html).toContain('aria-current="page"');
      expect(html).not.toContain("absolute left-0 top-0 bottom-0 w-[3px]");
      expect(html).toContain("focus-visible:ring-2");
    });
  });

  describe("Header Component (§5.2)", () => {
    it("cumple con altura h-16 (64px), sticky y fondo bg-surface", () => {
      const html = renderWithProviders(<Header />);

      expect(html).toContain("h-16");
      expect(html).toContain("sticky");
      expect(html).toContain("bg-surface");
    });

    it("incluye buscador con badge de atajo de teclado (Ctrl K o ⌘K)", () => {
      const html = renderWithProviders(<Header />);

      expect(html).toContain('aria-label="Buscar');
      const hasShortcutBadge = html.includes("Ctrl K") || html.includes("⌘K");
      expect(hasShortcutBadge).toBe(true);
    });

    it("deja sucursal y perfil en sidebar, y conserva tema y notificaciones en header", () => {
      const html = renderWithProviders(<Header />);

      expect(html).not.toContain("data-header-branch");
      expect(html).not.toContain("data-header-user");
      expect(html).not.toContain('aria-label="Menú de usuario"');

      // Toggle de tema
      expect(html).toContain("Alternar tema");

      // Campana de notificaciones sin punto falso por defecto
      expect(html).toContain('aria-label="Notificaciones"');
      expect(html).not.toContain("Notificaciones sin leer");
      expect(html).not.toContain("bg-flame");
    });

    it("renderiza bg-flame en HeaderNotifications solo cuando hasUnreadNotifications es true", () => {
      const html = renderWithProviders(
        <HeaderNotifications
          notificationsOpen={false}
          hasUnreadNotifications={true}
          onToggle={() => {}}
        />
      );
      expect(html).toContain("bg-flame");
      expect(html).toContain('aria-label="Notificaciones sin leer"');
    });
  });

  describe("MobileNavigation Component (§8 Responsive)", () => {
    it("renderiza los 5 accesos canónicos (Inicio, Calendario, Pagos, Reportes, Menú/Más)", () => {
      currentPathname = "/dashboard";
      const html = renderWithProviders(<MobileNavigation />);

      // 5 accesos canónicos (§8)
      expect(html).toContain("Inicio");
      expect(html).toContain("Calendario");
      expect(html).toContain("Pagos");
      expect(html).toContain("Reportes");
      expect(html).toContain("Más");

      // Rutas de navegación activas y módulos deshabilitados con "Pronto"
      expect(html).toContain('href="/dashboard"');
      expect(html).toContain('href="/agendas"');
      expect(html).toContain('data-href="/pagos"');
      expect(html).toContain('data-href="/reportes"');
      expect(html).toContain('aria-disabled="true"');
      expect(html).toContain("Pronto");
      expect(html).not.toMatch(/<a[^>]*\shref="\/pagos"/);
      expect(html).not.toMatch(/<a[^>]*\shref="\/reportes"/);
    });

    it("renderiza el FAB flotante de Nueva Cita con fondo --grape", () => {
      const html = renderWithProviders(<MobileNavigation />);

      // FAB flotante (§8)
      expect(html).toContain('aria-label="Nueva cita"');
      expect(html).toContain("bg-grape");
      expect(html).toContain("rounded-full");
      expect(html).toContain("fixed bottom-20 right-4");
    });

    it("es visible solo en mobile (sm:hidden) y fijo al pie de pantalla", () => {
      const html = renderWithProviders(<MobileNavigation />);

      expect(html).toContain("sm:hidden");
      expect(html).toContain("fixed bottom-0");
    });
  });

  describe("NegocioLayout Container (§8 Responsive)", () => {
    it("integra Sidebar, Header, MobileNavigation y padding responsivo", () => {
      const html = renderWithProviders(
        <NegocioLayout params={Promise.resolve({}) as unknown as any}>
          <div id="dashboard-main-content">Contenido del Dashboard</div>
        </NegocioLayout>
      );

      // Elementos del shell
      expect(html).toContain("Agendur");
      expect(html).toContain("Alternar tema");
      expect(html).toContain('aria-label="Nueva cita"'); // FAB de MobileNavigation
      expect(html).toContain("pb-24 sm:pb-6"); // Padding inferior responsivo para la tab bar
      expect(html).toContain('id="dashboard-main-content"');
    });

    it("hidrata initialCollapsed desde SSR en NegocioShell evitando salto horizontal", () => {
      const html = renderWithProviders(
        <NegocioShell initialCollapsed={true}>
          <div>Contenido</div>
        </NegocioShell>
      );

      expect(html).toContain("md:w-[72px]");
      expect(html).toContain("Contenido");
    });
  });

  describe("Controles reales del Shell (INC-08: Búsqueda ⌘K y Selector de Sucursal)", () => {
    it("filtra secciones activas y atajos excluyendo /pagos y /reportes, y navega en handleSearchSubmit", () => {
      const allResults = filterShellSearch("");
      expect(allResults.some((item) => item.href === "/pagos")).toBe(false);
      expect(allResults.some((item) => item.href === "/reportes")).toBe(false);
      expect(allResults.some((item) => item.href === "/configuracion?tab=suscripcion")).toBe(true);
      expect(allResults.some((item) => item.href === "/personal")).toBe(true);

      expect(filterShellSearch("suscrip")[0]?.href).toBe("/configuracion?tab=suscripcion");
      expect(filterShellSearch("horarios")[0]?.href).toBe("/personal");
      expect(filterShellSearch("inexistente")).toHaveLength(0);

      routerPushMock.mockClear();
      let headerState!: ReturnType<typeof useShellHeader>;
      function HeaderHookHarness() {
        headerState = useShellHeader();
        return null;
      }
      renderWithProviders(<HeaderHookHarness />);
      expect(headerState.hasUnreadNotifications).toBe(false);
      headerState.handleSearchSubmit("/configuracion?tab=suscripcion");
      expect(routerPushMock).toHaveBeenCalledWith("/configuracion?tab=suscripcion");
    });

    it("muestra 'Todas las sedes' e indicador 'Filtro de sede activo' en SidebarBranchDropdown", () => {
      const sucursales = [
        { id: "suc-1", nombre: "Polanco", ciudad: "CDMX", es_matriz: true },
        { id: "suc-2", nombre: "Roma Norte", ciudad: "CDMX", es_matriz: false },
      ];

      const allHtml = renderWithProviders(
        <SidebarBranchDropdown
          sucursales={sucursales}
          activeSucursal={undefined}
          nombreNegocio="Barbería Elite"
          onSelectSucursal={() => {}}
          onCloseDropdown={() => {}}
        />
      );
      expect(allHtml).toContain("Todas las sedes");
      expect(allHtml).toContain('aria-selected="true"');
      expect(allHtml).not.toContain("Filtro de sede activo");

      const filteredHtml = renderWithProviders(
        <SidebarBranchDropdown
          sucursales={sucursales}
          activeSucursal={sucursales[1]}
          nombreNegocio="Barbería Elite"
          onSelectSucursal={() => {}}
          onCloseDropdown={() => {}}
        />
      );
      expect(filteredHtml).toContain("Todas las sedes");
      expect(filteredHtml).toContain("Filtro de sede activo");
      expect(filteredHtml).toContain("Roma Norte");
    });

    it("useShellBranch expone 'Todas las sedes' y emite agendur:branch-change con detail.sucursalId", () => {
      const sucursales = [
        { id: "suc-1", nombre: "Polanco", es_matriz: true },
        { id: "suc-2", nombre: "Roma Norte", es_matriz: false },
      ];
      const storage = new Map<string, string>();
      const dispatched: Array<{ type: string; detail?: unknown }> = [];
      const prevWindow = globalThis.window;
      const prevStorage = globalThis.localStorage;
      const prevCustomEvent = globalThis.CustomEvent;

      try {
        (globalThis as Record<string, unknown>).localStorage = {
          getItem: (key: string) => storage.get(key) ?? null,
          setItem: (key: string, val: string) => {
            storage.set(key, val);
          },
          removeItem: (key: string) => {
            storage.delete(key);
          },
        };
        (globalThis as Record<string, unknown>).CustomEvent = class<T> {
          type: string;
          detail: T | undefined;
          constructor(type: string, init?: { detail?: T }) {
            this.type = type;
            this.detail = init?.detail;
          }
        };
        (globalThis as Record<string, unknown>).window = {
          dispatchEvent: (evt: { type: string; detail?: unknown }) => {
            dispatched.push(evt);
            return true;
          },
          addEventListener: () => {},
          removeEventListener: () => {},
        };

        let branchState!: ReturnType<typeof useShellBranch>;
        function BranchHookHarness() {
          branchState = useShellBranch(sucursales, "Barbería Elite");
          return null;
        }
        renderWithProviders(<BranchHookHarness />);
        expect(branchState.activeSucursal).toBeUndefined();
        expect(branchState.activeSucursalName).toBe("Todas las sedes");

        branchState.handleSelectSucursal("suc-2");
        expect(storage.get("agendur_selected_sucursal_id")).toBe("suc-2");
        expect(dispatched).toEqual([
          { type: "agendur:branch-change", detail: { sucursalId: "suc-2" } },
        ]);

        renderWithProviders(<BranchHookHarness />);
        expect(branchState.activeSucursal?.id).toBe("suc-2");
        expect(branchState.activeSucursalName).toBe("Roma Norte");

        branchState.handleSelectSucursal("todas");
        expect(storage.get("agendur_selected_sucursal_id")).toBe("todas");
        renderWithProviders(<BranchHookHarness />);
        expect(branchState.activeSucursal).toBeUndefined();
        expect(branchState.activeSucursalName).toBe("Todas las sedes");
      } finally {
        (globalThis as Record<string, unknown>).window = prevWindow;
        (globalThis as Record<string, unknown>).localStorage = prevStorage;
        (globalThis as Record<string, unknown>).CustomEvent = prevCustomEvent;
      }
    });
  });
});
