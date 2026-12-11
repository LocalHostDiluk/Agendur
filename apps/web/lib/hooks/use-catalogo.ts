import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { Negocio, Sucursal, Servicio, Profesional } from "@/lib/types";

export interface CatalogoData {
  negocio: Negocio | null;
  sucursales: Sucursal[];
  servicios: Servicio[];
  profesionales: (Profesional & { serviciosIds: string[] })[];
  reservasHabilitadas?: boolean;
  diasLaborablesPorSucursal?: Record<string, number[]>;
  fechasCerradasPorSucursal?: Record<string, string[]>;
}

export interface CatalogoResponse {
  data: CatalogoData;
}

export function useCatalogo(slug?: string | null) {
  return useQuery({
    queryKey: ["cliente", "catalogo", slug],
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) =>
      apiFetch<CatalogoResponse>(
        `/api/cliente/catalogo?slug=${encodeURIComponent(slug!)}`,
        { signal },
      ),
    enabled: Boolean(slug),
    staleTime: 10 * 60 * 1000,
  });
}
