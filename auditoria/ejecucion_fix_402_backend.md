# Bitácora de Ejecución — Subagente Ejecutor 1 (Backend y Pagos)

- **Plan base:** [auditoria/PLAN_FIX_402_SUSCRIPCION.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_FIX_402_SUSCRIPCION.md)
- **Normativa:** [docs/reglas/REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios Aplicados

1. **Paso 1 — [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts)**
   - En `GET(request)` (línea 41): se reemplazó `getAuthenticatedNegocio("appointments:read")` por `requireNegocioAccess("appointments:read")`, permitiendo lectura (`200 OK`) de la agenda e historial aun con suscripción expirada.
   - Se mantuvo `getAuthenticatedNegocio("appointments:write")` intacto en `POST` (línea 66) y `PATCH` (línea 86), preservando `assertActiveSubscription(access.negocioId)` (`402 SUBSCRIPTION_EXPIRED`) en todas las mutaciones.
   - Conteo de líneas (`wc -l`): `98` líneas (`<= 150`).

2. **Paso 2 — [apps/web/lib/payments/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts) y [apps/web/app/api/auth/me/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts)**
   - En `apps/web/lib/payments/index.ts`:
     - Se importó `isSubscriptionActive` desde `./guards`.
     - En `getSubscriptionUsage`, se calculó `finPeriodo` usando `suscripcion.estado === "trialing" && suscripcion.trial_ends_at ? new Date(suscripcion.trial_ends_at) : new Date(suscripcion.current_period_end)`.
     - Se unificó `const estaVencida = !isSubscriptionActive(suscripcion);` y `const diasRestantes = estaVencida ? 0 : Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));`.
     - Conteo de líneas (`wc -l`): `140` líneas (`<= 250`); función `getSubscriptionUsage`: `51` líneas (`<= 60`).
   - En `apps/web/app/api/auth/me/route.ts`:
     - Se amplió la proyección de `suscripciones` a `.select("plan_nombre, estado, intervalo, trial_ends_at, current_period_end, limite_sucursales, limite_profesionales, pasarela")`.
     - Conteo de líneas (`wc -l`): `143` líneas (`<= 150`).

3. **Paso 6 (Backend) — [apps/web/tests/citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts) y [apps/web/tests/payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts)**
   - En `apps/web/tests/citas-api.test.ts`:
     - En `describe("GET /api/negocio/citas")`: se actualizó el test de suscripción vencida verificando que `GET /api/negocio/citas` responde `200 OK` en modo lectura sin invocar `assertActiveSubscription`.
     - En `describe("POST /api/negocio/citas")`: se agregó el test `"debería retornar 402 SUBSCRIPTION_EXPIRED si la suscripción del negocio ha expirado"`, verificando bloqueo `402` y que `crearReservaCita` no se invoca.
   - En `apps/web/tests/payments.test.ts`:
     - Se agregó el test `"getSubscriptionUsage unifica esta_vencida con isSubscriptionActive y fuerza dias_restantes=0 en trial o active expirados"`, cubriendo `trialing` con `trial_ends_at` vencido (aun con `current_period_end` futuro), `active` con `current_period_end` vencido y `trialing` vigente.

## 2. Verificación Ejecutada

- `bun test tests/citas-api.test.ts tests/payments.test.ts` en `apps/web`: **75 pass, 0 fail (409 expect() calls)**.
- `bunx eslint --max-warnings=0` sobre los 5 archivos asignados: **0 errores, 0 warnings**.
- `git diff --check` sobre los 5 archivos asignados: **limpio**.
