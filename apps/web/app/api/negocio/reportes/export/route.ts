import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { consultarReportesNegocio } from "@/lib/backend/reportes/consultar-reportes";
import { generarCsvReporte } from "@/lib/backend/reportes/exportar-csv";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { apiError } from "@/lib/utils/api-error";
import { parseReportSearchParams } from "@/lib/utils/reportes-data";

/**
 * GET /api/negocio/reportes/export
 * Descarga en CSV UTF-8 el resumen operativo y desglose del periodo autorizado.
 */
export async function GET(request: NextRequest | Request): Promise<NextResponse> {
  try {
    const rateLimited = await enforceRateLimitResponse(
      request,
      { limit: 20, windowMs: 60 * 1000, keyPrefix: "negocio:reportes:export" },
      "Demasiadas exportaciones. Intenta en un momento.",
    );
    if (rateLimited) return rateLimited;

    const access = await requireNegocioAccess("appointments:read");
    const result = await consultarReportesNegocio(access, parseReportSearchParams(new URL(request.url)));

    if (result instanceof NextResponse) return result;
    const csv = generarCsvReporte(result.reporte);
    const { fechaInicio, fechaFin } = result.reporte.periodo;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="reporte-agendur-${fechaInicio}_${fechaFin}.csv"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "No se pudo exportar el reporte en CSV.", {
      extra: { route: "GET /api/negocio/reportes/export" },
    });
  }
}
