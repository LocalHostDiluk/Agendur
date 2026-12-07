import { useQuery, useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";

const STALE_MS = 30 * 1000;
const WEEKLY_CACHE = { staleTime: 5 * 60 * 1000, gcTime: 15 * 60 * 1000 } as const;
type QueryCtx = { signal?: AbortSignal };
const putJson = <T>(url: string, body: unknown) =>
  apiFetch<T>(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const invalidateAll = (qc: ReturnType<typeof useQueryClient>, keys: QueryKey[]) =>
  keys.forEach((queryKey) => qc.invalidateQueries({ queryKey }));

export interface SpecialSchedule {
  id: string; fecha: string; cerrado: boolean; inicio: string | null; fin: string | null; motivo: string | null;
}

export interface SaveSpecialScheduleInput {
  tipo: "sucursal" | "profesional"; recursoId: string; fecha: string; cerrado: boolean;
  motivo?: string; bloques: { inicio: string; fin: string }[];
}

export interface BranchScheduleItem { dia_semana: number; hora_apertura: string; hora_cierre: string; }

export interface ProfessionalScheduleItem { dia_semana: number; hora_inicio: string; hora_fin: string; }

export function useSpecialSchedules(tipo: SaveSpecialScheduleInput["tipo"], recursoId?: string) {
  return useQuery({
    queryKey: ["negocio", "horarios-especiales", tipo, recursoId],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{ excepciones: SpecialSchedule[] }>(`/api/negocio/horarios-especiales?tipo=${tipo}&recursoId=${encodeURIComponent(recursoId!)}`, { signal }),
    enabled: Boolean(recursoId), staleTime: STALE_MS,
  });
}

export function useSaveSpecialSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveSpecialScheduleInput) => putJson<{ excepciones: SpecialSchedule[] }>("/api/negocio/horarios-especiales", input),
    onSuccess: (_d, input) => invalidateAll(qc, [["negocio", "horarios-especiales", input.tipo, input.recursoId], ["cliente", "disponibilidad"]]),
  });
}

export function useDeleteSpecialSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Pick<SaveSpecialScheduleInput, "tipo" | "recursoId" | "fecha">) =>
      apiFetch<{ deleted: boolean }>(`/api/negocio/horarios-especiales?tipo=${input.tipo}&recursoId=${encodeURIComponent(input.recursoId)}&fecha=${input.fecha}`, { method: "DELETE" }),
    onSuccess: (_d, input) => invalidateAll(qc, [["negocio", "horarios-especiales", input.tipo, input.recursoId], ["cliente", "disponibilidad"]]),
  });
}

export function useBranchWeeklySchedule(sucursalId?: string) {
  return useQuery({
    queryKey: ["negocio", "horarios-sucursal", sucursalId],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{ horarios: BranchScheduleItem[] }>(`/api/negocio/sucursales/horarios?sucursalId=${encodeURIComponent(sucursalId!)}`, { signal }),
    enabled: Boolean(sucursalId), ...WEEKLY_CACHE,
  });
}

export function useSaveBranchWeeklySchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { sucursalId: string; horarios: BranchScheduleItem[] }) =>
      putJson<{ horarios: BranchScheduleItem[] }>("/api/negocio/sucursales/horarios", input),
    onSuccess: (_d, input) => invalidateAll(qc, [["negocio", "horarios-sucursal", input.sucursalId], ["cliente", "disponibilidad"]]),
  });
}

export function useProfessionalWeeklySchedule(
  profesionalId?: string,
  initialHorarios?: ProfessionalScheduleItem[],
) {
  const hasInitial = Array.isArray(initialHorarios);
  return useQuery({
    queryKey: ["negocio", "horarios-profesional", profesionalId],
    queryFn: ({ signal }: QueryCtx = {}) =>
      apiFetch<{ horarios: ProfessionalScheduleItem[] }>(
        `/api/negocio/profesionales/horarios?profesionalId=${encodeURIComponent(profesionalId!)}`,
        { signal },
      ),
    enabled: Boolean(profesionalId) && !hasInitial,
    ...(hasInitial ? { initialData: { horarios: initialHorarios } } : {}),
    ...WEEKLY_CACHE,
  });
}

export function useSaveProfessionalWeeklySchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { profesionalId: string; horarios: ProfessionalScheduleItem[] }) =>
      putJson<{ horarios: ProfessionalScheduleItem[] }>("/api/negocio/profesionales/horarios", input),
    onSuccess: (_d, input) =>
      invalidateAll(qc, [["negocio", "horarios-profesional", input.profesionalId], ["negocio", "profesionales"], ["cliente", "catalogo"], ["cliente", "disponibilidad"]]),
  });
}
