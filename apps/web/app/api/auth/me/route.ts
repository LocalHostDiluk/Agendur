import { NegocioAccessError, resolveNegocioAccess } from "@/lib/auth/negocio-access";
import { getAuthMePayload } from "@/lib/backend/auth/bootstrap";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

export async function GET() {
  try {
    const access = await resolveNegocioAccess();
    const result = await getAuthMePayload(access);
    if (!result.ok) {
      return result.response;
    }
    const response = apiSuccess({ data: result.data, ...result.data });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, {
        status: error.status,
        code: error.code,
      });
    }
    return apiError(error, "Error al obtener sesión.");
  }
}
