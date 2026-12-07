import { NextResponse } from "next/server";
import { apiError } from "@/lib/utils/api-error";

const FORWARDED_HOST_PATTERN = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

export interface TrustedOriginOptions {
  requireOriginHeader?: boolean;
  code?: string | null;
}

/** Resuelve el origen público respetando cabeceras de proxy solo si están habilitadas. */
export function resolveRequestOrigin(request: Request): string {
  const parsed = new URL(request.url);
  const trustProxy =
    process.env.TRUST_PROXY_HEADERS === "true" || process.env.TRUST_CF_HEADERS === "true";
  if (!trustProxy) return parsed.origin;

  const rawHost = request.headers.get("x-forwarded-host");
  const forwardedHost = rawHost?.split(",")[0]?.trim();
  const validHost =
    forwardedHost && !forwardedHost.startsWith(".") && FORWARDED_HOST_PATTERN.test(forwardedHost);
  if (rawHost !== null && !validHost) return parsed.origin;

  const host = forwardedHost || parsed.host;
  const rawProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const defaultProto = parsed.protocol === "https:" ? "https" : "http";
  const proto = rawProto === "https" || rawProto === "http" ? rawProto : defaultProto;
  try {
    return new URL(`${proto}://${host}`).origin;
  } catch {
    return parsed.origin;
  }
}

/** Valida `Origin` contra el origen esperado o `Sec-Fetch-Site` si falta `Origin`. */
export function isTrustedOrigin(request: Request, options?: TrustedOriginOptions): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) {
    return origin === resolveRequestOrigin(request) || origin === new URL(request.url).origin;
  }
  if (options?.requireOriginHeader) return false;
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === null) return true;
  const site = secFetchSite.trim().toLowerCase();
  return site === "same-origin" || site === "none";
}

/** Valida origen en rutas mutantes y retorna HTTP `403` ante discrepancia. */
export function assertTrustedOrigin(
  request: Request | undefined,
  options?: TrustedOriginOptions,
): NextResponse | null {
  if (!request || isTrustedOrigin(request, options)) return null;
  const code = options?.code === undefined ? "ORIGIN_MISMATCH" : options.code;
  return apiError("Origen no permitido.", undefined, {
    status: 403,
    ...(code ? { code } : {}),
    capture: false,
  });
}
