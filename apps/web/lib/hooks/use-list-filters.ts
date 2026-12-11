"use client";

import { useMemo, useState } from "react";
import {
  countByEstado, matchesEstado, matchesSearch, type EstadoFiltro,
} from "@/lib/utils/list-filters";

interface UseListFiltersOptions<T> {
  isActivo: (item: T) => boolean;
  searchFields: (item: T) => Array<string | null | undefined>;
}

/** Estado de búsqueda + filtro activo/inactivo para una lista del panel. */
export function useListFilters<T>(items: T[], { isActivo, searchFields }: UseListFiltersOptions<T>) {
  const [query, setQuery] = useState("");
  const [estado, setEstado] = useState<EstadoFiltro>("todos");

  const counts = useMemo(() => countByEstado(items, isActivo), [items, isActivo]);
  const filtered = useMemo(
    () => items.filter((item) => matchesEstado(isActivo(item), estado) && matchesSearch(query, searchFields(item))),
    [items, isActivo, searchFields, estado, query],
  );

  return {
    query, setQuery, estado, setEstado, counts, filtered,
    clear: () => { setQuery(""); setEstado("todos"); },
  };
}
