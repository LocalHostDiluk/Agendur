import { useState } from "react";
import { useCreateServicio, useUpdateServicio } from "./use-negocio-mutations";
import { getServicioDuracion } from "@/lib/utils/sucursales-formatters";
import { notify } from "@/lib/utils/toast";
import type { Servicio } from "@/lib/types";

interface UseModalServicioFormParams {
  onClose: () => void;
  onSuccess?: () => void;
  servicioToEdit?: Servicio | null;
}

interface ServicioFields {
  nombre: string;
  descripcion: string;
  duracionMinutos: number | string;
  bufferMinutos: number | string;
  precio: number | string;
}

const EMPTY: ServicioFields = { nombre: "", descripcion: "", duracionMinutos: 30, bufferMinutos: 0, precio: "" };
const fromServicio = (s?: Servicio | null): ServicioFields => !s ? EMPTY : {
  nombre: s.nombre,
  descripcion: s.descripcion ?? "",
  duracionMinutos: getServicioDuracion(s),
  bufferMinutos: s.buffer_minutos ?? 0,
  precio: s.precio,
};

export function useModalServicioForm({ onClose, onSuccess, servicioToEdit }: UseModalServicioFormParams) {
  const createServicio = useCreateServicio();
  const updateServicio = useUpdateServicio();
  const editKey = servicioToEdit?.id ?? "new";
  const [state, setState] = useState<{ key: string; fields: ServicioFields } | null>(null);

  const fields = state?.key === editKey ? state.fields : fromServicio(servicioToEdit);
  const setField = <K extends keyof ServicioFields>(key: K) => (val: ServicioFields[K]) =>
    setState({ key: editKey, fields: { ...fields, [key]: val } });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.nombre.trim()) return void notify.warning("Nombre obligatorio", "Por favor ingresa el nombre del servicio.");

    const duracion = Number(fields.duracionMinutos);
    if (!duracion || isNaN(duracion) || duracion <= 0) {
      return void notify.warning("Duración inválida", "La duración debe ser un número mayor a 0 minutos.");
    }
    const numPrecio = Number(fields.precio);
    if (fields.precio === "" || isNaN(numPrecio) || numPrecio < 0) {
      return void notify.warning("Precio inválido", "El precio debe ser un número mayor o igual a 0.");
    }
    const buffer = Number(fields.bufferMinutos);
    if (fields.bufferMinutos === "" || !Number.isInteger(buffer) || buffer < 0) {
      return void notify.warning("Tiempo entre citas inválido", "El tiempo entre citas debe ser un entero mayor o igual a 0 minutos.");
    }

    try {
      if (servicioToEdit) {
        await updateServicio.mutateAsync({
          id: servicioToEdit.id, nombre: fields.nombre.trim(), duracion_minutos: duracion,
          buffer_minutos: buffer, precio: numPrecio, descripcion: fields.descripcion.trim() || null,
        });
        notify.success("Servicio actualizado", "Los cambios del servicio se guardaron correctamente.");
      } else {
        await createServicio.mutateAsync({
          nombre: fields.nombre.trim(), duracion_minutos: duracion, buffer_minutos: buffer,
          precio: numPrecio, descripcion: fields.descripcion.trim() || undefined,
        });
        notify.success("Servicio creado", "El servicio ya está disponible en tu catálogo.");
      }
      setState(null);
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      notify.error(err, servicioToEdit ? "No se pudo actualizar el servicio." : "No se pudo registrar el servicio.");
    }
  };

  return {
    ...fields,
    setNombre: setField("nombre"),
    setDescripcion: setField("descripcion"),
    setDuracionMinutos: setField("duracionMinutos"),
    setBufferMinutos: setField("bufferMinutos"),
    setPrecio: setField("precio"),
    resetForm: () => setState(null),
    isSubmitting: createServicio.isPending || updateServicio.isPending,
    handleSubmit,
  };
}
