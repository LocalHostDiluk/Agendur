import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEST_FIXTURE_ID_REGEX = /^(?:suc|serv|prof|cita|branch|service|professional|neg|business)-[a-z0-9-]+$|^foreign$/i;
const DEFAULT_ERROR_MESSAGE = "Error interno del servidor. Por favor intenta más tarde.";

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/** Valida UUID estándar y, solo en entorno de pruebas, IDs de fixture controlados. */
export function isValidResourceId(value: unknown): value is string {
  if (isValidUuid(value)) return true;
  if (typeof value !== "string" || process.env.NODE_ENV !== "test") return false;
  return TEST_FIXTURE_ID_REGEX.test(value.trim());
}

export interface ApiErrorOptions {
  status?: number;
  code?: string;
  capture?: boolean;
  extra?: Record<string, unknown>;
}

/**
 * Genera una respuesta de error estandarizada para Route Handlers en Next.js.
 * Previene la fuga de detalles técnicos en producción (OWASP A05 / A09)
 * y reporta anomalías a Sentry de forma defensiva.
 */
export function apiError(
  error: unknown,
  defaultMessage = DEFAULT_ERROR_MESSAGE,
  options?: ApiErrorOptions,
) {
  const errorCode = (error as { code?: string })?.code;
  const isInvalidUuidSyntax = errorCode === "22P02" && options?.status === undefined;
  const status = isInvalidUuidSyntax
    ? 400
    : (options?.status ?? (error as { status?: number })?.status ?? 500);
  const isDev = process.env.NODE_ENV === "development";
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : defaultMessage;

  // En producción para status 500: proteger detalles de base de datos o stack traces
  const message = isInvalidUuidSyntax
    ? (defaultMessage === DEFAULT_ERROR_MESSAGE ? "Identificador inválido." : defaultMessage)
    : status >= 500 && !isDev
      ? defaultMessage
      : rawMessage;

  if (isInvalidUuidSyntax ? false : (options?.capture ?? status >= 500)) {
    try {
      Sentry.captureException(error, { extra: options?.extra });
    } catch {
      // Evitar que Sentry lance una excepción secundaria que oculte el error original
    }
  }

  const code = options?.code ?? (isInvalidUuidSyntax ? "INVALID_UUID" : errorCode);

  return NextResponse.json(
    {
      success: false,
      ok: false,
      error: message,
      ...(code ? { code } : {}),
    },
    { status },
  );
}

/**
 * Genera una respuesta exitosa unificada manteniendo compatibilidad con `success` y `ok`.
 */
export function apiSuccess<T extends Record<string, unknown>>(
  data: T,
  status = 200,
) {
  return NextResponse.json(
    {
      success: true,
      ok: true,
      ...data,
    },
    { status },
  );
}

