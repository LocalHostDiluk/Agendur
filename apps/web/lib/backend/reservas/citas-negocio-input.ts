import { NextResponse } from "next/server";
import { apiError, isValidResourceId } from "@/lib/utils/api-error";
import { isCalendarDate } from "@/lib/utils/business-date";
import type { CrearReservaInput } from "./crear-reserva";

export const MAX_NOTAS_LENGTH = 2000;

const badInput = (msg: string, code = "INVALID_BOOKING_DATA") => apiError(msg, undefined, { status: 400, code });

export function parseCreateCitaInput(body: unknown): CrearReservaInput | NextResponse {
  const p = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  if (!p) return badInput("Datos de reserva inválidos.");
  const reqKeys = ["sucursalId", "servicioId", "profesionalId", "fecha", "hora", "clienteNombre", "clienteApellido"] as const;
  if (reqKeys.some((k) => typeof p[k] !== "string" || !(p[k] as string).trim())) {
    return badInput("Campos requeridos faltantes: sucursalId, servicioId, profesionalId, clienteNombre, clienteApellido, fecha, hora.", "MISSING_REQUIRED_FIELDS");
  }
  if ([p.sucursalId, p.servicioId, p.profesionalId].some((id) => !isValidResourceId(id))) {
    return badInput("Identificadores de reserva inválidos.", "INVALID_UUID");
  }
  const clienteNombre = (p.clienteNombre as string).trim();
  const clienteApellido = (p.clienteApellido as string).trim();
  const hora = (p.hora as string).trim();
  if (!isCalendarDate(p.fecha)) return badInput("La fecha debe ser válida y usar YYYY-MM-DD.", "INVALID_DATE_FORMAT");
  if (!/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(hora)) return badInput("La hora debe ser válida y usar HH:MM.", "INVALID_TIME_FORMAT");
  if (clienteNombre.length > 100 || clienteApellido.length > 100 ||
      [p.clientePhone, p.clienteEmail, p.notasCliente].some((v) => v != null && typeof v !== "string")) {
    return badInput("Datos de reserva inválidos.");
  }
  const rawPhone = typeof p.clientePhone === "string" ? p.clientePhone.trim() : "";
  const digits = rawPhone.replace(/\D/g, "");
  if (rawPhone && (!/^[+]?[0-9\s().-]+$/.test(rawPhone) || !/^[1-9]\d{7,14}$/.test(digits))) {
    return badInput("Teléfono de cliente inválido.");
  }
  const rawEmail = typeof p.clienteEmail === "string" ? p.clienteEmail.trim() : "";
  if (rawEmail && (rawEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail))) return badInput("Correo electrónico inválido.");
  const rawNotas = typeof p.notasCliente === "string" ? p.notasCliente.trim() : "";
  if (rawNotas.length > MAX_NOTAS_LENGTH) return badInput(`Las notas del cliente no pueden exceder ${MAX_NOTAS_LENGTH} caracteres.`);
  return {
    sucursalId: (p.sucursalId as string).trim(), servicioId: (p.servicioId as string).trim(), profesionalId: (p.profesionalId as string).trim(),
    fecha: p.fecha, hora, clienteNombre, clienteApellido,
    clientePhone: rawPhone ? `+${digits}` : null, clienteEmail: rawEmail || null, notasCliente: rawNotas || null,
    aceptaPrivacidad: true, aceptaPoliticaCancelacion: true,
  };
}
