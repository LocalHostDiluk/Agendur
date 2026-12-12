import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Calendar, Store, Users, CreditCard, BarChart3, Settings } from "lucide-react";

export const SIDEBAR_COLLAPSE_KEY = "agendur_sidebar_collapsed";

export interface NavModuleItem {
  name: string;
  href: string;
  icon: LucideIcon;
  disabled: boolean;
  badge?: string;
  requiredCapability?: string;
  keywords?: string;
}

export interface ShellSearchItem {
  label: string;
  href: string;
  category: string;
  keywords?: string;
}

export interface ShellSucursal {
  id: string;
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
  es_matriz?: boolean;
}

export const navModules: NavModuleItem[] = [
  { name: "Inicio", href: "/dashboard", icon: LayoutDashboard, disabled: false, keywords: "resumen metricas" },
  { name: "Calendario", href: "/agendas", icon: Calendar, disabled: false, keywords: "citas agenda" },
  { name: "Servicios y sucursales", href: "/sucursales", icon: Store, disabled: false, keywords: "sedes" },
  { name: "Personal", href: "/personal", icon: Users, disabled: false, requiredCapability: "staff:read", keywords: "equipo especialistas" },
  { name: "Pagos y fidelidad", href: "/pagos", icon: CreditCard, disabled: false, requiredCapability: "billing:read", keywords: "fidelidad lealtad qr descuentos" },
  { name: "Reportes", href: "/reportes", icon: BarChart3, disabled: false, keywords: "analitica metricas ocupacion ingresos exportar" },
  { name: "Configuración", href: "/configuracion", icon: Settings, disabled: false, requiredCapability: "config:read", keywords: "ajustes cuenta" },
];

const SHELL_QUICK_SHORTCUTS: ShellSearchItem[] = [
  { label: "Suscripción y facturación", href: "/configuracion?tab=suscripcion", category: "Atajo", keywords: "plan pagos stripe" },
  { label: "Horarios semanales", href: "/personal", category: "Atajo", keywords: "turnos disponibilidad" },
];

const normalizeSearchText = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function filterShellSearch(query: string): ShellSearchItem[] {
  const q = normalizeSearchText(query);
  const items: ShellSearchItem[] = [
    ...navModules.filter((m) => !m.disabled).map((m) => ({ label: m.name, href: m.href, category: "Sección", keywords: m.keywords })),
    ...SHELL_QUICK_SHORTCUTS,
  ];
  return q ? items.filter((item) => normalizeSearchText(`${item.label} ${item.keywords ?? ""}`).includes(q)) : items;
}

/** El profesional ve su propio día: otros nombres y sin el catálogo de sedes, que no administra. */
const PROFESSIONAL_NAMES: Record<string, string> = { Inicio: "Mi día", Calendario: "Mi agenda" };
const PROFESSIONAL_HIDDEN = new Set(["/sucursales"]);

export function forRole(name: string, role?: string): string {
  return role === "professional" ? (PROFESSIONAL_NAMES[name] ?? name) : name;
}

export function filterNavModules(modules: NavModuleItem[], capabilities?: string[], role?: string): NavModuleItem[] {
  const allowed = Array.isArray(capabilities)
    ? modules.filter((item) => !item.requiredCapability || capabilities.includes(item.requiredCapability))
    : modules;
  if (role !== "professional") return allowed;
  return allowed
    .filter((item) => !PROFESSIONAL_HIDDEN.has(item.href))
    .map((item) => ({ ...item, name: forRole(item.name, role) }));
}

export const emptySubscribe = () => () => {};

export function getIsMacSnapshot(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent);
}

export function getServerIsMacSnapshot(): boolean {
  return false;
}

export function getPageTitle(pathname: string, role?: string): string {
  return forRole(getBaseTitle(pathname), role);
}

function getBaseTitle(pathname: string): string {
  if (pathname === "/dashboard" || pathname === "/dashboard/") return "Inicio";
  if (pathname.startsWith("/agendas")) return "Calendario";
  if (pathname.startsWith("/sucursales")) return "Servicios y sucursales";
  if (pathname.startsWith("/personal")) return "Personal";
  if (pathname.startsWith("/pagos")) return "Pagos y fidelidad";
  if (pathname.startsWith("/reportes")) return "Reportes";
  if (pathname.startsWith("/configuracion")) return "Configuración";
  return "Inicio";
}
