"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { ClienteBusquedaItem } from "@/lib/types";

/**
 * Busca clientes del negocio con debounce de 250 ms para autocompletar citas manuales.
 */
export function useBuscarClientes(query: string, enabled: boolean) {
  const [debounced, setDebounced] = useState(query.trim());

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  return useQuery({
    queryKey: ["negocio", "clientes", debounced],
    queryFn: ({ signal }) => {
      const qs = debounced ? `q=${encodeURIComponent(debounced)}&limit=8` : "limit=8";
      return apiFetch<{ clientes: ClienteBusquedaItem[] }>(`/api/negocio/clientes?${qs}`, { signal });
    },
    enabled,
    staleTime: 30 * 1000,
  });
}
