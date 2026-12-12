"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import Link from "next/link";
import { Calendar as CalendarIcon, Check, Copy, ExternalLink, MapPin, Printer } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useCancelarReservaPublica } from "@/lib/hooks/use-reserva";
import { notify } from "@/lib/utils/toast";
import { describirReembolsoCancelacion } from "@/lib/utils/anticipo";
import { downloadIcsFile, getGoogleCalendarUrl, type CalendarEventData } from "@/lib/utils/calendar-event";
import type { Cita, Negocio, Sucursal } from "@/lib/types";

const TurnstileWidget = dynamic(() => import("@/components/security/TurnstileWidget"), { ssr: false });

export interface BookingConfirmationActionsProps {
  negocio: Negocio; sucursalActiva?: Sucursal; cita: Cita; calendarEvent: CalendarEventData;
  mapsUrl: string; gestionToken?: string | null; showCancelInfo: boolean;
  setShowCancelInfo: (show: boolean | ((prev: boolean) => boolean)) => void;
  onCanceled?: (citaActualizada: Cita) => void;
}

export function BookingConfirmationActions({
  negocio, sucursalActiva, cita, calendarEvent, mapsUrl,
  gestionToken, showCancelInfo, setShowCancelInfo, onCanceled,
}: BookingConfirmationActionsProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const cancelMutation = useCancelarReservaPublica(gestionToken);
  const isCanceled = cita.estado === "cancelada";
  const canCancelOnline = Boolean(gestionToken) && (cita.estado === "pendiente_pago" || cita.estado === "confirmada");
  const hasAddress = Boolean(sucursalActiva?.direccion?.trim() || sucursalActiva?.ciudad?.trim());
  const cleanPhone = sucursalActiva?.telefono?.trim();
  const politicaCancelacion = negocio.politica_cancelacion?.trim();
  const avisoReembolso = describirReembolsoCancelacion(cita, negocio.politica_reembolso, sucursalActiva?.zona_horaria || negocio.zona_horaria);

  const handleCopyPermalink = async () => {
    if (!gestionToken || typeof window === "undefined" || !navigator?.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/reserva/${negocio.slug}/cita/${gestionToken}`);
      setCopiedLink(true); setTimeout(() => setCopiedLink(false), 2500);
    } catch { /* noop */ }
  };

  const handleConfirmCancel = async () => {
    setCancelError("");
    try {
      const res = await cancelMutation.mutateAsync(turnstileToken || undefined);
      setConfirmOpen(false); onCanceled?.(res.data.cita);
      if (res.data.aviso) notify.warning("Reembolso pendiente", res.data.aviso);
    } catch (err: unknown) {
      setConfirmOpen(false);
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
      setCancelError(err instanceof Error ? err.message : "No se pudo cancelar la cita en línea.");
    }
  };

  return (
    <div className="no-print max-w-[400px] w-full space-y-2.5">
      {!isCanceled && (
        <>
          <button
            type="button" onClick={() => downloadIcsFile(calendarEvent)}
            className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[var(--portal-accent,#6E49A6)] hover:opacity-95 text-white font-semibold text-sm transition-transform active:scale-95 shadow-md flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
          >
            <CalendarIcon className="w-4 h-4" aria-hidden="true" /><span>Agregar a mi calendario</span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <a href={getGoogleCalendarUrl(calendarEvent)} target="_blank" rel="noopener noreferrer" className="min-h-[44px] py-2.5 px-3 rounded-xl border border-[#F3EEDF]/25 hover:bg-white/5 text-[#F3EEDF] font-medium text-xs transition-colors flex items-center justify-center gap-1.5 text-center">
              <span>Google Calendar</span><ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button type="button" onClick={() => { if (typeof window !== "undefined") window.print(); }} className="min-h-[44px] py-2.5 px-3 rounded-xl border border-[#F3EEDF]/25 hover:bg-white/5 text-[#F3EEDF] font-medium text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5" aria-hidden="true" /><span>Imprimir</span>
            </button>
          </div>
        </>
      )}

      {gestionToken && (
        <button type="button" onClick={handleCopyPermalink} className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-[#F3EEDF]/20 hover:bg-white/5 text-[#F3EEDF]/90 font-medium text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer">
          {copiedLink ? <Check className="w-3.5 h-3.5 text-[#46B88A]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>{copiedLink ? "Enlace copiado" : "Copiar enlace de mi cita"}</span>
        </button>
      )}

      {hasAddress && (
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="w-full min-h-[44px] py-3 px-4 rounded-xl border border-[#F3EEDF]/25 bg-transparent hover:bg-white/5 text-[#F3EEDF] font-semibold text-sm transition-colors flex items-center justify-center gap-2 text-center">
          <MapPin className="w-4 h-4 text-flame" aria-hidden="true" /><span>Ver ubicación</span>
        </a>
      )}

      {canCancelOnline ? (
        <>
          <TurnstileWidget
            size="invisible"
            theme="light"
            resetKey={turnstileResetKey}
            onVerify={setTurnstileToken}
            onExpire={() => setTurnstileToken("")}
            onError={() => setTurnstileToken("")}
          />
          <button type="button" onClick={() => setConfirmOpen(true)} disabled={cancelMutation.isPending} className="w-full min-h-[44px] py-2 px-4 text-xs text-[#F27A7A] hover:text-[#FCA5A5] transition-colors underline cursor-pointer disabled:opacity-50">
            Cancelar cita
          </button>
          <ConfirmDialog
            isOpen={confirmOpen} type="cancelar_cita" title="¿Cancelar esta cita?"
            description="Tu horario quedará libre de inmediato para otras personas."
            consequences={[avisoReembolso, politicaCancelacion && `Política del negocio: ${politicaCancelacion}`].filter((x): x is string => Boolean(x))}
            confirmText="Sí, cancelar cita" cancelText="Mantener mi cita" isLoading={cancelMutation.isPending}
            onConfirm={handleConfirmCancel} onCancel={() => setConfirmOpen(false)}
          />
        </>
      ) : !isCanceled ? (
        <>
          <button type="button" onClick={() => setShowCancelInfo(!showCancelInfo)} aria-expanded={showCancelInfo} className="w-full min-h-[44px] py-2 px-4 text-xs text-[#F27A7A] hover:text-[#FCA5A5] transition-colors underline cursor-pointer">
            Cancelar cita
          </button>
          {showCancelInfo && (
            <div className="p-3 bg-[#2A2130] rounded-xl border border-[#F3EEDF]/15 text-xs text-[#F3EEDF]/85 space-y-1.5">
              {politicaCancelacion && <p><span className="font-semibold text-[#F3EEDF]">Política: </span>{politicaCancelacion}</p>}
              <p>
                {cleanPhone
                  ? <>Para cancelar, llama a {sucursalActiva?.nombre || negocio.nombre_comercial} al <a href={`tel:${cleanPhone}`} className="font-bold text-[#F3EEDF] underline">{cleanPhone}</a>.</>
                  : `Comunícate directamente con ${sucursalActiva?.nombre || negocio.nombre_comercial} para solicitar la cancelación de tu cita.`}
              </p>
            </div>
          )}
        </>
      ) : (
        <Link href={`/reserva/${negocio.slug}`} className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[var(--portal-accent,#6E49A6)] hover:opacity-95 text-white font-semibold text-sm flex items-center justify-center">
          Reservar una nueva cita
        </Link>
      )}

      {cancelError && <p role="alert" className="p-3 rounded-xl bg-[#D14343]/15 border border-[#D14343]/40 text-xs text-[#FCA5A5]">{cancelError}</p>}

      <p className="text-center font-sans text-sm text-[#F3EEDF]/70 pt-2">
        Guarda este enlace o agrega tu cita al calendario para tenerla siempre a la mano.
      </p>
      <p className="text-center text-[13px] font-sans text-[#C4BDAD] pt-3">
        Reservas con <Link href="/" className="font-semibold text-[#A882E0] hover:underline">Agendur</Link>
      </p>
    </div>
  );
}
