import { adminClient } from "@/lib/supabase/admin";
import { isSubscriptionActive } from "./guards";
import { aplicarLimitesPlan } from "./aplicar-limites-plan";
import { getPlanConfig } from "./plans";
import type {
  PaymentGatewayAdapter,
  CreateCheckoutSessionParams,
  CheckoutSessionResult,
  ManualPaymentParams,
} from "./types";
import type { Suscripcion, PasarelaPago } from "@/lib/types";

function calcularPeriodo(params: ManualPaymentParams, ahora: Date) {
  const meses =
    params.mesesDuracion && params.mesesDuracion > 0
      ? params.mesesDuracion
      : params.intervalo === "anual"
      ? 12
      : 1;

  const finPeriodo = new Date(ahora);
  finPeriodo.setMonth(finPeriodo.getMonth() + meses);
  return { meses, finPeriodo };
}

export class ManualGatewayAdapter implements PaymentGatewayAdapter {
  readonly name: PasarelaPago;

  constructor(metodo: PasarelaPago = "manual") {
    this.name = metodo;
  }

  /**
   * Registra una solicitud de pago pendiente para pagos offline / manuales.
   * NO activa el plan de forma inmediata — requiere confirmación admin
   * a través de activarPlanManual().
   */
  async createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<CheckoutSessionResult> {
    // Los fallos se propagan a `apiError`, la única frontera que reporta a Sentry.
    // Capturar aquí duplicaba el evento y enviaba el correo del usuario en `extra`.
    const suscripcion = await this.registrarSolicitudPago({
      negocioId: params.negocioId,
      planNombre: params.planNombre,
      intervalo: params.intervalo,
      metodo: (this.name as "manual" | "transferencia" | "efectivo") || "manual",
      notasAdmin: `Solicitud de pago pendiente por ${params.userEmail} vía ${this.name}`,
    });

    return {
      sessionId: `manual_pending_${suscripcion.id}_${Date.now()}`,
      url: params.successUrl,
    };
  }

  private async registrarNotaEnVigente(
    actual: Suscripcion,
    params: ManualPaymentParams,
    meses: number,
    ahora: Date,
  ): Promise<Suscripcion> {
    const notaSolicitud = [
      `Solicitud pendiente para plan ${params.planNombre} (${params.intervalo}) vía ${params.metodo} (${meses} mes(es)) el ${ahora.toISOString()}.`,
      params.notasAdmin,
    ]
      .filter(Boolean)
      .join(" ");
    const notasActualizadas = actual.notas_admin
      ? `${actual.notas_admin}\n${notaSolicitud}`.slice(-2000)
      : notaSolicitud;

    const { data, error } = await adminClient
      .from("suscripciones")
      .update({ notas_admin: notasActualizadas })
      .eq("negocio_id", params.negocioId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(
        `Error al registrar solicitud de pago manual en Supabase: ${error?.message ?? "Sin datos"}`,
      );
    }

    return data as Suscripcion;
  }

  /**
   * Registra una solicitud de pago pendiente en la base de datos.
   * Preserva cualquier suscripción vigente ("active" o "trialing") sin degradarla
   * a "paused"; solo marca "paused" cuando no existe suscripción previa o ya venció.
   */
  async registrarSolicitudPago(params: ManualPaymentParams): Promise<Suscripcion> {
    const ahora = new Date();
    const { meses, finPeriodo } = calcularPeriodo(params, ahora);

    const { data: suscripcionActual, error: consultaError } = await adminClient
      .from("suscripciones")
      .select("*")
      .eq("negocio_id", params.negocioId)
      .maybeSingle();

    if (consultaError) {
      throw new Error(
        `Error al consultar la suscripción actual en Supabase: ${consultaError.message}`,
      );
    }

    const actual = suscripcionActual as Suscripcion | null;
    const estaVigente =
      actual !== null &&
      (actual.estado === "active" || actual.estado === "trialing") &&
      isSubscriptionActive(actual);

    if (estaVigente && actual) {
      return this.registrarNotaEnVigente(actual, params, meses, ahora);
    }

    const planConfig = getPlanConfig(params.planNombre);
    const { data, error } = await adminClient
      .from("suscripciones")
      .upsert(
        {
          negocio_id: params.negocioId,
          plan_nombre: params.planNombre,
          intervalo: params.intervalo,
          limite_sucursales: planConfig.limite_sucursales,
          limite_profesionales: planConfig.limite_profesionales,
          estado: "paused" as const,
          pasarela: params.metodo,
          current_period_start: ahora.toISOString(),
          current_period_end: finPeriodo.toISOString(),
          cancel_at_period_end: false,
          notas_admin:
            params.notasAdmin ??
            `Solicitud de pago vía ${params.metodo}. Periodo solicitado: ${meses} mes(es). Pendiente de confirmación admin. Registrado el ${ahora.toISOString()}`,
        },
        { onConflict: "negocio_id" },
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(
        `Error al registrar solicitud de pago manual en Supabase: ${error?.message ?? "Sin datos"}`,
      );
    }

    return data as Suscripcion;
  }

  /**
   * Activa directamente una suscripción en la base de datos.
   * SOLO debe ser invocado por un admin después de confirmar el pago.
   * NO es accesible desde endpoints públicos de usuario.
   */
  async activarPlanManual(params: ManualPaymentParams): Promise<Suscripcion> {
    const planConfig = getPlanConfig(params.planNombre);
    const ahora = new Date();
    const { meses, finPeriodo } = calcularPeriodo(params, ahora);

    const updatePayload = {
      plan_nombre: params.planNombre,
      intervalo: params.intervalo,
      limite_sucursales: planConfig.limite_sucursales,
      limite_profesionales: planConfig.limite_profesionales,
      estado: "active" as const,
      pasarela: params.metodo,
      current_period_start: ahora.toISOString(),
      current_period_end: finPeriodo.toISOString(),
      cancel_at_period_end: false,
      notas_admin:
        params.notasAdmin ??
        `Pago confirmado por admin vía ${params.metodo}. Periodo de ${meses} mes(es). Activado el ${ahora.toISOString()}`,
    };

    const { data, error } = await adminClient
      .from("suscripciones")
      .upsert(
        {
          negocio_id: params.negocioId,
          ...updatePayload,
        },
        { onConflict: "negocio_id" }
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(
        `Error al activar plan manual en Supabase: ${error?.message ?? "Sin datos"}`
      );
    }

    await aplicarLimitesPlan(params.negocioId);

    return data as Suscripcion;
  }
}
