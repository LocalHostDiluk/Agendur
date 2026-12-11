import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Profesional, Sucursal, Servicio, UnifiedColaborador } from "@/lib/types";
import { apiFetch } from "@/lib/query/api-client";
import { buildUniformProfessionalSchedule } from "@/lib/schedules/professional";
import { notify } from "@/lib/utils/toast";
import type { ProfessionalScheduleItem } from "./use-negocio-horarios";

interface UseModalColaboradorEditParams {
  colaborador: UnifiedColaborador; sucursales: Sucursal[]; servicios: Servicio[];
  onClose: () => void; onColaboradorActualizado?: (colaborador: UnifiedColaborador) => void;
}

function getInitialSchedule(colaborador: UnifiedColaborador) {
  const rows = colaborador.horarios;
  if (rows?.length) {
    return { dias: [...new Set(rows.map((h) => h.dia_semana))], inicio: rows[0].hora_inicio.slice(0, 5) || "09:00", fin: rows[0].hora_fin.slice(0, 5) || "18:00" };
  }
  return { dias: colaborador.dias_laborables?.length ? colaborador.dias_laborables : [1, 2, 3, 4, 5, 6], inicio: colaborador.hora_inicio?.slice(0, 5) || "09:00", fin: colaborador.hora_fin?.slice(0, 5) || "18:00" };
}

const JSON_HEADERS = { "Content-Type": "application/json" };

const ROL_MAP_EDIT: Record<string, "manager" | "receptionist"> = {
  Administrador: "manager",
  Gerente: "manager",
  manager: "manager",
  Recepcionista: "receptionist",
  receptionist: "receptionist",
};
const ETIQUETA_ROL: Record<string, string> = { manager: "Administrador", receptionist: "Recepcionista", professional: "Especialista" };

function esProfesional(colaborador: UnifiedColaborador): boolean {
  return colaborador.kind === "professional" || colaborador.rol === "professional";
}

function rolParaBackend(rol: string): "manager" | "receptionist" | string {
  return ROL_MAP_EDIT[rol] ?? rol;
}

export function useModalColaboradorEdit({
  colaborador, sucursales, servicios, onClose, onColaboradorActualizado,
}: UseModalColaboradorEditParams) {
  const initialSchedule = getInitialSchedule(colaborador);
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState(colaborador.nombre || "");
  const [apellido, setApellido] = useState(colaborador.apellido || "");
  const [sucursalId, setSucursalId] = useState(colaborador.sucursal_id || sucursales[0]?.id || "");
  const [email, setEmail] = useState(colaborador.email || "");
  const [telefono, setTelefono] = useState(colaborador.telefono || "");
  const [avatarUrl, setAvatarUrl] = useState(colaborador.avatar_url || colaborador.avatarUrl || "");
  const [rol, setRol] = useState(colaborador.cargo || ETIQUETA_ROL[colaborador.rol ?? ""] || colaborador.rol || "Especialista");
  const [selectedServicios, setSelectedServicios] = useState<string[]>(colaborador.serviciosIds || []);
  const [activo, setActivo] = useState(colaborador.activo !== false);
  const [diasLaborables, setDiasLaborables] = useState<number[]>(initialSchedule.dias);
  const [horaInicio, setHoraInicio] = useState(initialSchedule.inicio);
  const [horaFin, setHoraFin] = useState(initialSchedule.fin);

  const isProf = esProfesional(colaborador);

  const saveMutation = useMutation({
    mutationFn: async (horarios: ProfessionalScheduleItem[]) => {
      if (isProf) {
        return Promise.all([
          apiFetch<{ profesional: Profesional & { serviciosIds: string[] } }>("/api/negocio/profesionales", {
            method: "PATCH", headers: JSON_HEADERS,
            body: JSON.stringify({ id: colaborador.id, kind: "professional", nombre: nombre.trim(), apellido: apellido.trim(), sucursal_id: sucursalId, cargo: rol, email: email.trim() || null, telefono: telefono.trim() || null, avatar_url: avatarUrl || null, serviciosIds: selectedServicios, activo }),
          }),
          apiFetch<{ horarios: ProfessionalScheduleItem[] }>("/api/negocio/profesionales/horarios", {
            method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ profesionalId: colaborador.id, horarios }),
          }),
        ]);
      }
      return apiFetch<{ personal: unknown }>("/api/negocio/personal", {
        method: "PATCH", headers: JSON_HEADERS,
        body: JSON.stringify({ id: colaborador.id, kind: "collaborator", nombre: nombre.trim(), apellido: apellido.trim(), sucursalId, rol: rolParaBackend(rol), email: email.trim() || null, telefono: telefono.trim() || null, activo }),
      });
    },
    onSuccess: () => {
      if (isProf) {
        [["negocio", "profesionales"], ["negocio", "suscripcion"], ["negocio", "horarios-profesional", colaborador.id], ["cliente", "catalogo"], ["cliente", "disponibilidad"]]
          .forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
      } else {
        [["negocio", "personal"], ["negocio", "profesionales"]]
          .forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
      }
    },
  });

  const toggleServicio = (id: string) => setSelectedServicios((p) => (p.includes(id) ? p.filter((s) => s !== id) : [...p, id]));
  const selectAllServicios = () => setSelectedServicios(selectedServicios.length === servicios.length ? [] : servicios.map((s) => s.id));
  const toggleDia = (dia: number) => setDiasLaborables((p) => (p.includes(dia) ? p.filter((d) => d !== dia) : [...p, dia]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return void notify.warning("Campo requerido", "El nombre es obligatorio.");
    if (!apellido.trim()) return void notify.warning("Campo requerido", "El apellido es obligatorio.");
    if (!sucursalId) return void notify.warning("Campo requerido", "Selecciona una sucursal para el colaborador.");
    if (!isProf && !ROL_MAP_EDIT[rol]) return void notify.warning("Rol inválido", "Un gerente o recepcionista no puede pasar a especialista desde aquí. Dalo de alta como profesional.");
    if (isProf && ROL_MAP_EDIT[rol] && rol !== colaborador.cargo) return void notify.warning("Rol sin acceso", "Cambiar el cargo no da acceso de gerente o recepcionista. Agrégalo con \"Nuevo colaborador\" usando el mismo correo y ese rol.");
    if (diasLaborables.length === 0) return void notify.warning("Horario requerido", "Selecciona al menos un día laboral.");
    if (horaInicio >= horaFin) return void notify.warning("Horario inválido", "La hora de salida debe ser posterior a la entrada.");

    const horariosPayload = buildUniformProfessionalSchedule(diasLaborables, horaInicio, horaFin);
    try {
      const result = await saveMutation.mutateAsync(horariosPayload);
      if (isProf) {
        const [{ profesional: updated }, scheduleRes] = await result as unknown as [{ profesional: Profesional & { serviciosIds: string[] } }, { horarios: ProfessionalScheduleItem[] }];
        const nextHorarios = scheduleRes?.horarios ?? horariosPayload;
        notify.success("Colaborador actualizado", `Se guardaron los cambios para ${updated.nombre} ${updated.apellido ?? ""}.`);
        onColaboradorActualizado?.({
          ...colaborador, nombre: updated.nombre, apellido: updated.apellido ?? "", sucursal_id: updated.sucursal_id ?? sucursalId,
          email: updated.email || null, telefono: updated.telefono || null, avatar_url: updated.avatar_url || null,
          cargo: updated.cargo || rol, rol: updated.cargo || rol, serviciosIds: updated.serviciosIds ?? selectedServicios,
          activo: updated.activo ?? activo, horarios: nextHorarios, hora_inicio: horaInicio, hora_fin: horaFin, dias_laborables: diasLaborables,
        });
      } else {
        notify.success("Colaborador actualizado", `Se guardaron los cambios para ${nombre} ${apellido}.`);
        onColaboradorActualizado?.({
          ...colaborador, nombre: nombre.trim(), apellido: apellido.trim(), sucursal_id: sucursalId,
          email: email.trim() || null, telefono: telefono.trim() || null, avatar_url: avatarUrl || null,
          cargo: rol, rol: rolParaBackend(rol) as "manager" | "receptionist", serviciosIds: [],
          activo, horarios: [], hora_inicio: horaInicio, hora_fin: horaFin, dias_laborables: diasLaborables,
        });
      }
      onClose();
    } catch (err: unknown) {
      notify.error("No se pudo actualizar", err instanceof Error ? err.message : "Error al actualizar colaborador.");
    }
  };

  return {
    nombre, setNombre, apellido, setApellido, sucursalId, setSucursalId,
    email, setEmail, telefono, setTelefono, avatarUrl, setAvatarUrl,
    rol, setRol, selectedServicios, toggleServicio, selectAllServicios,
    activo, setActivo, diasLaborables, setDiasLaborables, toggleDia, horaInicio, setHoraInicio,
    horaFin, setHoraFin, isPending: saveMutation.isPending, handleSubmit,
  };
}
