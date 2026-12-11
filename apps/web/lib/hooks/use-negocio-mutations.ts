import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { CreateProfesionalPayload, NegocioConfig, Profesional, Servicio, Sucursal, UpdateProfesionalPayload } from "@/lib/types";
import type { PersonalMiembro } from "./use-negocio-queries";

export type PersonalRol = "manager" | "receptionist" | "professional";

export interface CreatePersonalPayload {
  email: string;
  rol: PersonalRol;
  sucursalId?: string;
  nombre?: string;
  apellido?: string;
  telefono?: string;
  password?: string;
  servicioIds?: string[];
  horarios?: Array<{ dia_semana: number; hora_inicio: string; hora_fin: string }>;
}

export interface UpdatePersonalPayload {
  id: string;
  kind: "collaborator" | "professional";
  rol?: PersonalRol;
  sucursalId?: string;
  activo?: boolean;
}

const JSON_HEADERS = { "Content-Type": "application/json" };
// El listado de Personal lee ["negocio","personal"] y Sucursales muestra el conteo de profesionales activos.
const PROFESIONAL_KEYS = [["negocio", "profesionales"], ["negocio", "personal"], ["negocio", "sucursales"], ["negocio", "suscripcion"], ["cliente", "catalogo"]] as const;
const PERSONAL_KEYS = [["negocio", "personal"], ["negocio", "profesionales"], ["negocio", "sucursales"]] as const;

function useJsonMutation<TData, TVars>(url: string, method: "POST" | "PATCH" | "PUT", keys: readonly (readonly string[])[]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TVars) => apiFetch<TData>(url, { method, headers: JSON_HEADERS, body: JSON.stringify(payload) }),
    onSuccess: () => {
      for (const queryKey of keys) queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useUpdateConfiguracion() {
  return useJsonMutation<
    { configuracion: NegocioConfig & { id?: string; monedaPrincipal?: string; logoUrl?: string | null; portalColorAcento?: string | null } },
    Partial<NegocioConfig> & { monedaPrincipal?: string; logoUrl?: string | null; portalColorAcento?: string }
  >("/api/negocio/configuracion", "PUT", [["negocio", "configuracion"], ["auth", "me"]]);
}

export function useCreateSucursal() {
  return useJsonMutation<{ sucursal: Sucursal }, Partial<Sucursal> & { nombre: string; direccion: string; ciudad: string; telefono: string; primeraSucursal?: boolean }>(
    "/api/negocio/sucursales", "POST", [["negocio", "sucursales"], ["auth", "me"], ["negocio", "suscripcion"]],
  );
}

export function useCreateServicio() {
  return useJsonMutation<{ servicio: Servicio }, { nombre: string; duracion_minutos: number; buffer_minutos?: number; precio: number; descripcion?: string }>(
    "/api/negocio/servicios", "POST", [["negocio", "servicios"]],
  );
}

export function useUpdateServicio() {
  return useJsonMutation<{ servicio: Servicio }, Partial<Servicio> & { id: string }>(
    "/api/negocio/servicios", "PATCH", [["negocio", "servicios"]],
  );
}

export function useReordenarServicios() {
  return useJsonMutation<{ ordenados: number }, { ids: string[] }>("/api/negocio/servicios", "PUT", [["negocio", "servicios"], ["cliente", "catalogo"]]);
}

export function useCreateProfesional() {
  return useJsonMutation<{ profesional: Profesional & { serviciosIds: string[] } }, CreateProfesionalPayload>(
    "/api/negocio/profesionales", "POST", PROFESIONAL_KEYS,
  );
}

export function useUpdateProfesional() {
  return useJsonMutation<{ profesional: Profesional & { serviciosIds: string[] } }, UpdateProfesionalPayload>(
    "/api/negocio/profesionales", "PATCH", PROFESIONAL_KEYS,
  );
}

export function useDeleteProfesional() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<{ success: boolean; id: string }>(`/api/negocio/profesionales?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      for (const queryKey of PROFESIONAL_KEYS) queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useCreatePersonal() {
  return useJsonMutation<{ personal: PersonalMiembro }, CreatePersonalPayload>("/api/negocio/personal", "POST", PERSONAL_KEYS);
}

export function useUpdatePersonal() {
  return useJsonMutation<{ personal: PersonalMiembro }, UpdatePersonalPayload>("/api/negocio/personal", "PATCH", PERSONAL_KEYS);
}
