import { NextRequest } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { validarVisitaFidelidad } from "@/lib/backend/fidelidad/servicio";

export async function POST(request: NextRequest) {
  try {
    const access = await requireNegocioAccess("appointments:write");
    const body = (await request.json().catch(() => null)) as { token?: string; codigo?: string; citaId?: string } | null;
    const result = await validarVisitaFidelidad(access, { token: body?.token, codigo: body?.codigo, citaId: body?.citaId });
    if (result instanceof Response) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al validar visita de fidelidad.", { extra: { route: "POST /api/negocio/fidelidad/validar" } });
  }
}
