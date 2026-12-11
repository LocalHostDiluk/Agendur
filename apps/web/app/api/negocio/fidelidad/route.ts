import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { apiError, apiSuccess, isValidResourceId } from "@/lib/utils/api-error";
import { asegurarTarjetaFidelidad, listarFidelidadNegocio } from "@/lib/backend/fidelidad/servicio";

export async function GET() {
  try {
    const access = await requireNegocioAccess("billing:read");
    const result = await listarFidelidadNegocio(access);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al consultar fidelidad.", { extra: { route: "GET /api/negocio/fidelidad" } });
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireNegocioAccess("billing:write");
    const body: unknown = await request.json().catch(() => null);
    const clienteId = (body as { clienteId?: string } | null)?.clienteId;
    if (!isValidResourceId(clienteId)) {
      return apiError("clienteId inválido.", undefined, { status: 400, code: "INVALID_UUID" });
    }
    const result = await asegurarTarjetaFidelidad(access, clienteId);
    if (result instanceof NextResponse) return result;
    return apiSuccess(result, 201);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al crear tarjeta de fidelidad.", { extra: { route: "POST /api/negocio/fidelidad" } });
  }
}
