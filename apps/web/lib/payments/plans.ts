import type { PlanConfig } from "./types";
import type { IntervaloPlan, PlanNombre } from "@/lib/types";

export class EnterpriseQuoteRequiredError extends Error {
  readonly status = 400;
  readonly code = "ENTERPRISE_QUOTE_REQUIRED";

  constructor(
    message = "El plan Business requiere cotización empresarial o un identificador de precio configurado en Stripe.",
  ) {
    super(message);
    this.name = "EnterpriseQuoteRequiredError";
  }
}

export const PLANES_CONFIG: Record<PlanNombre, PlanConfig> = {
  starter: {
    nombre: "starter",
    titulo: "Starter",
    descripcion:
      "Para consultorios individuales, barberos y terapeutas independientes.",
    limite_sucursales: 1,
    limite_profesionales: 3,
    precio_mensual_mxn: 199,
    precio_anual_mxn: 1908,
    get stripe_price_id_mensual() {
      return (
        process.env.STRIPE_PRICE_STARTER_MENSUAL ||
        process.env.STRIPE_PRICE_EMPRENDEDOR_MENSUAL
      );
    },
    get stripe_price_id_anual() {
      return (
        process.env.STRIPE_PRICE_STARTER_ANUAL ||
        process.env.STRIPE_PRICE_EMPRENDEDOR_ANUAL
      );
    },
  },
  pro: {
    nombre: "pro",
    titulo: "Pro",
    descripcion:
      "Para negocios consolidados con equipo de especialistas y alta demanda.",
    limite_sucursales: 3,
    limite_profesionales: 10,
    precio_mensual_mxn: 399,
    precio_anual_mxn: 3828,
    get stripe_price_id_mensual() {
      return (
        process.env.STRIPE_PRICE_PRO_MENSUAL ||
        process.env.STRIPE_PRICE_PYME_MENSUAL
      );
    },
    get stripe_price_id_anual() {
      return (
        process.env.STRIPE_PRICE_PRO_ANUAL ||
        process.env.STRIPE_PRICE_PYME_ANUAL
      );
    },
  },
  business: {
    nombre: "business",
    titulo: "Business",
    descripcion:
      "Para franquicias, cadenas y clínicas con múltiples ubicaciones activas.",
    limite_sucursales: 999,
    limite_profesionales: 999,
    precio_mensual_mxn: 0,
    precio_anual_mxn: 0,
    get stripe_price_id_mensual() {
      return (
        process.env.STRIPE_PRICE_BUSINESS_MENSUAL ||
        process.env.STRIPE_PRICE_ENTERPRISE_MENSUAL
      );
    },
    get stripe_price_id_anual() {
      return (
        process.env.STRIPE_PRICE_BUSINESS_ANUAL ||
        process.env.STRIPE_PRICE_ENTERPRISE_ANUAL
      );
    },
  },
};

export function getPlanConfig(plan: PlanNombre): PlanConfig {
  return PLANES_CONFIG[plan] ?? PLANES_CONFIG.starter;
}

export function getPlanStripePriceId(
  planConfig: PlanConfig,
  intervalo: IntervaloPlan,
): string | undefined {
  return intervalo === "anual"
    ? planConfig.stripe_price_id_anual
    : planConfig.stripe_price_id_mensual;
}

export function getPlanPriceMxn(
  planConfig: PlanConfig,
  intervalo: IntervaloPlan,
): number {
  return intervalo === "anual"
    ? planConfig.precio_anual_mxn
    : planConfig.precio_mensual_mxn;
}

export function isValidPlan(plan: string): plan is PlanNombre {
  return ["starter", "pro", "business"].includes(plan);
}


/** Plan e intervalo de un price_id configurado (el portal cambia el precio, no la metadata); null si no coincide. */
export function resolvePlanByPriceId(
  priceId: string | null | undefined,
): { plan_nombre: PlanNombre; intervalo: IntervaloPlan } | null {
  if (!priceId) return null;
  for (const config of Object.values(PLANES_CONFIG)) {
    if (config.stripe_price_id_mensual === priceId) return { plan_nombre: config.nombre, intervalo: "mensual" };
    if (config.stripe_price_id_anual === priceId) return { plan_nombre: config.nombre, intervalo: "anual" };
  }
  return null;
}

/** Campos de plan para `suscripciones` a partir de metadata de Stripe ({ plan_nombre, intervalo }). */
export function extractPlanMetadata(metadata?: Record<string, string> | null) {
  const rawPlan = metadata?.plan_nombre;
  const planNombre = rawPlan && isValidPlan(rawPlan) ? (rawPlan as PlanNombre) : undefined;
  const intervalo = metadata?.intervalo as IntervaloPlan | undefined;
  const planConfig = planNombre ? getPlanConfig(planNombre) : null;
  return {
    ...(planNombre && { plan_nombre: planNombre }),
    ...(intervalo && { intervalo }),
    ...(planConfig && {
      limite_sucursales: planConfig.limite_sucursales,
      limite_profesionales: planConfig.limite_profesionales,
    }),
  };
}
