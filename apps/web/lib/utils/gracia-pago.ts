/** Días de acceso que conserva un negocio con pago fallido (`past_due`) tras el fin del periodo. */
export const DIAS_GRACIA_PAGO = 7;

const MS_DIA = 24 * 60 * 60 * 1000;

/** Fecha límite de acceso para una suscripción en `past_due`. */
export function graciaPagoHasta(currentPeriodEnd: string | Date): Date {
  return new Date(new Date(currentPeriodEnd).getTime() + DIAS_GRACIA_PAGO * MS_DIA);
}
