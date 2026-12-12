import { NextRequest } from "next/server";
import { apiError } from "@/lib/utils/api-error";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { crearSolicitudBusiness } from "@/lib/payments/solicitud-business";

/**
 * POST /api/negocio/suscripcion/business
 * Registra una solicitud de cotización del plan Business y avisa al equipo de Agendur.
 */
export async function POST(req: NextRequest) {
  try {
    const access = await requireNegocioAccess("billing:write");
    return await crearSolicitudBusiness(req, { negocioId: access.negocioId, userEmail: access.user.email ?? "" });
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "No se pudo registrar la solicitud.", {
      extra: { route: "POST /api/negocio/suscripcion/business" },
    });
  }
}
