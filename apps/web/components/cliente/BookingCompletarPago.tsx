"use client";

import { CreditCard } from "lucide-react";
import { useReanudarPagoReserva } from "@/lib/hooks/use-reserva";
import type { Cita } from "@/lib/types";

export interface BookingCompletarPagoProps {
  cita: Cita;
  gestionToken?: string | null;
}

/** Botón para retomar el pago del anticipo mientras la cita sigue pendiente y no vence. */
export function BookingCompletarPago({ cita, gestionToken }: BookingCompletarPagoProps) {
  const reanudar = useReanudarPagoReserva(gestionToken);
  if (!gestionToken || cita.estado !== "pendiente_pago" || cita.estado_pago !== "pendiente") return null;

  const completar = async () => {
    try {
      const res = await reanudar.mutateAsync();
      window.location.assign(res.data.checkoutUrl);
    } catch { /* el error se muestra debajo */ }
  };

  return (
    <div className="no-print max-w-[400px] w-full mb-4 space-y-2">
      <button
        type="button" onClick={completar} disabled={reanudar.isPending}
        className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[var(--portal-accent,#6E49A6)] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]"
      >
        <CreditCard className="w-4 h-4" aria-hidden="true" /><span>{reanudar.isPending ? "Abriendo pago..." : "Completar pago"}</span>
      </button>
      {reanudar.isError && (
        <p role="alert" className="p-3 rounded-xl bg-[#D14343]/15 border border-[#D14343]/40 text-xs text-[#FCA5A5]">
          {reanudar.error instanceof Error ? reanudar.error.message : "No se pudo abrir el pago."}
        </p>
      )}
    </div>
  );
}
