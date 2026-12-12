import * as Sentry from "@sentry/nextjs";
import { adminClient } from "@/lib/supabase/admin";

/**
 * Pausa lo que exceda los límites del plan (o reactiva lo pausado si el plan subió).
 * Nunca lanza: un fallo aquí no debe romper el webhook ni la activación del plan; se reporta a Sentry.
 */
export async function aplicarLimitesPlan(negocioId: string | null | undefined): Promise<void> {
  if (!negocioId) return;
  try {
    const { error } = await adminClient.rpc("aplicar_limites_plan", { p_negocio_id: negocioId });
    if (error) throw new Error(error.message);
  } catch (err) {
    Sentry.captureException(err, { extra: { context: "aplicar_limites_plan", negocioId } });
  }
}
