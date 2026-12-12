"use client";

import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { BookingConfirmationTicket } from "./BookingConfirmationTicket";
import { BookingConfirmationActions } from "./BookingConfirmationActions";
import { BookingCompletarPago } from "./BookingCompletarPago";
import { describirEstadoPago } from "@/lib/utils/anticipo";
import { getPortalAccentStyle } from "@/lib/utils/portal-accents";
import type { Cita, Negocio, Profesional, Servicio, Sucursal } from "@/lib/types";

export interface BookingConfirmationProps {
  negocio: Negocio;
  sucursalActiva?: Sucursal;
  servicioActivo?: Servicio;
  profesionalActivo?: Profesional;
  profesionalNombre?: string;
  cita: Cita;
  horaDisponible?: string;
  nombre: string;
  apellido: string;
  gestionToken?: string | null;
  showCancelInfo: boolean;
  setShowCancelInfo: (show: boolean | ((prev: boolean) => boolean)) => void;
  onCitaUpdated?: (cita: Cita) => void;
}

export function BookingConfirmation({
  negocio, sucursalActiva, servicioActivo, profesionalActivo, profesionalNombre,
  cita: initialCita, horaDisponible, nombre, apellido, gestionToken,
  showCancelInfo, setShowCancelInfo, onCitaUpdated,
}: BookingConfirmationProps) {
  const [localCita, setLocalCita] = useState<Cita | null>(null);
  const currentCita = localCita && localCita.id === initialCita.id ? localCita : initialCita;
  const profNombre =
    profesionalNombre ||
    (profesionalActivo ? `${profesionalActivo.nombre} ${profesionalActivo.apellido || ""}`.trim() : "Especialista asignado");

  const timeZone = sucursalActiva?.zona_horaria || negocio.zona_horaria || undefined;
  const calendarEvent = {
    title: `${servicioActivo?.nombre || "Cita"} en ${negocio.nombre_comercial}`,
    description: `Cita reservada en ${sucursalActiva?.nombre || ""}. Profesional: ${profNombre}.`,
    location: [sucursalActiva?.nombre, sucursalActiva?.direccion, sucursalActiva?.ciudad].filter(Boolean).join(", "),
    fecha: currentCita.fecha,
    horaInicio: currentCita.hora_inicio ? currentCita.hora_inicio.slice(0, 5) : horaDisponible || "00:00",
    duracionMinutos: servicioActivo?.duracion_minutos || currentCita.duracion_minutos_snapshot || 45,
    ...(timeZone ? { timeZone } : {}),
  };

  const estadoPago = describirEstadoPago(currentCita, timeZone);
  const isCanceled = currentCita.estado === "cancelada";
  const isConfirmed = currentCita.estado === "confirmada";
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${negocio.nombre_comercial} ${sucursalActiva?.direccion || ""} ${sucursalActiva?.ciudad || ""}`,
  )}`;

  const handleCanceled = (updated: Cita) => {
    setLocalCita(updated);
    onCitaUpdated?.(updated);
  };

  return (
    <div
      className="min-h-screen bg-[#1D1720] text-[#F3EEDF] py-12 px-4 sm:px-6 flex flex-col items-center justify-center"
      style={getPortalAccentStyle(negocio.portal_color_acento)}
    >
      <div className="max-w-md w-full text-center mb-6">
        <div
          className={`w-14 h-14 mx-auto mb-4 rounded-full border flex items-center justify-center ${
            isCanceled
              ? "bg-[#D14343]/15 border-[#D14343]/30 text-[#F27A7A]"
              : "bg-[#46B88A]/15 border-[#46B88A]/30 text-[#46B88A]"
          }`}
        >
          {isCanceled ? <XCircle className="w-9 h-9" aria-hidden="true" /> : <CheckCircle2 className="w-10 h-10" aria-hidden="true" />}
        </div>
        <h1 className="font-bricolage text-[28px] font-bold text-[#F3EEDF] leading-tight">
          {isCanceled
            ? "Tu cita fue cancelada."
            : isConfirmed
              ? "¡Listo! Tu cita está confirmada."
              : "¡Listo! Tu cita ha sido registrada."}
        </h1>
        <h2 className="sr-only">{isCanceled ? "Cita cancelada" : "Reserva registrada"}</h2>
        <p className="font-sans text-sm text-[#F3EEDF]/70 mt-1.5">
          {isCanceled
            ? "El horario ha sido liberado. Puedes reservar otro turno cuando gustes."
            : isConfirmed
              ? "Hemos confirmado tu turno con éxito."
              : "Tu turno quedó registrado como pendiente de confirmación o pago en sede."}
        </p>
        {estadoPago && <p role="status" className="mt-2 inline-block rounded-full border border-[#F3EEDF]/25 px-3 py-1 text-xs font-semibold">{estadoPago}</p>}
      </div>

      <BookingCompletarPago cita={currentCita} gestionToken={gestionToken} />

      <BookingConfirmationTicket
        negocio={negocio} sucursalActiva={sucursalActiva} servicioActivo={servicioActivo}
        cita={currentCita} horaDisponible={horaDisponible} profNombre={profNombre}
        nombre={nombre} apellido={apellido} mapsUrl={mapsUrl}
      />

      <BookingConfirmationActions
        negocio={negocio} sucursalActiva={sucursalActiva} cita={currentCita}
        calendarEvent={calendarEvent} mapsUrl={mapsUrl} gestionToken={gestionToken}
        showCancelInfo={showCancelInfo} setShowCancelInfo={setShowCancelInfo} onCanceled={handleCanceled}
      />
    </div>
  );
}
