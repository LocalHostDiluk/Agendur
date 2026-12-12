"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";
import { useSuscripcion } from "@/lib/hooks/use-negocio-queries";
import { useConfiguracionPortal } from "@/lib/hooks/use-configuracion-portal";
import { graciaPagoHasta } from "@/lib/utils/gracia-pago";

export function SuscripcionPagoAviso({
  fechaLimite,
  onOpenPortal,
  loading = false,
}: {
  fechaLimite: Date;
  onOpenPortal: () => void;
  loading?: boolean;
}) {
  const fecha = fechaLimite.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-warning/30 bg-warning-soft px-4 sm:px-6 lg:px-8 py-3"
    >
      <p className="flex items-start gap-2 text-sm text-text-primary">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-warning" aria-hidden="true" />
        <span>
          No pudimos cobrar tu suscripción. Actualiza tu método de pago antes del {fecha} para no perder el acceso.
        </span>
      </p>
      <Button type="button" size="sm" variant="primary" onClick={onOpenPortal} isLoading={loading} className="shrink-0">
        Actualizar método de pago
      </Button>
    </div>
  );
}

export function SuscripcionPagoBanner({ enabled }: { enabled: boolean }) {
  const { data } = useSuscripcion(enabled);
  const { portalLoading, handleOpenStripePortal } = useConfiguracionPortal();
  const sub = data?.data?.suscripcion;
  if (sub?.estado !== "past_due") return null;
  return (
    <SuscripcionPagoAviso
      fechaLimite={graciaPagoHasta(sub.current_period_end)}
      onOpenPortal={handleOpenStripePortal}
      loading={portalLoading}
    />
  );
}
