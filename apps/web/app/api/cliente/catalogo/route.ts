import { NextRequest } from "next/server";
import { consultarCatalogoNegocio } from "@/lib/backend/reservas/catalogo-publico";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

const MAX_SLUG_LENGTH = 120;

/**
 * GET /api/cliente/catalogo?slug={slug}
 * Endpoint público que entrega el catálogo activo de un negocio para el portal de reservas.
 */
export async function GET(request: NextRequest) {
  try {
    const rateLimited = await enforceRateLimitResponse(
      request,
      { limit: 60, windowMs: 60 * 1000, keyPrefix: "cliente:catalogo" },
      "Demasiadas solicitudes de catálogo. Intenta más tarde.",
    );
    if (rateLimited) return rateLimited;

    const slug = new URL(request.url).searchParams.get("slug")?.trim();
    if (!slug) {
      return apiError("El parámetro slug es requerido.", undefined, {
        status: 400,
        code: "MISSING_SLUG_PARAM",
      });
    }
    if (slug.length > MAX_SLUG_LENGTH) {
      return apiError("El parámetro slug excede la longitud permitida.", undefined, {
        status: 400,
        code: "INVALID_SLUG_PARAM",
      });
    }

    const catalogo = await consultarCatalogoNegocio(slug);
    if (!catalogo) {
      return apiError("Negocio no encontrado.", undefined, {
        status: 404,
        code: "BUSINESS_NOT_FOUND",
      });
    }

    const response = apiSuccess({ data: catalogo });
    response.headers.set("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
    return response;
  } catch (error: unknown) {
    return apiError(error, "Error interno al obtener catálogo.", {
      extra: { route: "GET /api/cliente/catalogo" },
    });
  }
}
