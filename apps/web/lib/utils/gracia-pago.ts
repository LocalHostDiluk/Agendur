/** Días de acceso que conserva un negocio con pago fallido (`past_due`) tras el inicio del periodo impago. */
export const DIAS_GRACIA_PAGO = 7;

const MS_DIA = 24 * 60 * 60 * 1000;

/**
 * Fecha límite de acceso para una suscripción en `past_due`.
 * Si falla una renovación, Stripe ya avanzó el periodo: la gracia cuenta desde su inicio.
 */
export function graciaPagoHasta(sub: { current_period_start?: string | null; current_period_end: string }): Date {
  return new Date(new Date(sub.current_period_start ?? sub.current_period_end).getTime() + DIAS_GRACIA_PAGO * MS_DIA);
}
