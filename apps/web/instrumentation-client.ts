import * as Sentry from "@sentry/nextjs";

if (process.env.NEXT_PUBLIC_SENTRY_DSN && typeof window !== "undefined") {
  window.setTimeout(() => {
    void import("./sentry.client.config");
  }, 4500);
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
