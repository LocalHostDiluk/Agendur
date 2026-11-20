"use client";

import { useState, type FormEvent } from "react";
import { useCrearReserva } from "./use-reserva";
import { ApiClientError } from "@/lib/query/api-client";
import { triggerBookingConfetti } from "@/lib/utils/confetti";
import type { Cita, Negocio, Sucursal, Servicio } from "@/lib/types";

const normalizePhone = (raw: string) => raw.replace(/[\s\-().]/g, "").trim();
const SLOT_CONFLICT_MSG = "Ese horario acaba de ocuparse. Por favor elige otro horario disponible.";

export interface UseBookingFormOptions {
  negocio?: Negocio | null;
  sucursalActiva?: Sucursal;
  servicioActivo?: Servicio;
  profesionalActivo?: { id: string };
  profesionalesDisponibles?: Array<{ id: string }>;
  disponiblesPorHora?: Record<string, string[]>;
  fecha: string;
  horaDisponible: string;
  onSlotConflict?: () => Promise<void> | void;
}

export function useBookingForm({
  negocio, sucursalActiva, servicioActivo, profesionalActivo,
  profesionalesDisponibles = [], disponiblesPorHora, fecha, horaDisponible, onSlotConflict,
}: UseBookingFormOptions) {
  const reserva = useCrearReserva();
  const [nombre, setNombre] = useState(""); const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState(""); const [email, setEmail] = useState("");
  const [notas, setNotas] = useState(""); const [privacidad, setPrivacidad] = useState(false);
  const [cancelacion, setCancelacion] = useState(false); const [error, setError] = useState("");
  const [cita, setCita] = useState<Cita | null>(null); const [showCancelInfo, setShowCancelInfo] = useState(false);

  const isDatosValid = Boolean(
    nombre.trim() && apellido.trim() && (!negocio?.email_cliente_requerido || email.trim()) &&
    (!negocio?.telefono_cliente_requerido || normalizePhone(telefono)) &&
    privacidad && (!negocio?.politica_cancelacion?.trim() || cancelacion),
  );

  async function handleBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!negocio || !sucursalActiva || !servicioActivo || !fecha || !horaDisponible) {
      setError("Por favor completa todos los pasos de la cita antes de confirmar.");
      return;
    }
    const horaProfs = disponiblesPorHora?.[horaDisponible];
    const candidatos = profesionalActivo?.id
      ? [profesionalActivo.id]
      : Array.isArray(horaProfs)
        ? profesionalesDisponibles.filter((p) => horaProfs.includes(p.id)).map((p) => p.id)
        : profesionalesDisponibles.map((p) => p.id);
    if (candidatos.length === 0) {
      if (!profesionalActivo?.id && profesionalesDisponibles.length > 0) {
        setError(SLOT_CONFLICT_MSG);
        await onSlotConflict?.();
      } else {
        setError("No hay personal disponible para este servicio en esta fecha.");
      }
      return;
    }
    const payload = {
      sucursalId: sucursalActiva.id, servicioId: servicioActivo.id, fecha, hora: horaDisponible,
      clienteNombre: nombre.trim(), clienteApellido: apellido.trim(),
      clientePhone: normalizePhone(telefono) || null, clienteEmail: email.trim() || null,
      notasCliente: negocio.notas_cliente_habilitadas ? notas.trim() : undefined,
      aceptaPrivacidad: privacidad, aceptaPoliticaCancelacion: cancelacion,
    };
    for (let i = 0; i < candidatos.length; i++) {
      try {
        const result = await reserva.mutateAsync({ ...payload, profesionalId: candidatos[i] });
        setCita(result.cita);
        triggerBookingConfetti();
        return;
      } catch (cause) {
        const isConflict = cause instanceof ApiClientError && cause.status === 409;
        if (isConflict && i < candidatos.length - 1) continue;
        setError(isConflict ? SLOT_CONFLICT_MSG : (cause instanceof Error ? cause.message : "No se pudo completar la reserva. Intenta de nuevo."));
        if (isConflict) await onSlotConflict?.();
        return;
      }
    }
  }

  return {
    nombre, setNombre, apellido, setApellido, telefono, setTelefono, email, setEmail,
    notas, setNotas, privacidad, setPrivacidad, cancelacion, setCancelacion, error, setError,
    cita, setCita, showCancelInfo, setShowCancelInfo, isDatosValid, handleBooking, reserva, isPending: reserva.isPending,
  };
}
