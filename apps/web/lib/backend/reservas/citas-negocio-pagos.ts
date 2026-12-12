import { NextResponse } from "next/server";
import { reembolsarCitaCancelada } from "@/lib/payments/anticipo-reembolso";
import { apiError } from "@/lib/utils/api-error";

export interface CitaPagoActual {
  estado: string;
  pago_en_linea_total?: boolean | null;
  saldo_cobrado_local_at?: string | null;
}

/** El saldo se cobra en el local solo en citas confirmadas/completadas que no se pagaron completas en línea. */
export function validarCobroLocal(cita: CitaPagoActual): NextResponse | null {
  if (cita.estado !== "confirmada" && cita.estado !== "completada") {
    return apiError("Solo se puede marcar el saldo cobrado en citas confirmadas o completadas.", undefined, { status: 409, code: "INVALID_STATE_TRANSITION" });
  }
  if (cita.pago_en_linea_total) {
    return apiError("Esta cita ya se pagó completa en línea.", undefined, { status: 409, code: "SALDO_NO_APLICA" });
  }
  if (cita.saldo_cobrado_local_at) {
    return apiError("El saldo de esta cita ya está marcado como cobrado en local.", undefined, { status: 409, code: "SALDO_YA_COBRADO" });
  }
  return null;
}

/** Cancelación desde el panel: reembolso completo si la cita estaba pagada. Nunca bloquea la cancelación. */
export async function reembolsarAlCancelarNegocio(negocioId: string, citaId: string): Promise<{ estado_pago?: "reembolsado"; aviso?: string }> {
  const resultado = await reembolsarCitaCancelada({ citaId, negocioId, motivo: "negocio" });
  if (resultado === "reembolsado") return { estado_pago: "reembolsado" };
  if (resultado === "fallido") {
    return { aviso: "La cita se canceló, pero no se pudo emitir el reembolso automático. Reembólsalo desde tu panel de Stripe." };
  }
  return {};
}
