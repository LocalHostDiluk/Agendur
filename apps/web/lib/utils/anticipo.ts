import type { PoliticaReembolso } from "@/lib/types";

/** Monto a cobrar en línea (unidades de moneda, 2 decimales): anticipo por porcentaje o el total. */
export function calcularMontoAnticipo(precio: number, porcentaje: number, pagarTotal: boolean): number {
  if (!Number.isFinite(precio) || precio <= 0) return 0;
  if (pagarTotal) return Math.round(precio * 100) / 100;
  const pct = Math.min(100, Math.max(0, Number.isFinite(porcentaje) ? porcentaje : 0));
  return Math.min(precio, Math.round((precio * pct) / 100 * 100) / 100);
}

/** Un apartado sin pagar libera el horario en cuanto vence `anticipo_expira_at`. */
export function anticipoVencido(
  cita: { estado_pago?: string | null; anticipo_expira_at?: string | null },
  ahora: number = Date.now(),
): boolean {
  return cita.estado_pago === "pendiente" && Boolean(cita.anticipo_expira_at) && Date.parse(cita.anticipo_expira_at as string) < ahora;
}

export const POLITICA_REEMBOLSO_TEXTO: Record<PoliticaReembolso, string> = {
  sin_reembolso: "Sin reembolso: lo pagado en línea no es reembolsable.",
  "24h": "Reembolso si cancelas con al menos 24 horas de anticipación.",
  "48h": "Reembolso si cancelas con al menos 48 horas de anticipación.",
  "72h": "Reembolso si cancelas con al menos 72 horas de anticipación.",
};

export const ESTADO_PAGO_TEXTO: Record<string, string> = {
  pagado: "Pagado",
  reembolsado: "Reembolsado",
  expirado: "Expirado: el horario fue liberado por falta de pago",
};

/** Texto del estado de pago para la página de gestión; null si no hay nada que mostrar. */
export function describirEstadoPago(
  cita: { estado_pago?: string | null; anticipo_expira_at?: string | null },
  zonaHoraria?: string | null,
): string | null {
  if (cita.estado_pago === "pendiente") {
    if (!cita.anticipo_expira_at) return "Pago pendiente";
    const hora = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zonaHoraria || undefined })
      .format(new Date(cita.anticipo_expira_at));
    return `Pago pendiente — tienes hasta las ${hora}`;
  }
  return (cita.estado_pago && ESTADO_PAGO_TEXTO[cita.estado_pago]) || null;
}
