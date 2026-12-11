export type EstadoFiltro = "todos" | "activos" | "inactivos";

export interface EstadoCounts {
  todos: number;
  activos: number;
  inactivos: number;
}

/** Minúsculas y sin acentos: "Peñón" y "penon" coinciden en la búsqueda. */
export function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export function matchesSearch(query: string, fields: Array<string | null | undefined>): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  return fields.some((field) => Boolean(field) && normalizeSearchText(String(field)).includes(q));
}

export function matchesEstado(isActivo: boolean, filtro: EstadoFiltro): boolean {
  if (filtro === "activos") return isActivo;
  if (filtro === "inactivos") return !isActivo;
  return true;
}

export function countByEstado<T>(items: T[], isActivo: (item: T) => boolean): EstadoCounts {
  const activos = items.filter(isActivo).length;
  return { todos: items.length, activos, inactivos: items.length - activos };
}
