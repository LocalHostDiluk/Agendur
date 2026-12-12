import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { Cita, ComprobantePublicoCita } from "@/lib/types";

export interface CrearReservaInput {
  sucursalId: string;
  servicioId: string;
  profesionalId: string;
  /** Otros profesionales disponibles a esa hora; el servidor los prueba si el primero se ocupa. */
  profesionalesAlternos?: string[];
  clienteNombre: string;
  clienteApellido: string;
  clientePhone?: string | null;
  clienteEmail?: string | null;
  fecha: string;
  hora: string;
  notasCliente?: string;
  aceptaPrivacidad: boolean;
  aceptaPoliticaCancelacion?: boolean;
  turnstileToken?: string;
  idempotencyKey?: string;
  /** Con anticipo habilitado: pagar el total en línea en lugar del anticipo. */
  pagarTotal?: boolean;
}

export function useCrearReserva() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reserva: CrearReservaInput) =>
      apiFetch<{ cita: Cita; checkoutUrl?: string | null }>("/api/cliente/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reserva),
      }),
    meta: { skipGlobalErrorToast: true },
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cliente", "disponibilidad"] });
    },
  });
}

export function useCancelarReservaPublica(token?: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (turnstileToken?: string) => {
      if (!token) throw new Error("Falta el enlace autorizado de la cita.");
      return apiFetch<{ data: ComprobantePublicoCita }>(
        `/api/cliente/reservas/${encodeURIComponent(token)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accion: "cancelar",
            ...(turnstileToken ? { turnstileToken } : {}),
          }),
        },
      );
    },
    meta: { skipGlobalErrorToast: true },
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cliente", "disponibilidad"] });
    },
  });
}

/** Reanudar pago: obtiene la URL del Checkout abierto de una cita con anticipo pendiente. */
export function useReanudarPagoReserva(token?: string | null) {
  return useMutation({
    mutationFn: () => {
      if (!token) throw new Error("Falta el enlace autorizado de la cita.");
      return apiFetch<{ data: { checkoutUrl: string } }>(`/api/cliente/reservas/${encodeURIComponent(token)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "pagar" }),
      });
    },
    meta: { skipGlobalErrorToast: true },
    retry: false,
  });
}
