import { NextRequest } from "next/server";
import { NegocioAccessError, requireNegocioAccess } from "@/lib/auth/negocio-access";
import { buscarClientesNegocio } from "@/lib/backend/reservas/buscar-clientes";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

/**
 * GET /api/negocio/clientes?q=...&limit=8
 * Lista o busca clientes registrados dentro del negocio autenticado para cita manual.
 */
export async function GET(request: NextRequest) {
  try {
    const access = await requireNegocioAccess("appointments:read");
    const { searchParams } = new URL(request.url);
    const clientes = await buscarClientesNegocio(
      access,
      searchParams.get("q"),
      searchParams.get("limit"),
    );
    return apiSuccess({ clientes });
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) {
      return apiError(error.message, undefined, { status: error.status, code: error.code });
    }
    return apiError(error, "Error al consultar los clientes del negocio.", {
      extra: { route: "GET /api/negocio/clientes" },
    });
  }
}
