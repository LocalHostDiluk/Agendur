import { ManualGatewayAdapter } from "./manual-adapter";
import { StripeGatewayAdapter } from "./stripe-adapter";
import { isSubscriptionActive } from "./guards";
import { adminClient } from "@/lib/supabase/admin";
import type {
  PaymentGatewayAdapter,
  SubscriptionUsageStats,
} from "./types";
import type { PasarelaPago, Suscripcion } from "@/lib/types";

export * from "./types";
export * from "./plans";
export * from "./manual-adapter";
export * from "./stripe-adapter";
export * from "./guards";

/**
 * Fábrica para instanciar el adaptador de pasarela de pago correspondiente.
 */
export function getPaymentAdapter(
  pasarela: PasarelaPago = "manual"
): PaymentGatewayAdapter {
  switch (pasarela) {
    case "stripe":
      return new StripeGatewayAdapter();
    case "transferencia":
    case "efectivo":
    case "manual":
    default:
      return new ManualGatewayAdapter(pasarela);
  }
}

const SUSCRIPCION_SELECT =
  "id, negocio_id, plan_nombre, intervalo, limite_sucursales, limite_profesionales, estado, pasarela, customer_external_id, subscription_external_id, trial_ends_at, current_period_start, current_period_end, cancel_at_period_end, notas_admin, created_at, updated_at";

/** Evalúa si una suscripción se encuentra vencida, cancelada o pendiente de cobro. */
export function isSubscriptionExpired(
  suscripcion: Pick<Suscripcion, "estado" | "trial_ends_at" | "current_period_end"> | null | undefined,
): boolean {
  if (!suscripcion) return false;
  return !isSubscriptionActive(suscripcion as Suscripcion);
}

async function resolveBranchUsage(negocioId: string) {
  const { data: sucursales, error: sucListError } = await adminClient
    .from("sucursales")
    .select("id, activa")
    .eq("negocio_id", negocioId);

  if (sucListError) {
    throw new Error(`No se pudieron consultar las sucursales: ${sucListError.message}`);
  }

  const rows = sucursales ?? [];
  const sucursalIds = rows.map((s) => s.id);
  if (rows.length === 0) {
    return { sucursalesCreadas: 0, sucursalesUsadas: 0, sucursalIds };
  }
  if (rows.every((s) => typeof (s as { activa?: unknown }).activa === "boolean")) {
    return {
      sucursalesCreadas: rows.length,
      sucursalesUsadas: rows.filter((s) => s.activa).length,
      sucursalIds,
    };
  }

  // Fallback para mocks unitarios que omiten `activa` y responden conteos en `head: true`.
  const [totalSucursales, sucursalesActivas] = await Promise.all([
    adminClient.from("sucursales").select("id", { count: "exact", head: true })
      .eq("negocio_id", negocioId),
    adminClient.from("sucursales").select("id", { count: "exact", head: true })
      .eq("negocio_id", negocioId).eq("activa", true),
  ]);
  if (totalSucursales.error || sucursalesActivas.error) {
    throw new Error(
      "No se pudieron consultar las sucursales: " +
      (totalSucursales.error?.message || sucursalesActivas.error?.message),
    );
  }
  return {
    sucursalesCreadas: totalSucursales.count ?? rows.length,
    sucursalesUsadas: sucursalesActivas.count ?? 0,
    sucursalIds,
  };
}

/**
 * Obtiene el estado actual de la suscripción de un negocio y sus métricas de consumo
 * frente a los límites de sucursales y profesionales contratados.
 */
export async function getSubscriptionUsage(
  negocioId: string
): Promise<SubscriptionUsageStats> {
  const [subRes, branchUsage] = await Promise.all([
    adminClient
      .from("suscripciones")
      .select(SUSCRIPCION_SELECT)
      .eq("negocio_id", negocioId)
      .maybeSingle(),
    resolveBranchUsage(negocioId),
  ]);

  if (subRes.error || !subRes.data) {
    throw new Error(
      `No se encontró suscripción para el negocio ${negocioId}: ${subRes.error?.message}`
    );
  }

  const suscripcion = subRes.data as Suscripcion;
  let profesionalesUsados = 0;

  if (branchUsage.sucursalIds.length > 0) {
    const { count: profCount, error: profError } = await adminClient
      .from("profesionales")
      .select("id", { count: "exact", head: true })
      .in("sucursal_id", branchUsage.sucursalIds)
      .eq("activo", true);

    if (profError) {
      throw new Error(
        `No se pudieron contar los profesionales activos: ${profError.message}`,
      );
    }

    profesionalesUsados = profCount ?? 0;
  }

  // Calcular días restantes y estado de vigencia
  const ahora = new Date();
  const finPeriodo =
    suscripcion.estado === "trialing" && suscripcion.trial_ends_at
      ? new Date(suscripcion.trial_ends_at)
      : new Date(suscripcion.current_period_end);
  const diffMs = finPeriodo.getTime() - ahora.getTime();
  const estaVencida = isSubscriptionExpired(suscripcion);
  const diasRestantes = estaVencida
    ? 0
    : Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

  return {
    suscripcion,
    sucursales_usadas: branchUsage.sucursalesUsadas,
    sucursales_creadas: branchUsage.sucursalesCreadas,
    sucursales_limite: suscripcion.limite_sucursales,
    sucursales_disponibles: Math.max(
      0,
      suscripcion.limite_sucursales - branchUsage.sucursalesUsadas
    ),
    profesionales_usados: profesionalesUsados,
    profesionales_limite: suscripcion.limite_profesionales,
    profesionales_disponibles: Math.max(
      0,
      suscripcion.limite_profesionales - profesionalesUsados
    ),
    esta_vencida: estaVencida,
    dias_restantes: diasRestantes,
  };
}
