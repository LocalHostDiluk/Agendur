import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import {
  consultarConfigNotificaciones,
  guardarConfigNotificaciones,
} from "@/lib/backend/notificaciones/configuracion-notificaciones";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

export async function GET(): Promise<NextResponse> {
  try {
    const access = await requireNegocioAccess("config:read");
    const result = await consultarConfigNotificaciones(access);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error interno al consultar configuración de notificaciones.", {
      extra: { route: "GET /api/negocio/notificaciones" },
    });
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const access = await requireNegocioAccess("config:write");
    const body: unknown = await request.json().catch(() => null);
    const result = await guardarConfigNotificaciones(access, body);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al actualizar configuración de notificaciones.", {
      extra: { route: "PUT /api/negocio/notificaciones" },
    });
  }
}
