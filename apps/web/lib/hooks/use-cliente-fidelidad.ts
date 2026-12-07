import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";

export interface ClienteFidelidadData {
  negocio: { nombre: string; slug: string };
  cliente_nombre: string;
  cliente_apellido: string | null;
  visitas_ciclo: number;
  total_visitas_acumuladas: number;
  ultima_visita_at: string | null;
  descuento_porcentaje: number;
  recompensa_label: string;
  siguiente_meta: number | null;
  meta_maxima: number;
}

export function useClienteFidelidad(slug: string, token: string | null) {
  return useQuery({
    enabled: Boolean(slug && token),
    queryKey: ["cliente", "fidelidad", slug, token],
    queryFn: ({ signal }) =>
      apiFetch<{ fidelidad: ClienteFidelidadData }>(
        `/api/cliente/fidelidad?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(token ?? "")}`,
        { signal },
      ),
    staleTime: 60_000,
  });
}
