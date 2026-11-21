import type { Breadcrumb, ErrorEvent, RequestEventData } from "@sentry/nextjs";

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const JWT_RE = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const SENSITIVE_QUERY_RE = /((?:^|[?&\s])(?:token|code|password|secret|cookie))=[^&\s#]*/gi;
const PHONE_RE =
  /(?<![A-Za-z0-9_-])(?:\+\d{8,15}|(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?|\d{1,4}[\s.-])(?:\d{2,4}[\s.-])?\d{3,4}[\s.-]\d{4})(?![A-Za-z0-9_-])|(?<![A-Za-z0-9_.-])\d{10}(?![A-Za-z0-9_.-])/g;

const SENSITIVE_HEADERS = new Set(["cookie", "set-cookie", "authorization", "x-supabase-auth"]);
const SENSITIVE_PARAMS = new Set(["token", "code", "password", "secret", "cookie"]);
const BREADCRUMB_KEYS = ["url", "body", "query", "from", "to"] as const;

export function scrubPiiText(input: string): string {
  if (!input) return input;
  return input
    .replace(SENSITIVE_QUERY_RE, "$1=[REDACTED]")
    .replace(BEARER_RE, "[TOKEN_REDACTED]")
    .replace(JWT_RE, "[TOKEN_REDACTED]")
    .replace(EMAIL_RE, "[EMAIL_REDACTED]")
    .replace(PHONE_RE, "[PHONE_REDACTED]");
}

export function getSentryTracesSampleRate(): number {
  const raw = typeof process !== "undefined" ? process.env?.SENTRY_TRACES_SAMPLE_RATE?.trim() : undefined;
  if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
  }
  const env = typeof process !== "undefined" ? process.env?.NODE_ENV : undefined;
  return env === "production" ? 0.1 : 1.0;
}

function scrubQueryString(query: RequestEventData["query_string"]): RequestEventData["query_string"] {
  if (typeof query === "string") return scrubPiiText(query);
  if (Array.isArray(query)) {
    return query.map(([k, v]): [string, string] => [
      k,
      SENSITIVE_PARAMS.has(k.toLowerCase()) ? "[REDACTED]" : scrubPiiText(v),
    ]);
  }
  if (query && typeof query === "object") {
    return Object.fromEntries(
      Object.entries(query).map(([k, v]) => [k, SENSITIVE_PARAMS.has(k.toLowerCase()) ? "[REDACTED]" : scrubPiiText(v)]),
    );
  }
  return query;
}

function scrubRequestData(request: RequestEventData): RequestEventData {
  const next: RequestEventData = { ...request };
  delete next.cookies;
  if (typeof next.url === "string") next.url = scrubPiiText(next.url);
  if (next.query_string !== undefined) next.query_string = scrubQueryString(next.query_string);
  if (next.headers) {
    const cleanHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(next.headers)) {
      if (!SENSITIVE_HEADERS.has(k.toLowerCase())) cleanHeaders[k] = scrubPiiText(v);
    }
    next.headers = cleanHeaders;
  }
  return next;
}

export function scrubSentryBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  const next: Breadcrumb = { ...breadcrumb };
  if (typeof next.message === "string") next.message = scrubPiiText(next.message);
  if (next.data && typeof next.data === "object") {
    const data: Record<string, unknown> = { ...next.data };
    for (const key of BREADCRUMB_KEYS) {
      const value = data[key];
      if (typeof value === "string") data[key] = scrubPiiText(value);
    }
    next.data = data;
  }
  return next;
}

export function scrubSentryEvent(event: ErrorEvent): ErrorEvent {
  const next: ErrorEvent = { ...event };
  if (typeof next.message === "string") next.message = scrubPiiText(next.message);
  if (next.exception?.values) {
    next.exception = {
      ...next.exception,
      values: next.exception.values.map((ex) =>
        typeof ex.value === "string" ? { ...ex, value: scrubPiiText(ex.value) } : ex,
      ),
    };
  }
  if (next.request) next.request = scrubRequestData(next.request);
  if (next.user) {
    if (next.user.id !== undefined) next.user = { id: next.user.id };
    else delete next.user;
  }
  if (Array.isArray(next.breadcrumbs)) {
    next.breadcrumbs = next.breadcrumbs.map((b) => scrubSentryBreadcrumb(b));
  }
  return next;
}
