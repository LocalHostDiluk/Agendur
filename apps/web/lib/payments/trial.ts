import type { Suscripcion } from "@/lib/types";

const MS_HORA = 60 * 60 * 1000;
/** Stripe exige trial_end ≥ 48 h en el futuro; se añade 5 min de margen por la latencia de la llamada. */
const MIN_TRIAL_MS = 48 * MS_HORA + 5 * 60 * 1000;
/** La prueba gratis dura 14 días: nunca se regalan más aunque trial_ends_at se haya extendido a mano. */
const MAX_TRIAL_MS = 14 * 24 * MS_HORA;

/**
 * `trial_end` (segundos Unix) para que el primer cobro ocurra al terminar la prueba Pro,
 * con tope de 14 días desde hoy, o undefined si no está en prueba o faltan menos de 48 h.
 */
export function calcularTrialEnd(
  suscripcion: Pick<Suscripcion, "estado" | "trial_ends_at"> | null | undefined,
  ahoraMs: number = Date.now(),
): number | undefined {
  if (suscripcion?.estado !== "trialing" || !suscripcion.trial_ends_at) return undefined;
  const finMs = new Date(suscripcion.trial_ends_at).getTime();
  if (!Number.isFinite(finMs) || finMs - ahoraMs < MIN_TRIAL_MS) return undefined;
  return Math.floor(Math.min(finMs, ahoraMs + MAX_TRIAL_MS) / 1000);
}
