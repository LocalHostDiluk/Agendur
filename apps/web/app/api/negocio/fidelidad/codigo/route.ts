import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { apiError, apiSuccess, isValidResourceId } from "@/lib/utils/api-error";
import { regenerarCodigoFidelidad } from "@/lib/backend/fidelidad/servicio";

export async function POST(request: NextRequest) {
  try {
    const access = await requireNegocioAccess("billing:write");
    const body = (await request.json().catch(() => null)) as { tarjetaId?: string } | null;
    const tarjetaId = body?.tarjetaId;
    if (!isValidResourceId(tarjetaId)) {
      return apiError("tarjetaId inválido.", undefined, { status: 400, code: "INVALID_UUID" });
    }
    const result = await regenerarCodigoFidelidad(access, tarjetaId);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al regenerar código de fidelidad.", { extra: { route: "POST /api/negocio/fidelidad/codigo" } });
  }
}
