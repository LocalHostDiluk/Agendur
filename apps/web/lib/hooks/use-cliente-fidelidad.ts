import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";

export interface ClienteFidelidadData {
  negocio: { nombre: string; slug: string };
  cliente_nombre: string;
  cliente_apellido: string | null;
  codigo?: string | null;
  visitas_ciclo: number;
  total_visitas_acumuladas: number;
  ultima_visita_at: string | null;
  descuento_porcentaje: number;
  recompensa_label: string;
  siguiente_meta: number | null;
  meta_maxima: number;
}

export function useClienteFidelidad(slug: string, credential: string | null) {
  return useQuery({
    enabled: Boolean(slug && credential),
    queryKey: ["cliente", "fidelidad", slug, credential],
    queryFn: ({ signal }) => {
      const value = credential ?? "";
      const isTokenLike = value.length > 20;
      const param = isTokenLike ? "token" : "code";
      return apiFetch<{ fidelidad: ClienteFidelidadData }>(
        `/api/cliente/fidelidad?slug=${encodeURIComponent(slug)}&${param}=${encodeURIComponent(value)}`,
        { signal },
      );
    },
    staleTime: 60_000,
  });
}
