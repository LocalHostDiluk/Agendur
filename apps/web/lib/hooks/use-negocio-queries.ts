import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { NegocioConfig, Profesional, Servicio, Sucursal } from "@/lib/types";
import type { SubscriptionUsageStats } from "@/lib/payments/types";

const CATALOG_CACHE = { staleTime: 5 * 60 * 1000, gcTime: 15 * 60 * 1000 } as const;
type QueryCtx = { signal?: AbortSignal };

export function useSucursales() {
  return useQuery({
    queryKey: ["negocio", "sucursales"],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{ sucursales: Sucursal[] }>("/api/negocio/sucursales", { signal }),
    ...CATALOG_CACHE,
  });
}

export function useSuscripcion(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["negocio", "suscripcion"],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{ data: SubscriptionUsageStats }>("/api/negocio/suscripcion", { signal }),
    ...CATALOG_CACHE,
  });
}

export function useConfiguracion(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["negocio", "configuracion"],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{
        configuracion: Omit<NegocioConfig, "whatsappNotificaciones"> & {
          id?: string;
          monedaPrincipal?: string;
          logoUrl?: string | null;
        };
      }>("/api/negocio/configuracion", { signal }),
    ...CATALOG_CACHE,
  });
}

export function useServicios() {
  return useQuery({
    queryKey: ["negocio", "servicios"],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{ servicios: Servicio[] }>("/api/negocio/servicios", { signal }),
    ...CATALOG_CACHE,
  });
}

export interface PersonalMiembro {
  id: string;
  kind: "collaborator" | "professional";
  usuarioId: string | null;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string | null;
  rol: "manager" | "receptionist" | "professional";
  sucursalId: string | null;
  activo: boolean;
  pausadoPorPlan?: boolean;
  servicioIds: string[];
}

export function usePersonal(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["negocio", "personal"],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{ personal: PersonalMiembro[] }>("/api/negocio/personal", { signal }),
    ...CATALOG_CACHE,
  });
}

export function useProfesionales(filtros?: { sucursalId?: string; activo?: boolean }) {
  return useQuery({
    queryKey: ["negocio", "profesionales", filtros],
    queryFn: ({ signal }: QueryCtx = {}) => {
      const searchParams = new URLSearchParams();
      if (filtros?.sucursalId && filtros.sucursalId !== "todas") {
        searchParams.set("sucursalId", filtros.sucursalId);
      }
      if (filtros?.activo !== undefined) {
        searchParams.set("activo", String(filtros.activo));
      }
      const qs = searchParams.toString();
      return apiFetch<{ profesionales: (Profesional & { serviciosIds: string[] })[] }>(
        `/api/negocio/profesionales${qs ? `?${qs}` : ""}`,
        { signal },
      );
    },
    ...CATALOG_CACHE,
  });
}
