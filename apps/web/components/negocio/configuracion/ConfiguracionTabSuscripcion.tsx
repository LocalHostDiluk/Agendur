import { useMemo } from "react";
import { Check, CreditCard, ExternalLink, Sparkles } from "lucide-react";
import { Badge, Button, type BadgeVariant } from "@/components/ui";
import type { IntervaloPlan, PasarelaPago, PlanNombre } from "@/lib/types";
import { ConfiguracionPlanesSelector } from "./ConfiguracionPlanesSelector";

export interface ConfiguracionTabSuscripcionProps {
  planNombre: string;
  estadoSuscripcion?: string;
  estaVencida?: boolean;
  customerExternalId?: string | null;
  sucursalesUsadas: number;
  sucursalesLimite: number;
  portalLoading: boolean;
  onOpenStripePortal: () => void;
  intervaloPlan?: IntervaloPlan;
  onChangeIntervalo?: (intervalo: IntervaloPlan) => void;
  upgradingPlan?: PlanNombre | null;
  onSelectPlan?: (plan: PlanNombre, pasarela?: PasarelaPago) => void;
}

const SUBSCRIPTION_STATUS_BADGE: Record<string, { label: string; variant: BadgeVariant }> = {
  active: { label: "Activo", variant: "success" },
  activa: { label: "Activo", variant: "success" },
  trialing: { label: "Periodo de prueba", variant: "info" },
  past_due: { label: "Pago vencido", variant: "warning" },
  paused: { label: "En pausa", variant: "warning" },
  canceled: { label: "Cancelado", variant: "neutral" },
};

function resolveStatusBadge(estadoSuscripcion?: string, estaVencida?: boolean): { label: string; variant: BadgeVariant } {
  if (estaVencida) {
    if (estadoSuscripcion === "trialing") return { label: "Prueba vencida", variant: "danger" };
    if (estadoSuscripcion === "active" || estadoSuscripcion === "activa" || estadoSuscripcion === "past_due") {
      return { label: "Suscripción vencida", variant: "danger" };
    }
  }
  return estadoSuscripcion
    ? (SUBSCRIPTION_STATUS_BADGE[estadoSuscripcion] ?? { label: estadoSuscripcion, variant: "neutral" })
    : { label: "Sin plan", variant: "neutral" };
}

const PLAN_HIGHLIGHTS = [
  { title: "Citas y reservas ilimitadas", description: "Sin comisiones ocultas por cita agendada." },
  { title: "Recordatorios automáticos", description: "Confirmaciones y recordatorios por correo enviados automáticamente a tus clientes." },
  { title: "Vistas de agenda avanzadas", description: "Cronograma diario por horas y cuadrícula de personal." },
  { title: "Facturación de suscripción", description: "Gestión de plan mensual o anual y método de cobro con Stripe." },
];

export function ConfiguracionTabSuscripcion({
  planNombre, estadoSuscripcion, estaVencida, customerExternalId, sucursalesUsadas, sucursalesLimite,
  portalLoading, onOpenStripePortal, intervaloPlan = "mensual", onChangeIntervalo = () => {},
  upgradingPlan = null, onSelectPlan,
}: ConfiguracionTabSuscripcionProps) {
  const usagePercent = useMemo(() => {
    if (sucursalesLimite >= 999) return 10;
    return Math.min(100, Math.round((sucursalesUsadas / sucursalesLimite) * 100));
  }, [sucursalesUsadas, sucursalesLimite]);

  const statusBadge = resolveStatusBadge(estadoSuscripcion, estaVencida);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="relative bg-surface border border-border rounded-2xl p-6 sm:p-7 space-y-6 shadow-xs overflow-hidden">
        <div
          className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-background border border-border select-none pointer-events-none"
          aria-hidden="true"
        />

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="w-5 h-5 text-grape" aria-hidden="true" />
              <h2 className="font-bricolage font-bold text-2xl text-text-primary">{planNombre}</h2>
              <Badge variant={statusBadge.variant} size="sm" dot>{statusBadge.label}</Badge>
            </div>
            <p className="text-xs text-text-secondary">Plan comercial en la infraestructura de Agendur.</p>
          </div>

          {Boolean(customerExternalId) && (
            <Button type="button" variant="secondary" onClick={onOpenStripePortal} isLoading={portalLoading} className="gap-2 shrink-0">
              <CreditCard className="w-4 h-4 text-grape" aria-hidden="true" />
              <span>Gestionar en Stripe</span>
              <ExternalLink className="w-3.5 h-3.5 text-text-secondary" aria-hidden="true" />
            </Button>
          )}
        </div>

        {estaVencida && (
          <p
            role="status"
            className="text-xs text-[var(--danger-text)] bg-danger-soft border border-danger/20 rounded-xl px-3.5 py-2.5"
          >
            Tu suscripción o periodo de prueba ha expirado. Selecciona un plan abajo para reactivar la creación y edición de citas.
          </p>
        )}

        {estadoSuscripcion === "trialing" && !estaVencida && (
          <p role="status" className="text-xs text-text-secondary bg-surface-alt border border-border rounded-xl px-3.5 py-2.5">
            Prueba gratis de 14 días con todo lo del plan Pro. Si pagas ahora, tu primer cobro será hasta que termine la prueba. Si eliges Starter con más de 1 sucursal o 3 profesionales activos, pausaremos automáticamente el excedente (queda la matriz y los más antiguos) sin borrar nada; podrás elegir cuáles quedan activos y se reactivan al subir de plan.
          </p>
        )}

        <div className="p-4 bg-surface-alt border border-border rounded-xl space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-text-secondary font-medium">Capacidad de sucursales:</span>
            <span className="font-mono font-bold text-text-primary">
              {sucursalesUsadas} de {sucursalesLimite >= 999 ? "ilimitadas" : sucursalesLimite} sedes
            </span>
          </div>

          <div className="w-full h-2.5 bg-surface rounded-full overflow-hidden border border-border/40">
            <div className="h-full bg-grape rounded-full transition-all duration-300" style={{ width: `${usagePercent}%` }} />
          </div>

          <p className="text-[11px] text-text-muted">
            Para abrir nuevas sucursales o ampliar el límite de tu negocio, selecciona o mejora tu plan abajo.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {PLAN_HIGHLIGHTS.map((item) => (
            <div key={item.title} className="flex items-start gap-2.5 p-3 rounded-lg bg-surface border border-border/60">
              <div className="size-5 rounded-full bg-mint-soft text-mint-dark flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3 h-3" aria-hidden="true" />
              </div>
              <div className="text-xs">
                <p className="font-semibold text-text-primary">{item.title}</p>
                <p className="text-text-secondary">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfiguracionPlanesSelector
        currentPlanNombre={planNombre}
        intervaloPlan={intervaloPlan}
        onChangeIntervalo={onChangeIntervalo}
        upgradingPlan={upgradingPlan}
        onSelectPlan={onSelectPlan}
      />
    </div>
  );
}
