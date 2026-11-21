import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateSucursal } from "./use-negocio-mutations";
import { useBranchWeeklySchedule, useSaveBranchWeeklySchedule } from "./use-negocio-horarios";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";
import type { Sucursal } from "@/lib/types";

interface UseModalSucursalFormParams {
  onClose: () => void;
  onSuccess?: () => void;
  sucursalToEdit?: Sucursal | null;
}

type Draft = { dias: number[]; apertura: string; cierre: string };
const EMPTY = {
  nombre: "", direccion: "", ciudad: "", estadoProvincia: "", codigoPostal: "", telefono: "", zonaHoraria: "America/Mexico_City",
};
const fromSucursal = (s?: Sucursal | null) => !s ? EMPTY : {
  nombre: s.nombre, direccion: s.direccion, ciudad: s.ciudad,
  estadoProvincia: s.estado_provincia ?? "", codigoPostal: s.codigo_postal ?? "",
  telefono: s.telefono, zonaHoraria: s.zona_horaria || "America/Mexico_City",
};

export function useModalSucursalForm({ onClose, onSuccess, sucursalToEdit }: UseModalSucursalFormParams) {
  const queryClient = useQueryClient();
  const createSucursal = useCreateSucursal();
  const saveSchedule = useSaveBranchWeeklySchedule();
  const { data: branchSchedule, isLoading: isScheduleLoading } = useBranchWeeklySchedule(sucursalToEdit?.id);

  const editKey = sucursalToEdit?.id ?? "new";
  const [state, setState] = useState<{ key: string; fields: typeof EMPTY; draft: Draft | null } | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const active = state?.key === editKey ? state : null;
  const fields = active?.fields ?? fromSucursal(sucursalToEdit);
  const rows = branchSchedule?.horarios ?? [];
  const diasApertura = active?.draft?.dias ?? (rows.length > 0 ? [...new Set(rows.map((h) => h.dia_semana))] : [1, 2, 3, 4, 5, 6]);
  const horaApertura = active?.draft?.apertura ?? (rows[0]?.hora_apertura.slice(0, 5) || "09:00");
  const horaCierre = active?.draft?.cierre ?? (rows[0]?.hora_cierre.slice(0, 5) || "18:00");

  const setField = <K extends keyof typeof EMPTY>(key: K) => (val: string) =>
    setState({ key: editKey, fields: { ...fields, [key]: val }, draft: active?.draft ?? null });
  const updateDraft = (patch: Partial<Draft>) =>
    setState({ key: editKey, fields, draft: { dias: diasApertura, apertura: horaApertura, cierre: horaCierre, ...patch } });
  const toggleDia = (dia: number) =>
    updateDraft({ dias: diasApertura.includes(dia) ? diasApertura.filter((d) => d !== dia) : [...diasApertura, dia] });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.nombre.trim() || !fields.direccion.trim() || !fields.ciudad.trim() || !fields.telefono.trim())
      return void notify.warning("Campos incompletos", "Por favor completa todos los campos requeridos.");
    if (sucursalToEdit && diasApertura.length === 0)
      return void notify.warning("Horario requerido", "Selecciona al menos un día de apertura.");
    if (sucursalToEdit && horaApertura >= horaCierre)
      return void notify.warning("Horario inválido", "La hora de cierre debe ser posterior a la apertura.");

    const basePayload = {
      nombre: fields.nombre.trim(), direccion: fields.direccion.trim(),
      ciudad: fields.ciudad.trim(), telefono: fields.telefono.trim(), zona_horaria: fields.zonaHoraria,
    };
    try {
      setIsUpdating(true);
      if (sucursalToEdit) {
        await apiFetch<{ sucursal: Sucursal }>("/api/negocio/sucursales", {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: sucursalToEdit.id, ...basePayload, estado_provincia: fields.estadoProvincia.trim(), codigo_postal: fields.codigoPostal.trim() }),
        });
        await queryClient.invalidateQueries({ queryKey: ["negocio", "sucursales"] });
        const horarios = [...new Set(diasApertura)].sort((a, b) => a - b).map((dia_semana) => ({ dia_semana, hora_apertura: horaApertura, hora_cierre: horaCierre }));
        await saveSchedule.mutateAsync({ sucursalId: sucursalToEdit.id, horarios });
        notify.success("Sucursal actualizada", "Los datos y el horario de la sucursal fueron guardados.");
      } else {
        await createSucursal.mutateAsync({
          ...basePayload, estado_provincia: fields.estadoProvincia.trim() || undefined,
          codigo_postal: fields.codigoPostal.trim() || undefined, activa: true,
        });
        notify.success("Sucursal creada", "La sucursal está lista para recibir citas.");
      }
      setState(null);
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      notify.error(err, sucursalToEdit ? "No se pudo actualizar la sucursal." : "No se pudo crear la sucursal.");
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    ...fields, setNombre: setField("nombre"), setDireccion: setField("direccion"), setCiudad: setField("ciudad"),
    setEstadoProvincia: setField("estadoProvincia"), setCodigoPostal: setField("codigoPostal"),
    setTelefono: setField("telefono"), setZonaHoraria: setField("zonaHoraria"),
    diasApertura, toggleDia, horaApertura, setHoraApertura: (apertura: string) => updateDraft({ apertura }),
    horaCierre, setHoraCierre: (cierre: string) => updateDraft({ cierre }),
    resetForm: () => setState(null), isScheduleLoading,
    isSubmitting: createSucursal.isPending || saveSchedule.isPending || isUpdating, handleSubmit,
  };
}
