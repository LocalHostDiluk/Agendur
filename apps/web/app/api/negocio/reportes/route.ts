import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { consultarReportesNegocio } from "@/lib/backend/reportes/consultar-reportes";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { apiError, apiSuccess } from "@/lib/utils/api-error";
import { parseReportSearchParams } from "@/lib/utils/reportes-data";

/**
 * GET /api/negocio/reportes
 * Retorna KPIs, gráficas y desglose por profesional del negocio dentro del alcance del rol.
 */
export async function GET(request: NextRequest | Request): Promise<NextResponse> {
  try {
    const rateLimited = await enforceRateLimitResponse(
      request,
      { limit: 60, windowMs: 60 * 1000, keyPrefix: "negocio:reportes:get" },
      "Demasiadas consultas de reportes. Intenta en un momento.",
    );
    if (rateLimited) return rateLimited;

    const access = await requireNegocioAccess("appointments:read");
    const result = await consultarReportesNegocio(access, parseReportSearchParams(new URL(request.url)));

    if (result instanceof NextResponse) return result;
    return apiSuccess(result);
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "No se pudieron cargar los reportes del negocio.", {
      extra: { route: "GET /api/negocio/reportes" },
    });
  }
}
