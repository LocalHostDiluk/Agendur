import { CalendarOff, Phone } from "lucide-react";
import type { Negocio } from "@/lib/types";

export interface BookingUnavailableStateProps {
  mode: "no-branches" | "paused";
  negocio: Negocio;
  telefonoContacto?: string | null;
}

export function BookingUnavailableState({
  mode,
  negocio,
  telefonoContacto,
}: BookingUnavailableStateProps) {
  const isPaused = mode === "paused";
  const cleanPhone = telefonoContacto?.trim();

  return (
    <div
      role="status"
      className="p-8 text-center border border-dashed border-border rounded-2xl bg-surface space-y-3 my-8"
    >
      <div className="w-12 h-12 rounded-full bg-surface-alt mx-auto flex items-center justify-center text-text-muted">
        <CalendarOff className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 className="font-bricolage text-xl font-bold text-text-primary">
        {isPaused
          ? "Reservas en línea temporalmente no disponibles"
          : "Sin sucursales disponibles para reservar"}
      </h2>
      <p className="text-sm text-text-secondary max-w-md mx-auto">
        {isPaused
          ? `${negocio.nombre_comercial} no está recibiendo reservas en línea en este momento. Intenta más tarde o comunícate directamente con el negocio.`
          : "Este negocio no tiene sucursales habilitadas para reservas en línea en este momento."}
      </p>
      {cleanPhone && (
        <p className="pt-1">
          <a
            href={`tel:${cleanPhone}`}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-border bg-surface-alt hover:bg-surface text-sm font-medium text-text-primary transition-colors"
          >
            <Phone className="w-4 h-4 text-[var(--portal-accent,#6E49A6)]" aria-hidden="true" />
            <span>Llamar al {cleanPhone}</span>
          </a>
        </p>
      )}
    </div>
  );
}
