import type { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { adminClient } from "@/lib/supabase/admin";
import { enviarNotificacionEmail } from "@/lib/backend/notificaciones/email-service";
import { getStripeClient } from "./stripe-client";

const CORREO_VENTAS = "datesync@datesync.me";

export interface SolicitudBusinessInput {
  sucursales: number;
  profesionales: number;
  comentario: string;
}

const esEntero = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 999;

/** Valida el cuerpo: enteros 1–999 y comentario opcional de hasta 1000 caracteres. */
export function parseSolicitudBusiness(raw: unknown): SolicitudBusinessInput | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { sucursales, profesionales, comentario = "" } = raw as Record<string, unknown>;
  if (!esEntero(sucursales) || !esEntero(profesionales)) return null;
  if (typeof comentario !== "string" || comentario.trim().length > 1000) return null;
  return { sucursales, profesionales, comentario: comentario.trim() };
}

/** Customer de Stripe del negocio: usa el guardado o lo crea (idempotente) y lo guarda sin tocar estado/plan. */
async function obtenerCustomerId(negocioId: string, email: string, nombre: string): Promise<string> {
  const { data } = await adminClient.from("suscripciones").select("customer_external_id").eq("negocio_id", negocioId).maybeSingle();
  if (data?.customer_external_id) return data.customer_external_id as string;
  const customer = await getStripeClient().customers.create(
    { email, name: nombre, metadata: { negocio_id: negocioId } },
    { idempotencyKey: `customer-${negocioId}` },
  );
  const { error } = await adminClient.from("suscripciones").update({ customer_external_id: customer.id }).eq("negocio_id", negocioId);
  if (error) throw new Error(`No se pudo guardar customer_external_id: ${error.message}`);
  return customer.id;
}

async function avisarPorCorreo(lineas: string[], replyTo: string): Promise<void> {
  const res = await enviarNotificacionEmail({
    to: CORREO_VENTAS,
    subject: "Nueva solicitud de cotización Business",
    text: lineas.join("\n"),
    remitenteNombre: "Agendur",
    replyTo,
  });
  if (!res.enviado) {
    Sentry.captureException(new Error(res.error ?? "No se pudo enviar el aviso de solicitud Business."), {
      extra: { context: "solicitud-business.correo" },
    });
  }
}

export async function crearSolicitudBusiness(
  req: NextRequest,
  params: { negocioId: string; userEmail: string },
): Promise<NextResponse> {
  const limitado = await enforceRateLimitResponse(
    req,
    { limit: 3, windowMs: 60 * 60 * 1000, keyPrefix: `negocio:business:${params.negocioId}` },
    "Ya enviaste varias solicitudes. Intenta de nuevo más tarde.",
  );
  if (limitado) return limitado;

  const input = parseSolicitudBusiness(await req.json().catch(() => null));
  if (!input) {
    return apiError("Indica sucursales y profesionales (1 a 999) y un comentario de máximo 1000 caracteres.", undefined, { status: 400, code: "INVALID_BUSINESS_REQUEST" });
  }

  const { data: negocio } = await adminClient.from("negocios").select("nombre_comercial").eq("id", params.negocioId).maybeSingle();
  const nombre = (negocio?.nombre_comercial as string | undefined) ?? "Negocio";

  const { data: fila, error } = await adminClient
    .from("solicitudes_business")
    .insert({ negocio_id: params.negocioId, sucursales_estimadas: input.sucursales, profesionales_estimados: input.profesionales, comentario: input.comentario || null })
    .select("id")
    .single();
  if (error || !fila) {
    return apiError(error ?? "No se pudo guardar la solicitud.", "No se pudo guardar la solicitud.", { extra: { route: "POST /api/negocio/suscripcion/business" } });
  }

  // La solicitud ya quedó guardada: fallos de Stripe o correo se registran y no la pierden.
  let customerId = "no disponible (revisa Sentry)";
  try {
    customerId = await obtenerCustomerId(params.negocioId, params.userEmail, nombre);
  } catch (err) {
    Sentry.captureException(err, { extra: { context: "solicitud-business.customer", negocioId: params.negocioId } });
  }
  await avisarPorCorreo(
    [
      `Negocio: ${nombre}`,
      `ID del negocio: ${params.negocioId}`,
      `ID de la solicitud: ${fila.id}`,
      `Correo del propietario: ${params.userEmail}`,
      `Customer de Stripe: ${customerId}`,
      `Sucursales estimadas: ${input.sucursales}`,
      `Profesionales estimados: ${input.profesionales}`,
      `Comentario: ${input.comentario || "(sin comentario)"}`,
      "",
      "Crea la cotización en Stripe para este cliente con metadata plan_nombre=business",
    ],
    params.userEmail,
  );

  return apiSuccess({ message: "Recibimos tu solicitud; te contactaremos por correo.", solicitudId: fila.id });
}
