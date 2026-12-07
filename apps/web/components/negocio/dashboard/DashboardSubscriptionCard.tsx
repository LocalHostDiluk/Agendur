import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge, Button, type BadgeVariant } from "@/components/ui";
import type { Suscripcion } from "@/lib/types";

interface DashboardSubscriptionCardProps {
  suscripcion?: Pick<Suscripcion, "estado" | "intervalo"> | null;
  estaVencida?: boolean;
  planNombre: string;
  sucursalesUsadas: number;
  sucursalesLimite: number;
}

const SUBSCRIPTION_STATUS_MAP: Record<string, { label: string; variant: BadgeVariant }> = {
  active: { label: "Activo", variant: "success" },
  trialing: { label: "En prueba", variant: "success" },
  past_due: { label: "Pago pendiente", variant: "warning" },
  paused: { label: "En pausa", variant: "warning" },
  canceled: { label: "Cancelado", variant: "neutral" },
};

function resolveSubscriptionStatus(
  estado?: string,
  estaVencida?: boolean,
): { label: string; variant: BadgeVariant } {
  if (estaVencida) {
    if (estado === "trialing") return { label: "Prueba vencida", variant: "danger" };
    if (estado === "canceled") return { label: "Cancelado", variant: "neutral" };
    if (estado === "paused") return { label: "En pausa", variant: "warning" };
    return { label: "Suscripción vencida", variant: "danger" };
  }
  return estado
    ? (SUBSCRIPTION_STATUS_MAP[estado] ?? { label: "Sin plan", variant: "neutral" })
    : { label: "Sin plan", variant: "neutral" };
}

export function DashboardSubscriptionCard({
  suscripcion,
  estaVencida,
  planNombre,
  sucursalesUsadas,
  sucursalesLimite,
}: DashboardSubscriptionCardProps) {
  const statusInfo = resolveSubscriptionStatus(suscripcion?.estado, estaVencida);

  return (
    <div className="lg:col-span-4 relative bg-surface border border-border rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4">
      {/* Muesca semicircular autorizada en esquina superior derecha (§5.6.4 - radio 12px) */}
      <span
        aria-hidden="true"
        className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-background border border-border z-10 select-none pointer-events-none"
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pr-4">
          <span className="font-mono text-[11px] uppercase tracking-wider text-text-muted">
            SUSCRIPCIÓN AGENDUR
          </span>
          <Badge variant={statusInfo.variant} size="sm" dot={true}>
            {statusInfo.label}
          </Badge>
        </div>

        <div>
          <h2 className="font-bricolage font-bold text-xl text-text-primary capitalize">
            Plan {planNombre}
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Facturación {suscripcion?.intervalo ?? "mensual"}
          </p>
        </div>

        {estaVencida && (
          <p
            role="status"
            className="text-xs text-[var(--danger-text)] bg-danger-soft border border-danger/20 rounded-lg px-2.5 py-1.5"
          >
            Tu periodo de prueba o plan venció. Renueva para agendar o editar citas.
          </p>
        )}

        {/* Capacidad de sedes */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-text-secondary">Sedes habilitadas</span>
            <span className="font-mono font-semibold text-text-primary">
              {sucursalesUsadas} / {sucursalesLimite}
            </span>
          </div>
          <div className="w-full bg-surface-alt rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-grape h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(
                  Math.round(
                    (sucursalesUsadas / Math.max(sucursalesLimite, 1)) *
                      100,
                  ),
                  100,
                )}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="pt-1">
        <Link href="/configuracion?tab=suscripcion" prefetch={false} className="block w-full">
          <Button variant="primary" size="sm" className="w-full">
            <span>Mejorar plan o gestionar</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
