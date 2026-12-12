import type { PoliticaReembolso } from "@/lib/types";
import { businessNow, primerMinutoReservable } from "./booking-window";

/** Monto mínimo que se cobra en línea (Stripe rechaza cobros muy pequeños). Bajo este precio no aplica anticipo. */
export const MONTO_MINIMO_ANTICIPO = 10;

/** Monto a cobrar en línea (unidades de moneda, 2 decimales): anticipo por porcentaje (mínimo 10) o el total; 0 si no aplica. */
export function calcularMontoAnticipo(precio: number, porcentaje: number, pagarTotal: boolean): number {
  if (!Number.isFinite(precio) || precio < MONTO_MINIMO_ANTICIPO) return 0;
  if (pagarTotal) return Math.round(precio * 100) / 100;
  const pct = Math.min(100, Math.max(0, Number.isFinite(porcentaje) ? porcentaje : 0));
  return Math.min(precio, Math.max(MONTO_MINIMO_ANTICIPO, Math.round((precio * pct) / 100 * 100) / 100));
}

/** Minutos que faltan para la cita en la zona horaria del negocio (negativo si ya pasó); null si la zona no es válida. */
export function minutosHastaCita(fecha: string, hora: string, timeZone: string | null | undefined, now = new Date()): number | null {
  const ahora = businessNow(timeZone, now);
  if (!ahora) return null;
  const [h, m] = hora.slice(0, 5).split(":").map(Number);
  return (h || 0) * 60 + (m || 0) - (primerMinutoReservable(fecha, ahora, 0) - 1);
}

/** Si el cliente que cancela recibe reembolso completo según la política (sin horas válidas no se reembolsa). */
export function reembolsoClienteAplica(politica: PoliticaReembolso | null | undefined, minutosRestantes: number | null): boolean {
  const horas = ({ "24h": 24, "48h": 48, "72h": 72 } as Record<string, number>)[politica ?? "24h"];
  return horas !== undefined && minutosRestantes !== null && minutosRestantes >= horas * 60;
}

/** Aviso previo a cancelar desde la página de gestión; null si no hay nada pagado en línea. */
export function describirReembolsoCancelacion(
  cita: { estado_pago?: string | null; fecha: string; hora_inicio?: string },
  politica: PoliticaReembolso | null | undefined,
  timeZone: string | null | undefined,
): string | null {
  if (cita.estado_pago !== "pagado") return null;
  if (reembolsoClienteAplica(politica, minutosHastaCita(cita.fecha, cita.hora_inicio ?? "00:00", timeZone))) {
    return "Si cancelas ahora recibirás el reembolso completo de lo que pagaste en línea.";
  }
  return politica === "sin_reembolso"
    ? "Si cancelas no recibirás reembolso: la política del negocio no reembolsa lo pagado en línea."
    : "Si cancelas ahora no recibirás reembolso: ya pasó el plazo de la política del negocio.";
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
