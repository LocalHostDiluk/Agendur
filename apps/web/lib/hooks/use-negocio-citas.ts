import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { Cita, EstadoCita } from "@/lib/types";

export interface CitasFiltros {
  sucursalId?: string;
  fechaInicio?: string;
  fechaFin?: string;
  estado?: EstadoCita;
}

export function useCitasNegocio(filtros?: CitasFiltros) {
  return useQuery({
    queryKey: ["negocio", "citas", filtros],
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) => {
      const searchParams = new URLSearchParams();
      if (filtros?.sucursalId)
        searchParams.set("sucursalId", filtros.sucursalId);
      if (filtros?.fechaInicio)
        searchParams.set("fechaInicio", filtros.fechaInicio);
      if (filtros?.fechaFin) searchParams.set("fechaFin", filtros.fechaFin);
      if (filtros?.estado) searchParams.set("estado", filtros.estado);
      const qs = searchParams.toString();
      return apiFetch<{ citas: Cita[] }>(
        `/api/negocio/citas${qs ? `?${qs}` : ""}`,
        { signal },
      );
    },
    staleTime: 30 * 1000,
  });
}

export interface CreateCitaManualInput {
  sucursalId: string;
  servicioId: string;
  profesionalId: string;
  fecha: string;
  hora: string;
  clienteNombre: string;
  clienteApellido: string;
  clientePhone?: string | null;
  clienteEmail?: string | null;
  notasCliente?: string | null;
}

export function useCreateCitaManual() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCitaManualInput) =>
      apiFetch<{ cita: Cita }>("/api/negocio/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["negocio", "citas"] });
      queryClient.invalidateQueries({ queryKey: ["cliente", "disponibilidad"] });
    },
  });
}

export function useUpdateCitaEstado() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      citaId,
      nuevoEstado,
      notas,
      saldoCobradoLocal,
    }: {
      citaId: string;
      nuevoEstado?: EstadoCita;
      notas?: string;
      saldoCobradoLocal?: boolean;
    }) =>
      apiFetch<{ cita: Cita; aviso?: string }>("/api/negocio/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citaId,
          ...(nuevoEstado ? { nuevoEstado } : {}),
          ...(notas !== undefined ? { notas } : {}),
          ...(saldoCobradoLocal ? { saldoCobradoLocal } : {}),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["negocio", "citas"] });
      queryClient.invalidateQueries({ queryKey: ["cliente", "disponibilidad"] });
    },
  });
}
