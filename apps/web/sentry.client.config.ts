import * as Sentry from "@sentry/nextjs";
import {
  getSentryTracesSampleRate,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
} from "./lib/utils/sentry-scrub";

const serverDsn =
  typeof process !== "undefined" ? process.env.SENTRY_DSN : undefined;
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || serverDsn;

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
