import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";

export interface DisponibilidadParams {
  sucursalId?: string;
  servicioId?: string;
  fecha?: string;
  profesionalId?: string;
  priority?: "high" | "low" | "auto";
  incluirSugerencias?: boolean;
}

export interface DisponibilidadResponse {
  horarios: string[];
  disponiblesPorHora?: Record<string, string[]>;
  proximasFechasDisponibles?: string[];
}

export function useDisponibilidad(params: DisponibilidadParams) {
  return useQuery({
    queryKey: [
      "cliente",
      "disponibilidad",
      params.sucursalId,
      params.servicioId,
      params.fecha,
      params.profesionalId,
    ],
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) => {
      const searchParams = new URLSearchParams();
      if (params.sucursalId) searchParams.set("sucursalId", params.sucursalId);
      if (params.servicioId) searchParams.set("servicioId", params.servicioId);
      if (params.fecha) searchParams.set("fecha", params.fecha);
      if (params.profesionalId) searchParams.set("profesionalId", params.profesionalId);
      if (params.incluirSugerencias) searchParams.set("incluirSugerencias", "1");
      const qs = searchParams.toString();
      return apiFetch<DisponibilidadResponse>(`/api/cliente/disponibilidad?${qs}`, {
        signal,
        priority: params.priority,
      });
    },
    enabled: Boolean(params.sucursalId && params.servicioId && params.fecha),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function groupHorariosByDayPeriod(horarios: string[]) {
  const slotsManana: string[] = [];
  const slotsTarde: string[] = [];
  const slotsNoche: string[] = [];
  for (const h of horarios) {
    const hour = parseInt(h.split(":")[0], 10);
    if (hour < 12) slotsManana.push(h);
    else if (hour < 18) slotsTarde.push(h);
    else slotsNoche.push(h);
  }
  return { slotsManana, slotsTarde, slotsNoche };
}
