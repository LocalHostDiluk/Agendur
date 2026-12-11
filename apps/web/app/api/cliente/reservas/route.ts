import { NextRequest, NextResponse } from "next/server";
import { crearReservaCita } from "@/lib/backend/reservas/crear-reserva";
import { apiError, apiSuccess, isValidResourceId } from "@/lib/utils/api-error";
import { checkRateLimit, getClientIp, shouldEnforceRateLimit } from "@/lib/security/rate-limit";
import { shouldEnforceTurnstile, verifyTurnstileToken } from "@/lib/security/turnstile";
import { isCalendarDate } from "@/lib/utils/business-date";

const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9:_-]{8,128}$/;

/**
 * POST /api/cliente/reservas
 * Crea una reserva de cita validando Turnstile, disponibilidad, idempotencia y sobreventa.
 */
export async function POST(request: NextRequest) {
  try {
    if (shouldEnforceRateLimit()) {
      const limit = await checkRateLimit(request, { limit: 20, windowMs: 10 * 60 * 1000, keyPrefix: "cliente:reservas" });
      if (!limit.success) {
        const retrySeconds = Math.max(1, Math.ceil((limit.resetTime - Date.now()) / 1000));
        return NextResponse.json(
          { success: false, ok: false, code: "RATE_LIMITED", error: "Demasiados intentos de reserva. Intenta más tarde." },
          {
            status: 429,
            headers: {
              "Retry-After": String(retrySeconds),
              "X-RateLimit-Limit": String(limit.limit),
              "X-RateLimit-Remaining": String(limit.remaining),
            },
          },
        );
      }
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return apiError("Datos de reserva inválidos.", undefined, { status: 400 });

    const {
      sucursalId,
      servicioId,
      profesionalId,
      clienteNombre,
      clienteApellido,
      clientePhone,
      clienteEmail,
      fecha,
      hora,
      notasCliente,
      aceptaPrivacidad,
      aceptaPoliticaCancelacion,
      turnstileToken,
      idempotencyKey,
      profesionalesAlternos,
      pagarTotal,
    } = body as Record<string, unknown>;
    // "Cualquier profesional": se prueban aquí los alternos porque el token de Turnstile es de un solo uso.
    const alternos = (Array.isArray(profesionalesAlternos) ? profesionalesAlternos : []).filter(isValidResourceId).slice(0, 10) as string[];

    if (shouldEnforceTurnstile()) {
      const verified = await verifyTurnstileToken(
        typeof turnstileToken === "string" ? turnstileToken : undefined,
        getClientIp(request),
      );
      if (!verified.success) {
        const isUnavailable =
          verified.error?.includes("no disponible") || verified.error?.includes("comunicarse");
        return apiError(
          verified.error || "Por favor completa la verificación de seguridad anti-spam.",
          undefined,
          { status: isUnavailable ? 503 : 400, code: "TURNSTILE_FAILED", capture: false },
        );
      }
    }

    if (
      !sucursalId || !servicioId || !profesionalId ||
      !clienteNombre || !clienteApellido || !fecha || !hora
    ) {
      return apiError(
        "Campos requeridos faltantes: sucursalId, servicioId, profesionalId, clienteNombre, clienteApellido, fecha, hora.",
        undefined,
        { status: 400, code: "MISSING_REQUIRED_FIELDS" },
      );
    }

    const cleanPhone = typeof clientePhone === "string"
      ? clientePhone.replace(/[\s\-().]/g, "").trim()
      : null;

    if ([sucursalId, servicioId, profesionalId].some((id) => !isValidResourceId(id)) ||
        typeof clienteNombre !== "string" || !clienteNombre.trim() || clienteNombre.trim().length > 100 ||
        typeof clienteApellido !== "string" || !clienteApellido.trim() || clienteApellido.trim().length > 100 ||
        (clientePhone !== undefined && clientePhone !== null &&
          (typeof clientePhone !== "string" || (clientePhone.trim() !== "" && !/^\+?[1-9]\d{7,14}$/.test(cleanPhone ?? "")))) ||
        (clienteEmail !== undefined && clienteEmail !== null &&
          (typeof clienteEmail !== "string" || (clienteEmail.trim() &&
            (clienteEmail.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clienteEmail.trim()))))) ||
        (notasCliente !== undefined && notasCliente !== null &&
          (typeof notasCliente !== "string" || notasCliente.length > 2000)) ||
        (idempotencyKey !== undefined && idempotencyKey !== null &&
          (typeof idempotencyKey !== "string" || !IDEMPOTENCY_PATTERN.test(idempotencyKey.trim())))) {
      return apiError("Datos de reserva inválidos.", undefined, { status: 400, code: "INVALID_BOOKING_DATA" });
    }
    if (!isCalendarDate(fecha)) {
      return apiError("La fecha debe ser válida y usar YYYY-MM-DD.", undefined, {
        status: 400,
        code: "INVALID_DATE_FORMAT",
      });
    }
    if (typeof hora !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(hora)) {
      return apiError("La hora debe ser válida y usar HH:MM.", undefined, { status: 400, code: "INVALID_TIME_FORMAT" });
    }
    if (aceptaPrivacidad !== true) {
      return apiError("Debes aceptar el aviso de privacidad.", undefined, { status: 400, code: "PRIVACY_CONSENT_REQUIRED" });
    }

    const reserva = {
      sucursalId: (sucursalId as string).trim(),
      servicioId: (servicioId as string).trim(),
      clienteNombre: clienteNombre.trim(),
      clienteApellido: clienteApellido.trim(),
      clientePhone: cleanPhone || null,
      clienteEmail: typeof clienteEmail === "string" ? clienteEmail.trim() : null,
      fecha,
      hora,
      notasCliente: typeof notasCliente === "string" ? notasCliente.trim() : null,
      aceptaPrivacidad,
      aceptaPoliticaCancelacion: aceptaPoliticaCancelacion === true,
      idempotencyKey: typeof idempotencyKey === "string" ? idempotencyKey.trim() : null,
    };
    const candidatos = [(profesionalId as string).trim(), ...alternos.map((id) => id.trim())];
    for (const [i, candidato] of candidatos.entries()) {
      try {
        const opciones = { aplicarVentanaReserva: true, cobrarAnticipo: { pagarTotal: pagarTotal === true } };
        const nuevaCita = await crearReservaCita({ ...reserva, profesionalId: candidato }, opciones);
        return apiSuccess({ cita: nuevaCita, ...(nuevaCita.checkout_url ? { checkoutUrl: nuevaCita.checkout_url } : {}) }, 201);
      } catch (error) {
        if ((error as { code?: string }).code !== "SLOT_UNAVAILABLE" || i === candidatos.length - 1) throw error;
      }
    }
    throw new Error("Sin profesionales candidatos.");
  } catch (error: unknown) {
    return apiError(error, "Error al procesar la reservación.", {
      extra: { route: "POST /api/cliente/reservas" },
    });
  }
}
