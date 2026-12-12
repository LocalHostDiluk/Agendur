import { adminClient } from "@/lib/supabase/admin";
import type { Suscripcion } from "@/lib/types";
import { DIAS_GRACIA_PAGO, graciaPagoHasta } from "@/lib/utils/gracia-pago";

export { DIAS_GRACIA_PAGO };

export class SubscriptionExpiredError extends Error {
  readonly status = 402;
  readonly code = "SUBSCRIPTION_EXPIRED";

  constructor(
    message = "Tu periodo de prueba o suscripción ha expirado. Por favor renueva tu plan para continuar gestionando tu negocio.",
  ) {
    super(message);
    this.name = "SubscriptionExpiredError";
  }
}

/**
 * Evalúa si una suscripción se encuentra activa y vigente.
 * Soporta planes de pago y periodos de prueba.
 */
export function isSubscriptionActive(suscripcion: Suscripcion): boolean {
  const ahora = new Date();

  // 1. Pago fallido: conserva acceso durante la gracia posterior al fin del periodo
  if (suscripcion.estado === "past_due") {
    return graciaPagoHasta(suscripcion.current_period_end) >= ahora;
  }

  // 2. Cancelada
  if (suscripcion.estado === "canceled") return false;

  // 2. Validación de periodo de prueba (trialing)
  if (suscripcion.estado === "trialing") {
    if (suscripcion.trial_ends_at) {
      return new Date(suscripcion.trial_ends_at) >= ahora;
    }
    return new Date(suscripcion.current_period_end) >= ahora;
  }

  // 3. Suscripciones activas
  if (suscripcion.estado === "active") {
    return new Date(suscripcion.current_period_end) >= ahora;
  }

  return false;
}

/**
 * Guardia que verifica en base de datos que el negocio tenga una suscripción activa.
 * Si está vencida o cancelada, lanza un error con HTTP 402 Payment Required.
 */
export async function assertActiveSubscription(
  negocioId: string,
): Promise<Suscripcion> {
  const { data: subData, error: subError } = await adminClient
    .from("suscripciones")
    .select("*")
    .eq("negocio_id", negocioId)
    .maybeSingle();

  // Un fallo de red o de PostgREST no es una suscripción vencida: debe dar 500,
  // no un 402 que le pide al negocio renovar un plan vigente.
  if (subError) {
    throw new Error("No se pudo verificar la suscripción del negocio.", {
      cause: subError,
    });
  }

  if (!subData) {
    throw new SubscriptionExpiredError(
      "No se encontró una suscripción activa para este negocio.",
    );
  }

  const suscripcion = subData as Suscripcion;

  if (!isSubscriptionActive(suscripcion)) {
    throw new SubscriptionExpiredError();
  }

  return suscripcion;
}

