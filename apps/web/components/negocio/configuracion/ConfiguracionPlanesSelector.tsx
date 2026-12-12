"use client";

import { useState } from "react";
import { Check, CreditCard } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { ConfiguracionBusinessCotizacion } from "./ConfiguracionBusinessCotizacion";
import type { IntervaloPlan, PasarelaPago, PlanNombre } from "@/lib/types";

export interface ConfiguracionPlanesSelectorProps {
  currentPlanNombre?: string;
  intervaloPlan: IntervaloPlan;
  onChangeIntervalo: (intervalo: IntervaloPlan) => void;
  upgradingPlan?: PlanNombre | null;
  onSelectPlan?: (plan: PlanNombre, pasarela?: PasarelaPago) => void;
}

const PLAN_CARDS = [
  {
    id: "starter" as const,
    titulo: "Starter",
    precioMensual: "$199 MXN/mes",
    precioAnual: "$1,908 MXN/año",
    descripcion: "Para consultorios individuales, barberos y terapeutas independientes.",
    beneficios: ["1 sucursal activa", "Hasta 3 profesionales", "Portal público de reservas"],
    cta: "Contratar Starter",
  },
  {
    id: "pro" as const,
    titulo: "Pro",
    precioMensual: "$399 MXN/mes",
    precioAnual: "$3,828 MXN/año",
    descripcion: "Para negocios consolidados con equipo de especialistas y alta demanda.",
    beneficios: ["Hasta 3 sucursales", "Hasta 10 profesionales", "Control multi-sede y roles"],
    cta: "Contratar Pro",
    featured: true,
  },
  {
    id: "business" as const,
    titulo: "Business",
    precioMensual: "Cotización empresarial",
    precioAnual: "Cotización empresarial",
    descripcion: "Para franquicias, cadenas y clínicas con múltiples ubicaciones activas.",
    beneficios: ["Sucursales ilimitadas", "Profesionales ilimitados", "Atención empresarial directa"],
    cta: "Solicitar cotización",
  },
];

export function ConfiguracionPlanesSelector({
  currentPlanNombre,
  intervaloPlan,
  onChangeIntervalo,
  upgradingPlan = null,
  onSelectPlan,
}: ConfiguracionPlanesSelectorProps) {
  const normalizedPlan = currentPlanNombre?.toLowerCase() ?? "";
  const [cotizando, setCotizando] = useState(false);

  return (
    <div className="bg-surface border border-border rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-0.5">
          <h3 className="font-bricolage font-bold text-lg text-text-primary flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-grape" />
            <span>Gestionar facturación y pagos</span>
          </h3>
          <p className="text-xs text-text-secondary">
            Elige el plan ideal para tu negocio y el ciclo de facturación.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-surface-alt border border-border rounded-xl self-start">
          <Button
            type="button"
            size="sm"
            variant={intervaloPlan === "mensual" ? "primary" : "ghost"}
            aria-pressed={intervaloPlan === "mensual"}
            onClick={() => onChangeIntervalo("mensual")}
          >
            Mensual
          </Button>
          <Button
            type="button"
            size="sm"
            variant={intervaloPlan === "anual" ? "primary" : "ghost"}
            aria-pressed={intervaloPlan === "anual"}
            onClick={() => onChangeIntervalo("anual")}
          >
            Anual (20% dto.)
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLAN_CARDS.map((card) => {
          const isCurrent = normalizedPlan.includes(card.id);
          const precio = intervaloPlan === "anual" ? card.precioAnual : card.precioMensual;
          return (
            <div
              key={card.id}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                card.featured ? "border-grape/50 bg-grape-soft/15" : "border-border bg-surface-alt/50"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bricolage font-bold text-base text-text-primary">{card.titulo}</span>
                  {card.featured && <Badge variant="grape" size="sm">Recomendado</Badge>}
                  {!card.featured && isCurrent && <Badge variant="neutral" size="sm">Actual</Badge>}
                </div>
                <p className="font-mono font-bold text-lg text-text-primary">{precio}</p>
                <p className="text-xs text-text-secondary">{card.descripcion}</p>
                <ul className="space-y-1.5 text-xs text-text-secondary">
                  {card.beneficios.map((item) => (
                    <li key={item} className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-grape shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                type="button"
                variant={card.featured ? "primary" : "secondary"}
                size="sm"
                isLoading={upgradingPlan === card.id}
                disabled={Boolean(upgradingPlan)}
                onClick={() => (card.id === "business" ? setCotizando(true) : onSelectPlan?.(card.id))}
                className="w-full"
              >
                {card.cta}
              </Button>
            </div>
          );
        })}
      </div>
      {cotizando && <ConfiguracionBusinessCotizacion onCancel={() => setCotizando(false)} />}
    </div>
  );
}
