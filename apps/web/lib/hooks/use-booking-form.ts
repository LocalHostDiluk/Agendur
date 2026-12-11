"use client";

import { useRef, useState, type FormEvent } from "react";
import { useCrearReserva } from "./use-reserva";
import { ApiClientError } from "@/lib/query/api-client";
import { triggerBookingConfetti } from "@/lib/utils/confetti";
import { createClientIdempotencyKey, resolveBookingCandidates } from "@/lib/utils/booking-wizard";
import type { Cita, Negocio, Sucursal, Servicio } from "@/lib/types";

const normalizePhone = (raw: string) => raw.replace(/[\s\-().]/g, "").trim();
const SLOT_CONFLICT_MSG = "Ese horario acaba de ocuparse. Por favor elige otro horario disponible.";

export interface UseBookingFormOptions {
  negocio?: Negocio | null; sucursalActiva?: Sucursal; servicioActivo?: Servicio;
  profesionalActivo?: { id: string }; profesionalesDisponibles?: Array<{ id: string }>;
  disponiblesPorHora?: Record<string, string[]>; fecha: string; horaDisponible: string;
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
  const [cita, setCita] = useState<Cita | null>(null); const [gestionToken, setGestionToken] = useState<string | null>(null);
  const [showCancelInfo, setShowCancelInfo] = useState(false); const [pagarTotal, setPagarTotal] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState(""); const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const attemptRef = useRef<{ sig: string; key: string }>({ sig: "", key: "" });

  const isDatosValid = Boolean(
    nombre.trim() && apellido.trim() && (!negocio?.email_cliente_requerido || email.trim()) &&
    (!negocio?.telefono_cliente_requerido || normalizePhone(telefono)) &&
    privacidad && (!negocio?.politica_cancelacion?.trim() || cancelacion),
  );

  async function handleBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!negocio || !sucursalActiva || !servicioActivo || !fecha || !horaDisponible) {
      setError("Por favor completa todos los pasos de la cita antes de confirmar."); return;
    }
    const cleanPhone = normalizePhone(telefono) || null;
    const cleanEmail = email.trim() || null;
    if (!cleanPhone && !cleanEmail) {
      setError("Ingresa al menos un teléfono o correo electrónico de contacto.");
      if (typeof document?.getElementById === "function") document.getElementById("reserva-telefono")?.focus();
      return;
    }
    if (process.env.NODE_ENV !== "test" && !turnstileToken.trim()) {
      setError("Por favor completa la verificación de seguridad anti-spam."); return;
    }
    const candidatos = resolveBookingCandidates(profesionalActivo?.id, disponiblesPorHora?.[horaDisponible], profesionalesDisponibles);
    if (candidatos.length === 0) {
      if (!profesionalActivo?.id && profesionalesDisponibles.length > 0) { setError(SLOT_CONFLICT_MSG); await onSlotConflict?.(); }
      else setError("No hay personal disponible para este servicio en esta fecha.");
      return;
    }
    const sig = `${sucursalActiva.id}|${servicioActivo.id}|${fecha}|${horaDisponible}|${cleanPhone ?? ""}|${cleanEmail ?? ""}`;
    if (attemptRef.current.sig !== sig) attemptRef.current = { sig, key: createClientIdempotencyKey() };
    const payload = {
      sucursalId: sucursalActiva.id, servicioId: servicioActivo.id, fecha, hora: horaDisponible,
      clienteNombre: nombre.trim(), clienteApellido: apellido.trim(), clientePhone: cleanPhone, clienteEmail: cleanEmail,
      notasCliente: negocio.notas_cliente_habilitadas ? notas.trim() : undefined,
      aceptaPrivacidad: privacidad, aceptaPoliticaCancelacion: cancelacion,
      ...(negocio.anticipo_habilitado ? { pagarTotal } : {}),
      ...(turnstileToken ? { turnstileToken } : {}), idempotencyKey: attemptRef.current.key,
    };
    try {
      const result = await reserva.mutateAsync({ ...payload, profesionalId: candidatos[0], profesionalesAlternos: candidatos.slice(1) });
      // Con anticipo la cita queda apartada hasta pagar: se sale a Stripe Checkout sin mostrar el comprobante.
      if (result.checkoutUrl && typeof window !== "undefined") { window.location.assign(result.checkoutUrl); return; }
      const token = result.cita.gestion_token ?? null;
      setCita(result.cita); setGestionToken(token); triggerBookingConfetti();
      if (token && negocio.slug && typeof window !== "undefined" && typeof window.history?.replaceState === "function") {
        window.history.replaceState(null, "", `/reserva/${negocio.slug}/cita/${token}`);
      }
      return;
    } catch (cause) {
      const isConflict = cause instanceof ApiClientError && cause.status === 409;
      setTurnstileToken(""); setTurnstileResetKey((k) => k + 1);
      setError(isConflict ? SLOT_CONFLICT_MSG : (cause instanceof Error ? cause.message : "No se pudo completar la reserva. Intenta de nuevo."));
      if (isConflict) await onSlotConflict?.();
      return;
    }
  }

  return {
    nombre, setNombre, apellido, setApellido, telefono, setTelefono, email, setEmail, notas, setNotas,
    privacidad, setPrivacidad, cancelacion, setCancelacion, pagarTotal, setPagarTotal, error, setError, cita, setCita, gestionToken,
    showCancelInfo, setShowCancelInfo, turnstileToken, setTurnstileToken, turnstileResetKey,
    isDatosValid, handleBooking, reserva, isPending: reserva.isPending,
  };
}
