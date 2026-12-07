# Ejecución de Tarea `T10` — Plan A (Lote 3)

- **IDs de auditoría resueltos:** `INC-12`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L515-L546)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

## 1. Cambios implementados

1. **Utilidades de scrubbing PII y tasa de muestreo (`INC-12`):**
   - [apps/web/lib/utils/sentry-scrub.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/sentry-scrub.ts):
     - `scrubPiiText(input: string)`: redacta parámetros sensibles en query strings (`token`, `code`, `password`, `secret`, `cookie` -> `"$1=[REDACTED]"`), tokens `Bearer` y JWTs (`eyJ...`) como `"[TOKEN_REDACTED]"`, correos electrónicos como `"[EMAIL_REDACTED]"` y teléfonos E.164/locales como `"[PHONE_REDACTED]"` preservando fechas ISO y UUIDs.
     - `getSentryTracesSampleRate()`: lee `process.env.SENTRY_TRACES_SAMPLE_RATE` si es un número finito válido en `[0, 1]`, y en caso contrario retorna `0.1` en `production` o `1.0` fuera de producción.
     - `scrubSentryEvent(event: ErrorEvent): ErrorEvent` (`beforeSend`): elimina `request.cookies`, filtra cabeceras sensibles (`cookie`, `set-cookie`, `authorization`, `x-supabase-auth`) sin distinguir mayúsculas, conserva únicamente `user.id` (eliminando `email`, `ip_address`, `username` o el objeto `user` completo si falta `id`), y aplica `scrubPiiText` sobre `event.message`, `exception.values[*].value`, `request.url`, `request.query_string` (string, objeto o tuplas), cabeceras restantes y `event.breadcrumbs`.
     - `scrubSentryBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb` (`beforeBreadcrumb`): aplica `scrubPiiText` sobre `breadcrumb.message` y `breadcrumb.data.{url, body, query, from, to}`.
     - Sin uso de `any` y compatible de forma estricta con los tipos `ErrorEvent`, `Breadcrumb` y `RequestEventData` de `@sentry/nextjs@10.73.0`.

2. **Configuración unificada client/server/edge e instrumentación cliente Next.js 16 (`INC-12`):**
   - [apps/web/sentry.client.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.client.config.ts), [apps/web/sentry.server.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.server.config.ts) y [apps/web/sentry.edge.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.edge.config.ts):
     - Configuran `dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN` (con guardia `typeof process !== "undefined"` en cliente para `SENTRY_DSN`), `environment: process.env.NODE_ENV || "development"`, `enabled: Boolean(dsn) && process.env.NODE_ENV !== "test"`, `sendDefaultPii: false`, `tracesSampleRate: getSentryTracesSampleRate()`, `beforeSend: scrubSentryEvent` y `beforeBreadcrumb: scrubSentryBreadcrumb`.
   - [apps/web/instrumentation-client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/instrumentation-client.ts):
     - Importa `./sentry.client.config` y exporta `onRouterTransitionStart = Sentry.captureRouterTransitionStart` siguiendo la convención nativa de Next.js 16 sin modificar [apps/web/next.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/next.config.ts).

3. **Pruebas unitarias sin `mock.module` global (`INC-12`):**
   - [apps/web/tests/sentry-config.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sentry-config.test.ts):
     - Prueba `scrubPiiText`, `getSentryTracesSampleRate`, `scrubSentryEvent`, `scrubSentryBreadcrumb` y la inicialización `client`/`server`/`edge` más `instrumentation-client.ts` usando `spyOn(Sentry, "init")` restaurado en `finally` (sin `mock.module`).

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [apps/web/lib/utils/sentry-scrub.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/sentry-scrub.ts) | Creado | 99 | `<= 100` |
| [apps/web/instrumentation-client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/instrumentation-client.ts) | Creado | 4 | — |
| [apps/web/sentry.client.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.client.config.ts) | Modificado | 21 | — |
| [apps/web/sentry.server.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.server.config.ts) | Modificado | 19 | — |
| [apps/web/sentry.edge.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.edge.config.ts) | Modificado | 19 | — |
| [apps/web/tests/sentry-config.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sentry-config.test.ts) | Creado | 228 | — |
| [auditoria/ejecucion_planA_T10.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T10.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur && bun test apps/web/tests/sentry-config.test.ts && bun run typecheck && bun run lint && bun run build`:
   - `bun test apps/web/tests/sentry-config.test.ts`: **8 pass, 0 fail, 62 expect() calls**.
   - `bun run typecheck`: **exit 0** (`✓ Types generated successfully`, `tsc --noEmit` sin errores).
   - `bun run lint`: **exit 0** (`0` errores; solo 3 warnings preexistentes en `Modal.tsx:36`, `use-shell-actions.ts:47` y `dashboard-visual-alignment.test.tsx:15`).
   - `bunx eslint` focalizado en los 6 archivos de `T10`: **exit 0** (`0` errores, `0` warnings).
   - `bun run build`: **exit 0** offline (`Next.js 16.3.4 (Turbopack)`, `42/42` rutas generadas).
2. Aislamiento y regresión:
   - `bun test apps/web/tests/payments.test.ts`: **37 pass, 0 fail, 163 expect() calls** (incluyendo cabeceras en `next.config.ts`).
   - `bun test apps/web/tests/processing-overlay.test.tsx apps/web/tests/errors.test.tsx apps/web/tests/sentry-config.test.ts apps/web/tests/realtime.test.ts`: **43 pass, 0 fail, 208 expect() calls**.
   - `git diff -- apps/web/next.config.ts` vacío y `git diff --check` sin incidencias.

---
- `Busqué: Sentry, scrub, redact, pii, NODE_ENV y mock.module en apps/web/components, apps/web/lib, apps/web/tests y tipos de @sentry/nextjs@10.73.0`
- `Reutilicé: @sentry/nextjs (init, captureRouterTransitionStart, Breadcrumb, ErrorEvent, RequestEventData) y la convención nativa de Next.js 16 sin alterar next.config.ts`
- `Creé: apps/web/lib/utils/sentry-scrub.ts, apps/web/instrumentation-client.ts, apps/web/tests/sentry-config.test.ts y auditoria/ejecucion_planA_T10.md — porque no existía equivalente`
- `Líneas por archivo: sentry-scrub.ts: 99, instrumentation-client.ts: 4, sentry.client.config.ts: 21, sentry.server.config.ts: 19, sentry.edge.config.ts: 19, sentry-config.test.ts: 228`
