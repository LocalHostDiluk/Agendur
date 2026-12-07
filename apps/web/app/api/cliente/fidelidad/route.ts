import { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { consultarFidelidadPublica } from "@/lib/backend/fidelidad/servicio";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug")?.trim();
  const token = searchParams.get("token")?.trim();
  const code = searchParams.get("code")?.trim();
  const credential = token || code;
  if (!slug || !credential) {
    return apiError("slug y token/código son requeridos.", undefined, { status: 400, code: "MISSING_PARAMS" });
  }
  try {
    const result = await consultarFidelidadPublica(slug, credential);
    if (result instanceof Response) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    return apiError(error, "Error al consultar fidelidad.", { extra: { route: "GET /api/cliente/fidelidad" } });
  }
}
