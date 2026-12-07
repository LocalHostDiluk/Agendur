import { NextResponse } from "next/server";

/**
 * Módulo de Rate Limiting por IP o identificador de recurso para Agendur.
 * Implementa Sliding Window en Upstash Redis (script Lua atómico vía REST)
 * con fallback en memoria y auto-limpieza periódica.
 */

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  keyPrefix?: string;
  identifier?: string;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetTime: number;
}

interface MemoryBucket {
  timestamps: number[];
  maxWindowMs: number;
}

const MAX_IP_LENGTH = 64;
const MAX_IDENTIFIER_LENGTH = 128;
const UPSTASH_TIMEOUT_MS = 3000;
const RESOURCE_PREFIX_PATTERN = /^negocio:[^:]+:.+/;

const SLIDING_WINDOW_LUA = `
redis.call("ZREMRANGEBYSCORE", KEYS[1], 0, ARGV[1])
local count = redis.call("ZCARD", KEYS[1])
local limit = tonumber(ARGV[4])
local now = tonumber(ARGV[2])
local window = tonumber(ARGV[5])
if count < limit then
  redis.call("ZADD", KEYS[1], now, ARGV[3])
  redis.call("PEXPIRE", KEYS[1], window)
  return {1, limit - count - 1, now + window}
end
local oldest = redis.call("ZRANGE", KEYS[1], 0, 0, "WITHSCORES")
local reset = now + window
if oldest[2] then
  reset = tonumber(oldest[2]) + window
end
return {0, 0, reset}
`.trim();

const memoryStore = new Map<string, MemoryBucket>();

if (typeof setInterval !== "undefined") {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of memoryStore.entries()) {
      const ttl = Math.max(3_600_000, bucket.maxWindowMs);
      bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < ttl);
      if (bucket.timestamps.length === 0) memoryStore.delete(key);
    }
  }, 300_000);
  if (typeof timer === "object" && "unref" in timer && typeof timer.unref === "function") {
    timer.unref();
  }
}

function normalizeValidIp(raw: string | null): string | null {
  if (!raw) return null;
  const candidate = raw.trim();
  if (!candidate || candidate.length > MAX_IP_LENGTH) return null;

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(candidate)) {
    const valid = candidate
      .split(".")
      .every((part) => Number(part) <= 255 && String(Number(part)) === part);
    return valid ? candidate : null;
  }

  if (/^[0-9a-fA-F:.]+$/.test(candidate) && candidate.includes(":")) {
    try {
      new URL(`http://[${candidate}]`);
      return candidate.toLowerCase();
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Obtiene la IP del cliente validando formato IPv4/IPv6 (máx. 64 caracteres).
 * Sólo confía en `cf-connecting-ip` cuando `TRUST_CF_HEADERS === "true"`.
 */
export function getClientIp(request: Request): string {
  const headers = request.headers;
  if (process.env.TRUST_CF_HEADERS === "true") {
    const cfIp = normalizeValidIp(headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  const realIp = normalizeValidIp(headers.get("x-real-ip"));
  if (realIp) return realIp;

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    for (const part of forwardedFor.split(",")) {
      const hopIp = normalizeValidIp(part);
      if (hopIp) return hopIp;
    }
  }
  return "127.0.0.1";
}

function resolveRateLimitKey(request: Request, keyPrefix: string, identifier?: string): string {
  const cleanIdentifier = identifier?.trim();
  if (cleanIdentifier) {
    return `${keyPrefix}:${cleanIdentifier.slice(0, MAX_IDENTIFIER_LENGTH)}`;
  }
  if (RESOURCE_PREFIX_PATTERN.test(keyPrefix)) return keyPrefix;
  return `${keyPrefix}:${getClientIp(request)}`;
}

async function checkUpstashRateLimit(
  upstashUrl: string,
  upstashToken: string,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<RateLimitResult | null> {
  const member = `${now}-${crypto.randomUUID()}`;
  const response = await fetch(`${upstashUrl.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${upstashToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([[
      "EVAL", SLIDING_WINDOW_LUA, "1", key,
      String(now - windowMs), String(now), member, String(limit), String(windowMs),
    ]]),
    signal: AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
  });

  if (!response.ok) return null;
  const results = (await response.json()) as Array<{ result?: unknown; error?: string }>;
  const first = Array.isArray(results) ? results[0] : null;
  if (!first || first.error || !Array.isArray(first.result) || first.result.length < 3) {
    return null;
  }

  const [allowed, remaining, resetTime] = first.result as [number, number, number];
  return {
    success: Number(allowed) === 1,
    limit,
    remaining: Math.max(0, Number(remaining) || 0),
    resetTime: Number(resetTime) || now + windowMs,
  };
}

function checkMemoryRateLimit(key: string, limit: number, windowMs: number, now: number): RateLimitResult {
  let bucket = memoryStore.get(key);
  if (!bucket) {
    bucket = { timestamps: [], maxWindowMs: windowMs };
    memoryStore.set(key, bucket);
  } else if (windowMs > bucket.maxWindowMs) {
    bucket.maxWindowMs = windowMs;
  }

  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);
  if (bucket.timestamps.length >= limit) {
    return {
      success: false,
      limit,
      remaining: 0,
      resetTime: (bucket.timestamps[0] ?? now) + windowMs,
    };
  }

  bucket.timestamps.push(now);
  return {
    success: true,
    limit,
    remaining: limit - bucket.timestamps.length,
    resetTime: now + windowMs,
  };
}

/** Verifica si la solicitud cumple las restricciones de Rate Limiting. */
export async function checkRateLimit(
  request: Request,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const { limit, windowMs, keyPrefix = "global", identifier } = options;
  const key = resolveRateLimitKey(request, keyPrefix, identifier);
  const now = Date.now();
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const redisResult = await checkUpstashRateLimit(upstashUrl, upstashToken, key, limit, windowMs, now);
      if (redisResult) return redisResult;
    } catch {
      // Fallback a memoria si Upstash no responde o falla
    }
  }
  return checkMemoryRateLimit(key, limit, windowMs, now);
}

/** Indica si el rate limiting HTTP debe aplicarse en el entorno actual. */
export function shouldEnforceRateLimit(): boolean {
  return process.env.NODE_ENV !== "test" || process.env.AGENDUR_ENFORCE_RATE_LIMIT === "true";
}

/** Aplica rate limit HTTP (omitiendo `NODE_ENV === "test"` salvo opt-in) y responde `429` con `Retry-After`. */
export async function enforceRateLimitResponse(
  request: Request,
  options: RateLimitOptions,
  errorMessage = "Demasiadas solicitudes. Intenta más tarde.",
): Promise<NextResponse | null> {
  if (!shouldEnforceRateLimit()) return null;

  const rateLimit = await checkRateLimit(request, options);
  if (rateLimit.success) return null;

  const retrySeconds = Math.max(1, Math.ceil((rateLimit.resetTime - Date.now()) / 1000));
  return NextResponse.json(
    { success: false, ok: false, code: "RATE_LIMITED", error: errorMessage },
    {
      status: 429,
      headers: {
        "Retry-After": String(retrySeconds),
        "X-RateLimit-Limit": String(rateLimit.limit),
        "X-RateLimit-Remaining": String(rateLimit.remaining),
      },
    },
  );
}
