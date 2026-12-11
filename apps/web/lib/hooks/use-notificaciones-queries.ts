"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { NotificacionCanal, NotificacionEnvioItem, NotificacionEvento, NotificacionesConfig, NotificacionesProveedoresEstado } from "@/lib/types";

const CONFIG_KEY = ["negocio", "notificaciones"] as const;
const HISTORIAL_KEY = ["negocio", "notificaciones", "historial"] as const;
const JSON_HEADERS = { "Content-Type": "application/json" };

type ConfigApiResponse = NotificacionesConfig | { configuracion?: NotificacionesConfig; config?: NotificacionesConfig; proveedoresEstado?: NotificacionesProveedoresEstado };
type HistorialApiResponse = NotificacionEnvioItem[] | { envios?: NotificacionEnvioItem[]; historial?: NotificacionEnvioItem[]; items?: NotificacionEnvioItem[] };

function unwrapConfig(raw: ConfigApiResponse): NotificacionesConfig {
  if ("plantillas" in raw) return raw;
  const inner = raw.configuracion ?? raw.config;
  if (!inner) throw new Error("Respuesta de notificaciones inválida.");
  return raw.proveedoresEstado && !inner.proveedoresEstado ? { ...inner, proveedoresEstado: raw.proveedoresEstado } : inner;
}

function unwrapHistorial(raw: HistorialApiResponse): NotificacionEnvioItem[] {
  return Array.isArray(raw) ? raw : (raw.envios ?? raw.historial ?? raw.items ?? []);
}

export function useNotificacionesConfig(enabled = true) {
  return useQuery({
    enabled,
    queryKey: CONFIG_KEY,
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) => apiFetch<ConfigApiResponse>("/api/negocio/notificaciones", { signal }),
    select: unwrapConfig,
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useUpdateNotificacionesConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<NotificacionesConfig, "proveedoresEstado">) =>
      apiFetch<ConfigApiResponse>("/api/negocio/notificaciones", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(payload) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CONFIG_KEY });
    },
  });
}

export function useEnviarPruebaNotificacion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { canal: NotificacionCanal; evento: NotificacionEvento; destino: string }) =>
      apiFetch<{ ok?: boolean; message?: string; envio?: NotificacionEnvioItem }>("/api/negocio/notificaciones/prueba", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HISTORIAL_KEY });
    },
  });
}

export function useNotificacionesHistorial(enabled = true) {
  return useQuery({
    enabled,
    queryKey: HISTORIAL_KEY,
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) => apiFetch<HistorialApiResponse>("/api/negocio/notificaciones/historial", { signal }),
    select: unwrapHistorial,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}
