import { NextRequest } from "next/server";
import {
  obtenerDisponibilidadDetallada,
  obtenerProximasFechasDisponibles,
} from "@/lib/backend/reservas/disponibilidad";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { UUID } from "@/lib/schedules/special";
import { isCalendarDate } from "@/lib/utils/business-date";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

/**
 * GET /api/cliente/disponibilidad?sucursalId=...&servicioId=...&fecha=YYYY-MM-DD[&profesionalId=...]
 * Retorna las franjas horarias libres calculadas a 2 niveles.
 */
export async function GET(request: NextRequest) {
  try {
    const rateLimited = await enforceRateLimitResponse(
      request,
      { limit: 60, windowMs: 60 * 1000, keyPrefix: "cliente:disponibilidad" },
      "Demasiadas solicitudes de disponibilidad. Intenta más tarde.",
    );
    if (rateLimited) return rateLimited;

    const { searchParams } = new URL(request.url);
    const sucursalId = searchParams.get("sucursalId")?.trim();
    const servicioId = searchParams.get("servicioId")?.trim();
    const fecha = searchParams.get("fecha")?.trim();
    const profesionalId = searchParams.get("profesionalId")?.trim() || undefined;

    if (!sucursalId || !servicioId || !fecha) {
      return apiError(
        "Los parámetros sucursalId, servicioId y fecha (YYYY-MM-DD) son requeridos.",
        undefined,
        { status: 400, code: "MISSING_REQUIRED_PARAMS" },
      );
    }

    // Fecha de calendario real: la regex sola acepta 2026-02-31.
    if (!isCalendarDate(fecha)) {
      return apiError("El formato de fecha debe ser YYYY-MM-DD.", undefined, {
        status: 400,
        code: "INVALID_DATE_FORMAT",
      });
    }

    if (!UUID.test(sucursalId) || !UUID.test(servicioId) || (profesionalId !== undefined && !UUID.test(profesionalId))) {
      return apiError("Los identificadores proporcionados no son válidos.", undefined, {
        status: 400,
        code: "INVALID_PARAMS",
      });
    }

    const { horarios, disponiblesPorHora } = await obtenerDisponibilidadDetallada({
      sucursalId,
      servicioId,
      fecha,
      profesionalId,
      aplicarVentana: true,
    });

    const incluirSugerencias = searchParams.get("incluirSugerencias") === "1";
    const proximasFechasDisponibles =
      incluirSugerencias && horarios.length === 0
        ? await obtenerProximasFechasDisponibles({ sucursalId, servicioId, fecha, profesionalId, aplicarVentana: true })
        : undefined;

    return apiSuccess({
      sucursalId,
      servicioId,
      fecha,
      profesionalId: profesionalId || null,
      horarios,
      disponiblesPorHora,
      ...(proximasFechasDisponibles ? { proximasFechasDisponibles } : {}),
    });
  } catch (error: unknown) {
    return apiError(error, "Error al consultar disponibilidad.", {
      extra: { route: "GET /api/cliente/disponibilidad" },
    });
  }
}
