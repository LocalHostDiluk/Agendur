import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { FidelidadResumen, FidelidadTarjeta } from "@/lib/types";

export interface FidelidadClienteOption { id: string; nombre: string; apellido: string | null }

export function useFidelidadNegocio(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["negocio", "fidelidad"],
    queryFn: ({ signal }) =>
      apiFetch<{ tarjetas: FidelidadResumen[]; clientes: FidelidadClienteOption[] }>(
        "/api/negocio/fidelidad",
        { signal },
      ),
    staleTime: 60_000,
  });
}

export function useAsegurarTarjetaFidelidad() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { clienteId: string }) =>
      apiFetch<{ tarjeta: FidelidadTarjeta; created: boolean }>("/api/negocio/fidelidad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["negocio", "fidelidad"] }); },
  });
}

export function useValidarVisitaFidelidad() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { token?: string; codigo?: string; citaId?: string }) =>
      apiFetch<{ tarjeta: FidelidadTarjeta; alreadyCounted: boolean }>("/api/negocio/fidelidad/validar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["negocio", "fidelidad"] }); },
  });
}

export function useRegenerarCodigoFidelidad() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { tarjetaId: string }) =>
      apiFetch<{ tarjeta: FidelidadTarjeta }>("/api/negocio/fidelidad/codigo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["negocio", "fidelidad"] }); },
  });
}
