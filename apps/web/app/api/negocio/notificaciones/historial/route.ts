import { NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { consultarHistorialNotificaciones } from "@/lib/backend/notificaciones/configuracion-notificaciones";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

export async function GET(): Promise<NextResponse> {
  try {
    const access = await requireNegocioAccess("config:read");
    const result = await consultarHistorialNotificaciones(access);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error interno al consultar historial de notificaciones.", {
      extra: { route: "GET /api/negocio/notificaciones/historial" },
    });
  }
}
