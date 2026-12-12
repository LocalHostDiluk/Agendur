import { adminClient } from "@/lib/supabase/admin";
import { anticipoVencido } from "@/lib/utils/anticipo";
import { hashTokenGestionCita, isValidManageToken } from "./gestion-publica";
import { checkoutAnticipoAbierto } from "./reserva-con-anticipo";

const pagoError = (message: string, status: number, code: string) => Object.assign(new Error(message), { status, code });

/** Reanudar pago: URL de la sesión de Checkout aún abierta de una cita pendiente y no vencida. */
export async function urlPagoPorToken(token: string): Promise<string> {
  if (!isValidManageToken(token)) throw pagoError("El enlace de gestión de cita no es válido.", 404, "APPOINTMENT_NOT_FOUND");
  const { data: cita, error } = await adminClient
    .from("citas")
    .select("negocio_id, estado, estado_pago, anticipo_expira_at, stripe_checkout_session_id")
    .eq("gestion_token_hash", hashTokenGestionCita(token))
    .maybeSingle();
  if (error) throw error;
  if (!cita) throw pagoError("No encontramos esta cita o el enlace ya no está disponible.", 404, "APPOINTMENT_NOT_FOUND");
  if (cita.estado !== "pendiente_pago" || cita.estado_pago !== "pendiente" || anticipoVencido(cita)) {
    throw pagoError("Esta cita ya no espera pago: el plazo venció o el pago ya se registró.", 409, "PAYMENT_NOT_PENDING");
  }

  const { data: negocio, error: negocioErr } = await adminClient.from("negocios").select("stripe_account_id").eq("id", cita.negocio_id).maybeSingle();
  if (negocioErr) throw negocioErr;
  const url = await checkoutAnticipoAbierto(cita, negocio?.stripe_account_id as string | null | undefined);
  if (!url) throw pagoError("El enlace de pago ya no está disponible. Reserva de nuevo para continuar.", 409, "PAYMENT_SESSION_CLOSED");
  return url;
}
