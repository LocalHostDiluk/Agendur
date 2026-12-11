import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { actualizarPermisosRoles, consultarPermisosRoles } from "@/lib/backend/personal/permisos";

function accessFailure(error: unknown): NextResponse | null {
  if (!(error instanceof NegocioAccessError)) return null;
  return apiError(error.message, undefined, { status: error.status, code: error.code });
}

export async function GET(): Promise<NextResponse> {
  try {
    const access = await requireNegocioAccess("staff:read");
    return apiSuccess(await consultarPermisosRoles(access));
  } catch (error: unknown) {
    return accessFailure(error) ?? apiError(error, "Error interno al consultar permisos.", {
      extra: { route: "GET /api/negocio/permisos" },
    });
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    // config:write solo lo tiene el dueño; actualizarPermisosRoles lo vuelve a comprobar.
    const access = await requireNegocioAccess("config:write");
    const body: unknown = await request.json().catch(() => null);
    const result = await actualizarPermisosRoles(access, body);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    return accessFailure(error) ?? apiError(error, "Error interno al guardar permisos.", {
      extra: { route: "PUT /api/negocio/permisos" },
    });
  }
}
