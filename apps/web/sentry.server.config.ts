import * as Sentry from "@sentry/nextjs";
import {
  getSentryTracesSampleRate,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
} from "./lib/utils/sentry-scrub";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN;

Sentry.init({
  dsn,
  environment: process.env.NODE_ENV || "development",
  enabled: Boolean(dsn) && process.env.NODE_ENV !== "test",
  sendDefaultPii: false,
  tracesSampleRate: getSentryTracesSampleRate(),
  beforeSend: scrubSentryEvent,
  beforeBreadcrumb: scrubSentryBreadcrumb,
  debug: false,
});
