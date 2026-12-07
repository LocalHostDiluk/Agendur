# Auditoría de Pruebas, Build y Calidad — Agendur

**Área auditada:** Pruebas, Build y Calidad (`apps/web`, CI `.github/`, scripts y pruebas SQL en `supabase/tests/`)
**Fecha:** 2026-11-19
**Plazo de entrega de referencia:** 15 días
**Restricción de auditoría:** Modo solo lectura sobre el repositorio (sin modificaciones a código fuente, dependencias ni configuración).

---

## 1. Resumen Ejecutivo y Matriz de Verificaciones Reales

| Verificación | Comando exacto | Exit Code | Resultado exacto observado | Estado en entrega |
|---|---|---:|---|---|
| **Typecheck** | `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit` | `0` | `0` errores (`TSC_EXIT=0`). Nota: `.next/dev/types/` preexistía; no existe script `typecheck` en `package.json`. | Aprobado (con salvedad de CI) |
| **Linter** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run lint` (`turbo run lint --filter=web` -> `eslint`) | `0` | `0` errores, **5 warnings** en `Modal.tsx`, `use-personal-mutations.ts`, `use-shell-actions.ts`, `dashboard-visual-alignment.test.tsx`, `profesionales-api.test.ts`. | Aprobado con warnings |
| **Tests (suite completa)** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run test` (`turbo run test --filter=web` -> `bun test`) | `0` | **445 pass**, **0 fail**, **0 skip**, **2190 `expect()` calls** en **47 archivos** (`7.26s` en `bun test`, `7.492s` Turbo). | Verde dependiente del orden |
| **Tests (aislamiento parcial)** | `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` | `1` | **19 pass**, **2 fail**, **88 `expect()` calls** en 2 archivos (`TypeError: Sentry.captureMessage is not a function`). | Falla por fuga de `mock.module` |
| **Build de producción** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run build` (`turbo run build --filter=web` -> `next build`) | `1` | **6 warnings + 6 errors** de Turbopack en `next/font/google` (`Bricolage_Grotesque`, `Inter`, `Space_Mono`) por falta de acceso a `fonts.googleapis.com` en entorno offline. Fases posteriores de bundle/prerenderizado en **`estado desconocido`**. | Bloqueado offline / `estado desconocido` |
| **E2E Playwright** | Revisión estática de `apps/web/e2e/*.pw.ts` y configs | N/A | **No ejecutado (`estado desconocido`)**: sin Chrome/Chromium ni cache de Playwright en el host, y sin script en `package.json`/CI. Inspección estática confirma fallos estructurales en `booking.pw.ts`. | Bloqueado / Roto estáticamente |
| **Verificación Remota / SQL** | Revisión estática de `apps/web/scripts/verify-wave3-remote.ts` y `supabase/tests/wave3_role_matrix_rollback.sql` | N/A | **No ejecutado (`estado desconocido`)**: sin `.env*`, sin Supabase remoto/local ni servidor HTTP levantado. Ausente en CI. | `estado desconocido` |

**Integridad de Git (`git status --short` antes y después de todas las ejecuciones):** Ningún archivo rastreado fue modificado ni creado fuera de `auditoria/` (`?? auditoria/`).

### Inventario Cuantitativo de Cobertura
- **Suite unitaria/integración (`apps/web/tests/`):** `47` archivos (`11,687` líneas totales).
  - `24` de `47` archivos usan `renderToStaticMarkup` (renderizado HTML estático SSR).
  - `1` archivo (`tests/skeletons.test.tsx`) monta `createRoot` + `act` con un DOM mínimo manual para `useDelayedSkeleton`.
  - `0` librerías de testing DOM interactivo (`@testing-library/react`, `jsdom`, `happy-dom`) instaladas en `package.json`.
- **Rutas API (`apps/web/app/api/**/route.ts`):** `23` archivos `route.ts`.
  - Sin ningún test unitario de route handler: `auth/business` (`POST`), `negocio/horarios-especiales` (`GET/PUT/DELETE`).
  - Solo validan `401` (sin test de lógica `200`/`400`): `negocio/suscripcion` (`GET/POST`), `negocio/suscripcion/portal` (`POST`).
  - Solo validan errores/desactivación sin test `200` de happy path: `cliente/catalogo`, `cliente/disponibilidad`, `auth/login`, `webhooks/stripe` (vía HTTP), `negocio/configuracion` (`GET`), `negocio/sucursales` (`GET` y `POST` normal).
- **Hooks (`apps/web/lib/hooks/*.ts` sin `index.ts`):** `40` archivos totales; **7** importados/probados en `apps/web/tests/` y **33** sin cobertura unitaria directa.

---

## 2. Hallazgos

### QA-01
- **ID preliminar**: `QA-01`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: `next build` (Turbopack) depende obligatoriamente de acceso de red externo a `https://fonts.googleapis.com` durante la compilación porque `apps/web/app/layout.tsx` y `apps/web/app/global-error.tsx` importan `Bricolage_Grotesque`, `Inter` y `Space_Mono` desde `next/font/google`. En entornos offline, detrás de proxy estricto o en runners aislados, el build aborta con 6 errores antes de alcanzar la verificación de tipos de Next.js, el bundling final y el prerenderizado estático de rutas (dejando dichas fases en `estado desconocido`).
- **Archivos involucrados**:
  - `apps/web/app/layout.tsx` (líneas 2, 9–23)
  - `apps/web/app/global-error.tsx` (líneas 6, 11–25)
  - `apps/web/package.json`
- **Evidencia de verificación**:
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun run build`
  - Exit code: `1` (`Time: 2m1.651s`)
  - Salida observada: `Turbopack build encountered 6 warnings` seguido de `Error: Turbopack build failed with 6 errors: Failed to fetch Bricolage Grotesque from Google Fonts / Failed to fetch Inter from Google Fonts / Failed to fetch Space Mono from Google Fonts. If you are offline or behind a proxy, self-host the font with next/font/local...`
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### QA-02
- **ID preliminar**: `QA-02`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: La suite E2E de Playwright está desconectada del flujo de desarrollo/CI y el spec principal `apps/web/e2e/booking.pw.ts` presenta múltiples incompatibilidades bloqueantes con el código actual:
  1. **Sin scripts ni CI:** `@playwright/test` (`^1.63.0`) está en `devDependencies`, pero ni `package.json`, ni `apps/web/package.json`, ni `.github/workflows/ci.yml` definen un comando o job para ejecutar E2E.
  2. **Bloqueo de autenticación SSR en `/onboarding`:** `booking.pw.ts` (línea 80) ejecuta `await page.goto("/onboarding")` tras mockear `/api/auth/register` en el navegador (`needsEmailConfirmation: true`) sin sesión real en cookies. Sin embargo, `apps/web/proxy.ts` (líneas 69–95) verifica `supabase.auth.getUser()` en servidor antes de servir HTML de `/onboarding` y redirige a `/login?redirectTo=%2Fonboarding`.
  3. **Desfase con el wizard refactorizado de reservas:** `booking.pw.ts` (líneas 94–98) manipula los `<select>`/`<input>` con clase `sr-only` de `BookingHiddenInputs.tsx` sin avanzar pasos con el botón `"Continuar"`, por lo que `activeStepKey` permanece en `"fecha"` y `#paso-datos` (`BookingStepDatos.tsx:55`) continúa con `display: none`; al intentar llenar `"Nombre"` (línea 99), Playwright quedará bloqueado esperando visibilidad. Además, selecciona `Servicio` (línea 95) antes que `Fecha` (línea 97), pero `useBookingWizard.handleSelectFecha` (`use-booking-wizard.ts:62`) resetea `servicioId` a `""` al cambiar la fecha.
  4. **Configuraciones divergentes y acopladas a Chrome local:** `apps/web/playwright.config.ts` apunta a `127.0.0.1:3107` con `webServer` (`bun run dev`), mientras `apps/web/e2e/playwright-existing.config.ts` apunta a `127.0.0.1:3000` sin `webServer` para `booking-branches.pw.ts`; ambos fuerzan `channel: "chrome"` aunque no haya Chrome instalado. La ejecución real en navegador quedó en `estado desconocido`.
- **Archivos involucrados**:
  - `apps/web/e2e/booking.pw.ts` (líneas 25–115)
  - `apps/web/e2e/booking-branches.pw.ts`
  - `apps/web/playwright.config.ts`
  - `apps/web/e2e/playwright-existing.config.ts`
  - `apps/web/proxy.ts` (líneas 69–101)
  - `apps/web/components/cliente/BookingPortal.tsx`
  - `apps/web/components/cliente/BookingHiddenInputs.tsx`
  - `apps/web/components/cliente/BookingStepDatos.tsx` (línea 55)
  - `apps/web/lib/hooks/use-booking-wizard.ts` (líneas 31, 59–65)
  - `.github/workflows/ci.yml`
  - `apps/web/package.json`
- **Evidencia de verificación**:
  - Inspección estática de los archivos listados.
  - Comando: `which google-chrome chromium chromium-browser || echo "NO_SYSTEM_CHROME" ; ls ~/.cache/ms-playwright || echo "NO_MS_PLAYWRIGHT_CACHE"` -> Exit `0`, salida: `NO_SYSTEM_CHROME` y `NO_MS_PLAYWRIGHT_CACHE`.
  - Comando: `grep -rn "e2e\|playwright" package.json apps/web/package.json .github/` -> Exit `0`, única coincidencia: `"@playwright/test": "^1.63.0"` en `apps/web/package.json:36`.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### QA-03
- **ID preliminar**: `QA-03`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Varios archivos de test usan `mock.module(...)` de `bun:test` con mocks parciales que contaminan el registro global de módulos del proceso y hacen que la suite dependa del orden de descubrimiento de archivos. En particular, `tests/processing-overlay.test.tsx` (y `tests/errors.test.tsx`) reemplaza `@sentry/nextjs` con `{ captureException: mock() }` sin incluir `captureMessage`. Cuando `tests/realtime.test.ts` se ejecuta después de `tests/processing-overlay.test.tsx` en una corrida filtrada o reordenada, falla porque `Sentry.captureMessage` es `undefined`. De forma similar, 7 archivos de test ejecutan `mock.module("next/navigation", ...)` con implementaciones inconsistentes (`landing.test.ts` define `useSearchParams`, mientras otros 6 no lo incluyen).
- **Archivos involucrados**:
  - `apps/web/tests/processing-overlay.test.tsx` (líneas 6–8)
  - `apps/web/tests/errors.test.tsx` (líneas 6–8)
  - `apps/web/tests/realtime.test.ts` (líneas 24, 121, 320)
  - `apps/web/tests/dashboard-views.test.tsx` (línea 6)
  - `apps/web/tests/landing.test.ts` (línea 6)
  - `apps/web/tests/onboarding-ui.test.tsx` (línea 6)
  - `apps/web/tests/extended-views.test.tsx` (línea 7)
  - `apps/web/tests/query-infrastructure.test.ts` (línea 6)
  - `apps/web/tests/shell.test.ts` (línea 8)
  - `apps/web/tests/shell-navigation.test.tsx` (línea 9)
- **Evidencia de verificación**:
  - Comando (corrida parcial): `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts`
  - Exit code: `1` (`19 pass, 2 fail, 88 expect() calls, Ran 21 tests across 2 files`)
  - Salida observada: `TypeError: Sentry.captureMessage is not a function. (In 'Sentry.captureMessage(...)', 'Sentry.captureMessage' is undefined)` en `apps/web/lib/realtime/citas-channel.ts:43:16` y `apps/web/lib/realtime/presence-channel.ts:77:16`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### QA-04
- **ID preliminar**: `QA-04`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Existen brechas relevantes de cobertura en endpoints HTTP críticos (`23` archivos `route.ts` en `apps/web/app/api/`) para la entrega en 15 días:
  - **Sin tests unitarios del route handler:**
    - `POST /api/auth/business` (selector multi-negocio, CSRF por `Origin`, cookie `agendur_business`).
    - `GET/PUT/DELETE /api/negocio/horarios-especiales` (solo se prueba el parser puro `parseSpecialSchedule` en `horarios-especiales.test.ts`; no se prueban `resolveResource`, scoping por sucursal/profesional, RPC `replace_special_schedule` ni `DELETE`).
  - **Solo cobertura `401` (sin casos `200`/`400`/`500` ni lógica de negocio del endpoint):**
    - `GET/POST /api/negocio/suscripcion` y `POST /api/negocio/suscripcion/portal` en `payments.test.ts` (tampoco tienen tests unitarios `ManualGatewayAdapter.registrarSolicitudPago`/`activarPlanManual` ni la sanitización de `returnUrl` en `/portal`).
  - **Solo validaciones negativas o errores (sin happy path `200` en test unitario del handler):**
    - `POST /api/auth/login` (solo `400` y `500` inesperado; sin prueba de `200`, `401` credenciales inválidas o limpieza de `agendur_business`).
    - `GET /api/cliente/catalogo` (solo `400` sin slug y `404` negocio desactivado; sin prueba `200` de sucursales/servicios activos y mapeo M:N `profesional_servicios`).
    - `GET /api/cliente/disponibilidad` (solo `400` de validación en `disponibilidad.test.ts`; falta `200`/`500` del handler).
    - `POST /api/webhooks/stripe` (solo `400` de firma ausente/inválida vía HTTP; el flujo `200` no se prueba entrando por `route.ts`).
    - `GET /api/negocio/configuracion` y `GET/POST /api/negocio/sucursales` (fuera de onboarding).
  - **Scoping por rol incompleto en tests de citas:** `citas-api.test.ts` mockea `requireNegocioAccess` devolviendo siempre `role: "owner"`, por lo que no cubre unitariamente el filtro por sucursal de `receptionist` ni el `403` de escritura para `professional`.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/business/route.ts`
  - `apps/web/app/api/negocio/horarios-especiales/route.ts`
  - `apps/web/app/api/negocio/suscripcion/route.ts`
  - `apps/web/app/api/negocio/suscripcion/portal/route.ts`
  - `apps/web/app/api/webhooks/stripe/route.ts`
  - `apps/web/app/api/auth/login/route.ts`
  - `apps/web/app/api/cliente/catalogo/route.ts`
  - `apps/web/app/api/cliente/disponibilidad/route.ts`
  - `apps/web/app/api/negocio/configuracion/route.ts`
  - `apps/web/app/api/negocio/sucursales/route.ts`
  - `apps/web/app/api/negocio/citas/route.ts`
  - `apps/web/lib/payments/manual-adapter.ts`
  - `apps/web/tests/payments.test.ts`, `apps/web/tests/auth.test.ts`, `apps/web/tests/citas-api.test.ts`, `apps/web/tests/horarios-especiales.test.ts`, `apps/web/tests/disponibilidad.test.ts`
- **Evidencia de verificación**:
  - Comando: `find /home/localhostdiluk/Escritorio/Agendur/apps/web/app/api -name 'route.ts' | sort` (23 archivos).
  - Comando: `grep -rn "app/api/" /home/localhostdiluk/Escritorio/Agendur/apps/web/tests/` (28 imports distribuidos en 12 archivos).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### QA-05
- **ID preliminar**: `QA-05`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Múltiples controles de seguridad y tráfico en rutas API se desactivan con `if (process.env.NODE_ENV !== "test")` (rate limiting en `register`, `login`, `account`, `cliente/reservas` y `suscripcion-negocio.ts`; verificación Turnstile en `auth/register` y `register-validation.ts`), dejando sin pruebas de integración HTTP las respuestas `429` y la llamada a `siteverify` de Turnstile. Adicionalmente, en `apps/web/tests/auth.test.ts`:
  - `GET /api/auth/me` (línea 363) usa `expect([401, 500]).toContain(response.status)` y `POST /api/auth/logout` (línea 373) usa `expect([200, 500]).toContain(response.status)`, aceptando fallos internos `500` como tests aprobados.
  - `GET /api/auth/callback?code=codigo_falso_invalido` (líneas 392–401) y las primeras pruebas de `proxy` (líneas 487–512) no mockean Supabase y utilizan la URL ficticia `https://test.supabase.co` definida para `NODE_ENV === "test"`, dependiendo de que la falla de red/DNS caiga en bloques `catch`.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/register/route.ts` (líneas 10, 47)
  - `apps/web/app/api/auth/login/route.ts` (línea 13)
  - `apps/web/app/api/auth/account/route.ts` (línea 16)
  - `apps/web/app/api/cliente/reservas/route.ts` (línea 13)
  - `apps/web/lib/payments/suscripcion-negocio.ts` (línea 124)
  - `apps/web/lib/utils/register-validation.ts` (línea 72)
  - `apps/web/tests/auth.test.ts` (líneas 359–401, 487–512)
- **Evidencia de verificación**:
  - Comando: `grep -rn 'NODE_ENV.*test\|NODE_ENV === "test"\|NODE_ENV !== "test"' apps/web/app/ apps/web/lib/ apps/web/proxy.ts` (13 ocurrencias).
  - Comando: `NODE_ENV=test bun -e '...'` ejecutando `me` y `logout` -> `ME_STATUS: 401`, `LOGOUT_STATUS: 200` (confirmando que actualmente responden 401/200, pero la aserción `[..., 500]` en `auth.test.ts` ocultaría regresiones).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### QA-06
- **ID preliminar**: `QA-06`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: `33` de los `40` hooks en `apps/web/lib/hooks/` (excluyendo `index.ts`) no tienen pruebas unitarias directas, incluyendo todos los hooks de formularios, wizard de reservas, mutaciones y acciones de navegación (`use-booking-wizard`, `use-booking-form`, `use-register-form`, `use-login-form`, `use-onboarding-form`, `use-configuracion-form`, `use-cita-manual-form`, `use-horarios-especiales-state`, `use-negocio-horarios`, `use-negocio-mutations`, `use-personal-mutations`, `use-sucursales-mutations`, `use-shell-actions`, entre otros). Paralelamente, la suite de UI se limita en `24` de `47` archivos a `renderToStaticMarkup`, sin `@testing-library/react` ni entorno DOM (`jsdom`/`happy-dom`), por lo que no se ejecutan handlers reales (`onClick`, `onChange`, `onSubmit`) ni manejo de errores en cliente. Como evidencia directa de defecto oculto por esta brecha, en `apps/web/lib/hooks/use-personal-mutations.ts` (líneas 63–78) el bloque `catch (err: unknown)` al eliminar un colaborador ignora la excepción, elimina igualmente al colaborador del estado local y muestra `notify.success("Colaborador eliminado", ...)`.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/` (`33` hooks sin tests; bug verificado en `apps/web/lib/hooks/use-personal-mutations.ts:63-78`)
  - `apps/web/package.json`
  - `apps/web/tests/*.tsx` (`19` archivos `.tsx`) y `5` archivos `.ts` con `renderToStaticMarkup`
- **Evidencia de verificación**:
  - Comando: `ls -1 apps/web/lib/hooks/ | grep -v '^index\.ts$' | wc -l` (`40`) vs `grep -rn "lib/hooks" apps/web/tests/` (solo 7 hooks importados).
  - Comando: `grep -rl "renderToStaticMarkup" apps/web/tests/ | sort` (24 archivos).
  - Lectura de `apps/web/lib/hooks/use-personal-mutations.ts:53-79`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### QA-07
- **ID preliminar**: `QA-07`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El pipeline de CI (`.github/workflows/ci.yml`) y los manifiestos del monorepo (`package.json`, `apps/web/package.json`, `turbo.json`) presentan vacíos de control de calidad:
  1. No existe script `typecheck` (`tsc --noEmit`) ni paso dedicado en CI; la verificación de tipos en CI depende implícitamente de `next build` (que no corrió completo aquí por `next/font/google`). Además, `apps/web/tsconfig.json` incluye `next-env.d.ts`, `.next/types/**/*.ts` y `.next/dev/types/**/*.ts` (generados localmente), lo que conviene validar con `next typegen` antes de `tsc --noEmit` en checkouts limpios.
  2. CI no ejecuta E2E Playwright ni la suite SQL de Supabase.
  3. Desalineación menor de versiones del runtime: `package.json` (`"packageManager": "bun@1.3.14"`) y `.github/workflows/ci.yml` (`bun-version: 1.3.14`) fijan Bun `1.3.14`, mientras `apps/web/package.json` usa `"@types/bun": "^1.4.2"` y el entorno local usa `bun 1.4.2` (sin binario `node` instalado en el sistema).
- **Archivos involucrados**:
  - `.github/workflows/ci.yml`
  - `package.json`
  - `apps/web/package.json`
  - `turbo.json`
  - `apps/web/tsconfig.json`
  - `apps/web/next-env.d.ts` (no rastreado en git)
- **Evidencia de verificación**:
  - Lectura de `.github/workflows/ci.yml`, `package.json`, `apps/web/package.json`, `turbo.json`, `apps/web/tsconfig.json`.
  - Comando: `bun --version && node --version` -> `1.4.2` y `bash: node: orden no encontrada`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### QA-08
- **ID preliminar**: `QA-08`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Las pruebas reales de base de datos, RLS, Storage y concurrencia (`supabase/tests/wave3_role_matrix_rollback.sql` con 732 líneas y `apps/web/scripts/verify-wave3-remote.ts` con 418 líneas) son completas en diseño, pero no están automatizadas en CI ni pudieron ejecutarse en esta auditoría por ausencia de `.env*`, credenciales Supabase y servidor activo (`estado desconocido`). Además, `verify-wave3-remote.ts` acopla un ID de proyecto remoto específico (`const project = "dolpnpuycjfppflcqexe"` en línea 6) y la suite unitaria de `apps/web/tests/` depende íntegramente de mocks manuales (`MockQueryBuilder`) para `createAdminClient`/`getAdminClient`, por lo que cualquier desfase entre TypeScript y las migraciones SQL reales queda sin validar en CI.
- **Archivos involucrados**:
  - `supabase/tests/wave3_role_matrix_rollback.sql`
  - `apps/web/scripts/verify-wave3-remote.ts` (líneas 1–16)
  - `apps/web/tests/*.test.ts`
- **Evidencia de verificación**:
  - Lectura de `supabase/tests/wave3_role_matrix_rollback.sql` y `apps/web/scripts/verify-wave3-remote.ts`.
  - Comando: `ls -la apps/web/.env* .env*` -> sin archivos `.env` locales.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `estado desconocido`

---

### QA-09
- **ID preliminar**: `QA-09`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: `bun run lint` finaliza con exit code `0`, pero mantiene **5 warnings activos** porque el script `"lint": "eslint"` no utiliza `--max-warnings=0`. Uno de esos warnings (`err` sin usar en `use-personal-mutations.ts:72`) expone directamente el bloque `catch` que oculta errores al usuario (ver `QA-06`), y otro (`use-shell-actions.ts:47`) usa `window.location.assign("/dashboard")` en lugar de navegación Next.js.
- **Archivos involucrados**:
  - `apps/web/components/ui/Modal.tsx` (línea 36: `@typescript-eslint/no-unused-expressions`)
  - `apps/web/lib/hooks/use-personal-mutations.ts` (línea 72: `@typescript-eslint/no-unused-vars`)
  - `apps/web/lib/hooks/use-shell-actions.ts` (línea 47: `@next/next/no-location-assign-relative-destination`)
  - `apps/web/tests/dashboard-visual-alignment.test.tsx` (línea 15: `@typescript-eslint/no-unused-vars`)
  - `apps/web/tests/profesionales-api.test.ts` (línea 105: `@typescript-eslint/no-unused-vars`)
  - `apps/web/package.json`
- **Evidencia de verificación**:
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun run lint`
  - Exit code: `0`
  - Salida observada: `✖ 5 problems (0 errors, 5 warnings)` con el listado exacto de los 5 archivos anteriores.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### QA-10
- **ID preliminar**: `QA-10`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Los tests de los módulos `/pagos` (`tests/pagos.test.tsx`) y `/reportes` (`tests/reportes.test.tsx`, `tests/extended-views.test.tsx`) validan únicamente la presencia de textos y cifras simuladas estáticas (`"Datos Simulados"`, `"$48,250.00 MXN"`, `"#TX-9481"`, `"78.4%"`, `"142"`, `"$420.00 MXN"`), sin validar filtros interactivos, exportación real ni integración con citas/pagos reales. Esto confirma en pruebas que ambos módulos siguen respaldados por fixtures mock (`pagos-mock.ts` / datos estáticos) y carecen de tests funcionales ante datos reales.
- **Archivos involucrados**:
  - `apps/web/tests/pagos.test.tsx` (líneas 23–83)
  - `apps/web/tests/reportes.test.tsx`
  - `apps/web/tests/extended-views.test.tsx` (líneas 235–370)
- **Evidencia de verificación**:
  - Lectura de `apps/web/tests/pagos.test.tsx` y `apps/web/tests/extended-views.test.tsx`; ejecución en `bun run test` (todas las pruebas pasan contra contenido mock).
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### QA-11
- **ID preliminar**: `QA-11`
- **Categoría sugerida**: `D. OPINIÓN`
- **Descripción**: Gran parte de la suite de componentes UI (`ui-components.test.ts`, `dashboard-visual-alignment.test.tsx`, `extended-views.test.tsx`, `shell.test.ts`, `agendas.test.tsx`, `sucursales-servicios.test.tsx`) acopla las aserciones a strings literales de clases Tailwind específicas (ej. `rounded-[var(--radius-md)]`, `bg-surface-alt/70 border border-border rounded-xl text-xs sm:text-sm font-medium`, `h-12`), lo que genera fricción ante ajustes de estilos sin asegurar comportamiento accesible/funcional real. Adicionalmente, `package.json` y CI no recopilan ni exigen cobertura (`bun test --coverage`).
- **Archivos involucrados**:
  - `apps/web/package.json`
  - `apps/web/tests/ui-components.test.ts`
  - `apps/web/tests/dashboard-visual-alignment.test.tsx`
  - `apps/web/tests/extended-views.test.tsx`
  - `apps/web/tests/sucursales-servicios.test.tsx`
- **Evidencia de verificación**:
  - Lectura de los archivos citados y de `apps/web/package.json`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

## 3. Priorización Sugerida para Entrega (Horizonte 15 Días)

1. **Días 1–3 (Bloqueantes de build y CI):**
   - Resolver `QA-01` (migrar fuentes de Google a `next/font/local` o validar `next build` completo con variables de entorno en CI para eliminar el `estado desconocido` del build de producción).
   - Resolver `QA-03` (eliminar `mock.module` incompletos de `@sentry/nextjs` y unificar mocks de `next/navigation` / `spyOn` con `mockRestore()`).
   - Resolver `QA-07` y `QA-09` (agregar script `typecheck` con `next typegen && tsc --noEmit` en `package.json`/CI, limpiar los 5 warnings de ESLint y corregir el `catch` en `usePersonalMutations` de `QA-06`).
2. **Días 4–8 (Cobertura crítica de negocio y E2E):**
   - Resolver `QA-02` (actualizar `booking.pw.ts` al flujo real del wizard y autenticación/proxy, unificar configuración de Playwright sin depender de `channel: "chrome"` local, e integrarlo en `package.json` y CI).
   - Resolver `QA-04` y `QA-05` (cubrir `POST /api/auth/business`, `GET/PUT/DELETE /api/negocio/horarios-especiales`, `GET/POST /api/negocio/suscripcion` + `/portal`, happy paths de `login`/`catalogo`/`disponibilidad`/`sucursales`/`configuracion`, roles no-owner en `citas`, pruebas de `429`/Turnstile y eliminar aserciones `[..., 500]` en `auth.test.ts`).
3. **Días 9–12 (Verificación integrada BD + UI crítica):**
   - Resolver `QA-08` (ejecutar `wave3_role_matrix_rollback.sql` y `verify-wave3-remote.ts` contra un proyecto/BD de staging antes de liberar, documentando el resultado fuera de `estado desconocido`).
   - Mitigar `QA-06` y `QA-10` (añadir pruebas de comportamiento a los hooks críticos del wizard, onboarding, horarios especiales y mutaciones, además de definir qué alcance real tienen `/pagos` y `/reportes` para la entrega).
