import type { CSSProperties } from "react";

export type PortalAccentKey =
  | "grape"
  | "plum"
  | "violet"
  | "navy"
  | "blue"
  | "petrol"
  | "teal"
  | "forest"
  | "ochre"
  | "terracotta"
  | "raspberry"
  | "mauve";

export interface PortalAccentOption {
  key: PortalAccentKey;
  label: string;
  hex: string;
  soft: string;
}

/**
 * Paleta cerrada de 12 tonos WCAG AA (>= 4.5:1 con texto blanco) según Design-system.md §7.2.
 * Jamás interpola CSS arbitrario del usuario; todo valor desconocido cae a "grape".
 */
export const PORTAL_ACCENT_OPTIONS: readonly PortalAccentOption[] = [
  { key: "grape", label: "Uva", hex: "#6E49A6", soft: "rgba(110, 73, 166, 0.12)" },
  { key: "plum", label: "Ciruela", hex: "#5B3E91", soft: "rgba(91, 62, 145, 0.12)" },
  { key: "violet", label: "Violeta", hex: "#5F4BB6", soft: "rgba(95, 75, 182, 0.12)" },
  { key: "navy", label: "Azul profundo", hex: "#1E40AF", soft: "rgba(30, 64, 175, 0.12)" },
  { key: "blue", label: "Azul", hex: "#1D4ED8", soft: "rgba(29, 78, 216, 0.12)" },
  { key: "petrol", label: "Petróleo", hex: "#0E5C76", soft: "rgba(14, 92, 118, 0.12)" },
  { key: "teal", label: "Teal", hex: "#0F766E", soft: "rgba(15, 118, 110, 0.12)" },
  { key: "forest", label: "Bosque", hex: "#166534", soft: "rgba(22, 101, 52, 0.12)" },
  { key: "ochre", label: "Ocre", hex: "#7A4D15", soft: "rgba(122, 77, 21, 0.12)" },
  { key: "terracotta", label: "Terracota", hex: "#9A3412", soft: "rgba(154, 52, 18, 0.12)" },
  { key: "raspberry", label: "Frambuesa", hex: "#9F1239", soft: "rgba(159, 18, 57, 0.12)" },
  { key: "mauve", label: "Malva", hex: "#854D7A", soft: "rgba(133, 77, 122, 0.12)" },
] as const;

const ACCENT_MAP = new Map<string, PortalAccentOption>(
  PORTAL_ACCENT_OPTIONS.map((item) => [item.key, item]),
);

export function isValidPortalAccent(value: unknown): value is PortalAccentKey {
  return typeof value === "string" && ACCENT_MAP.has(value);
}

export function resolvePortalAccent(value?: string | null): PortalAccentOption {
  if (value && ACCENT_MAP.has(value)) {
    return ACCENT_MAP.get(value)!;
  }
  return PORTAL_ACCENT_OPTIONS[0];
}

export function getPortalAccentStyle(value?: string | null): CSSProperties {
  const accent = resolvePortalAccent(value);
  return {
    colorScheme: "light",
    "--portal-accent": accent.hex,
    "--portal-accent-soft": accent.soft,
  } as CSSProperties;
}
