# Cierre del Plan B (`PLAN_B_URGENTE`) e Inventario para el Siguiente Plan

- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur`
- **Fecha de cierre:** 2026-11-20
- **Rama de respaldo previa al Plan B:** `backup-pre-plan-b-urgente` (commit `13d6e59`)
- **Documentos base:**
  - [AUDITORIA.md](file:///home/localhostdiluk/Escritorio/Agendur/AUDITORIA.md)
  - [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md)
  - [revision_plan_b_ronda2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_b_ronda2.md)

---

## 1. Resumen de Cierre del Plan B (`T1`–`T15`)

La ejecución del Plan B finalizó en **Ronda 2** con veredicto **`15 APROBADA / 0 RECHAZADA`** sobre `154` archivos rastreados modificados/eliminados y `4` archivos nuevos respecto a `backup-pre-plan-b-urgente` (`apps/web/app/(beneficios)/layout.tsx`, `apps/web/app/(beneficios)/beneficios/page.tsx`, `apps/web/app/api/negocio/upload/route.ts`, `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql`).

### Línea base local verificada (Ronda 2)

| Verificación | Resultado exacto observado |
|---|---|
| `bun run typecheck` | `exit 0` (`web:typecheck`: `next typegen && tsc --noEmit`, `✓ Types generated successfully`) |
| `bun run lint` | `exit 0` (`0 errors`, `3 warnings` preexistentes: `Modal.tsx:36`, `use-shell-actions.ts:47`, `dashboard-visual-alignment.test.tsx:15`) |
| Aislamiento `mock.module` (1) | `bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` → `exit 0` (`21 pass, 0 fail`, `94 expect()`) |
| Aislamiento `mock.module` (2) | `bun test tests/errors.test.tsx tests/realtime.test.ts` → `exit 0` (`20 pass, 0 fail`, `102 expect()`) |
| `bun run test` | `exit 0` (`511 pass, 0 fail`, `2,735 expect()` en `47` archivos, `3.44s`; con mocks locales y `NODE_ENV=test`) |
| `bun run build` (offline) | `exit 0` (`Next.js 16.3.4 (Turbopack)`, `42/42` rutas; `/beneficios` y `/api/negocio/upload` incluidas, `/cards` eliminado; `13.362s`) |
| `git diff --check` | `exit 0` (sin errores de formato ni conflictos) |
| Grafo de imports (`Tarjan SCC`) | `0` ciclos (`Total SCCs > 1: 0`, verificado en Ronda 1 sobre `apps/web/{app,components,lib}`; sin cambios TS en Ronda 2) |
| Playwright en navegador real | **`estado desconocido`** (no existen `google-chrome`/`chromium` ni caché `~/.cache/ms-playwright`) |
| SQL / proveedores remotos | **`estado desconocido`** (sin `psql`, `supabase`, `docker`, `.env*` ni acceso de red a PostgreSQL/Supabase/Stripe/Turnstile/Redis) |

### Conteo consolidado de hallazgos actualizados en `AUDITORIA.md`

- **Categoría `B. URGENTE` (`URG-01`..`URG-33`, `33` hallazgos):**
  - **24** resueltos localmente:
    - **22** puramente locales/estáticos (`Resuelto localmente (Plan B — Ronda 2)`): `URG-03`, `URG-04`, `URG-05`, `URG-06`, `URG-09`, `URG-11`, `URG-12`, `URG-13`, `URG-14`, `URG-15`, `URG-18`, `URG-20`, `URG-21`, `URG-22`, `URG-23`, `URG-24`, `URG-25`, `URG-29`, `URG-30`, `URG-31`, `URG-32`, `URG-33`.
    - **2** resueltos en TS/handlers locales con componente SQL pendiente de ejecución viva (`Resuelto localmente; parte SQL en estado desconocido`): `URG-10`, `URG-27`.
  - **8** con componente remoto/env/navegador/SQL en vivo (`Resuelto en código/SQL (validación remota/runtime en estado desconocido)`): `URG-01`, `URG-02`, `URG-07`, `URG-08`, `URG-16`, `URG-17`, `URG-19`, `URG-28`.
  - **1** pendiente de ejecución en entorno de staging (`Pendiente validación staging (script parametrizado; entorno remoto en estado desconocido)`): `URG-26`.
- **Categoría `A. INCOMPLETO` (`INC-03`):**
  - Actualizado a **`Parcial (desbloqueo backend en sucursal/alta profesional completado en Plan B T6; pendiente UI de edición semanal)`**.

---

## 2. Pendientes del Plan B y Riesgos Nuevos / Residuales

1. **Bloque de validación viva en Staging (`estado desconocido`):**
   - Aplicar `supabase db push` (26 migraciones, incluida `20261120120000_wave4_urgent_security_and_schedules.sql`) y correr `psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/wave3_role_matrix_rollback.sql`.
   - Ejecutar `verify-wave3-remote.ts` parametrizado (`WAVE3_REMOTE_PROJECT`, `WAVE3_APP_ORIGIN`) y `bun run test:e2e` en Chromium real (`booking.pw.ts`, `booking-branches.pw.ts`).
   - Verificar en Dashboard remoto: Auth (*Leaked Password Protection*, `minimum_password_length >= 8`, SMTP), Storage (`5 MB` y MIME `png`/`jpeg`/`webp` en `logos-negocios`/`avatars-profesionales`) y prueba real de subida con cookies `httpOnly`.
2. **Riesgo operativo por cierre fail-closed en producción (`URG-01`, `URG-02`, `URG-17`):**
   - Sin `STRIPE_WEBHOOK_SECRET`, `POST /api/webhooks/stripe` ahora falla cerrado (`500`); sin `CLOUDFLARE_TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`, el registro público falla cerrado (`503`/alerta); sin `TRUST_CF_HEADERS="true"` detrás de Cloudflare o sin `UPSTASH_REDIS_REST_*`, el rate limiting no usará `cf-connecting-ip` ni estado distribuido. Es obligatorio verificar todas las variables de entorno antes de habilitar tráfico.
3. **Impacto de nuevos triggers SQL y `horarios_sucursal` (`T6` + `T15`):**
   - La migración `20261120120000` añade `private.enforce_subscription_and_quota()` (`BEFORE INSERT OR UPDATE`) en `sucursales` y `profesionales`. Cualquier seed, script o flujo autenticado en staging que cree/reactive sedes o especialistas con suscripción vencida o sin fila en `suscripciones` recibirá `SUBSCRIPTION_EXPIRED` o `LIMIT_EXCEEDED`. *(Observación menor de Ronda 2: considerar `not coalesce(v_is_sub_valid, false)` en una futura migración si cambiaran restricciones `NOT NULL`).*
4. **Brechas menores heredadas fuera del alcance estricto de las tareas de Plan B:**
   - `BookingConfirmation.tsx:38-45` aún no pasa `timeZone` al construir `calendarEvent` (`Ronda 1`).
   - `use-register-brand.ts:2` conserva su import desde `@/components/auth/AuthBrandContext` (sin ciclo SCC).
   - `getSucursalesByNegocio` se conservó compactada en `apps/web/lib/backend/sucursales/servicio.ts` (`216` líneas) porque `tests/public-deactivation.test.ts` la importa directamente.
   - El desacople de `next/font/google` (`T3` / `URG-24`) usa stacks CSS del sistema sin archivos `@font-face` autoalojados locales (impacto meramente tipográfico si el navegador cliente no tiene `Bricolage Grotesque`, `Inter` o `Space Mono`).

---

## 3. Inventario Exacto de `A. INCOMPLETO` (`INC-01`..`INC-18`) y Guía `OPI-01` (15 días)

> [!NOTE]
> `OPI-01` recomienda no construir módulos complejos desde cero en 15 días cuando existen `mock`/stubs, sino **ocultar o deshabilitar en UI/navegación** lo simulado y concentrar el esfuerzo en flujos reales de negocio, legales y observabilidad/hardening mínimo.

| ID | Título corto | Severidad | Esfuerzo | Estado tras Plan B | Decisión según `OPI-01` (15 días) | Enfoque recomendado |
|---|---|---|---|---|---|---|
| **`INC-01`** | Módulo `/pagos` 100% simulado con datos mock activo en navegación | `Crítica` | `alto` | `Pendiente` | **Ocultar / deshabilitar** | Marcar `/pagos` como `"Pronto"` en `shell-navigation.ts`/`MobileNavigation` y retirar enlaces desde Dashboard en lugar de construir Stripe Connect en 15 días. |
| **`INC-02`** | Módulo `/reportes` 100% estático con datos mock y filtros desconectados | `Crítica` | `alto` | `Pendiente` | **Ocultar / deshabilitar** | Marcar `/reportes` como `"Pronto"` en navegación en vez de construir analítica dinámica desde cero en 15 días. |
| **`INC-03`** | Horarios semanales desconectados de UI (`BRANCH_SCHEDULE_REQUIRED`) | `Crítica` | `alto` | `Parcial` | **Implementar** | Backend desbloqueado en Plan B (`T6`); falta conectar UI de edición semanal a `GET/PUT /api/negocio/{sucursales,profesionales}/horarios` (`OPI-02`). |
| **`INC-04`** | Anticipo obligatorio configurable en `/configuracion` sin cobro en portal | `Alta` | `alto` | `Pendiente` | **Ocultar / deshabilitar** | Ocultar/deshabilitar el switch de anticipo obligatorio en `ConfiguracionTabHorarios.tsx` en lugar de construir pasarela de cobro y reembolsos de anticipos. |
| **`INC-05`** | Flujo de contratación/upgrade (`POST /api/negocio/suscripcion`) sin UI conectada | `Alta` | `medio` | `Pendiente` | **Implementar** | Conectar UI real en `ConfiguracionTabSuscripcion` y redirigir `"Mejorar plan o gestionar"` de Dashboard desde `/pagos` al flujo real de suscripción (`OPI-01`). |
| **`INC-06`** | Gestión de personal administrativo y roles (`/api/negocio/personal`) sin UI | `Alta` | `medio` | `Pendiente` | **Ocultar / posponer UI** *(decisión MVP)* | `OPI-01` incluye `ConfiguracionTabUsuarios` y `BE-12`/`DOC-08` para evitar UI fantasma; decidir si se mantiene `"Invitar usuario"` oculto/deshabilitado en 15 días o se conecta UI al backend ya existente. |
| **`INC-07`** | Alta manual de citas sin selector de profesional, franjas fijas y endpoint público | `Alta` | `medio` | `Pendiente` | **Implementar** | Crear `POST /api/negocio/citas` autenticado (o flujo dedicado), selector de profesional, disponibilidad real y eliminar fallback UUID nulo (`OPI-02`). |
| **`INC-08`** | Controles simulados/desconectados en Shell (`⌘K`, campana y selector de sucursal) | `Alta` | `medio` | `Pendiente` | **Ocultar / deshabilitar** | Ocultar buscador `⌘K`, campana de notificaciones y selector de sucursal mientras no filtren vistas reales (o conectar filtro de sucursal si se prioriza multi-sede). |
| **`INC-09`** | Botón `"Continuar con Google"`, `"¿Olvidaste tu contraseña?"` y validación inline en `/login` | `Alta` | `medio` | `Pendiente` | **Mixto: Ocultar Google / Implementar resto** | `OPI-01` pide **ocultar botón Google** (no hacer OAuth en 15 días); añadir validación inline en `LoginFormFields` y flujo `resetPasswordForEmail` (u ocultar enlace si no habrá reset). |
| **`INC-10`** | Stub WhatsApp (`console.log`), copy engañoso y cancelación inoperante en portal | `Alta` | `medio` / `alto` | `Pendiente` | **Ocultar promesas WhatsApp / Ajustar copy y cancelación** | `OPI-01` descarta integración real de WhatsApp en 15 días: retirar promesas de WhatsApp real, corregir copy `"confirmada"` vs `pendiente_pago` y resolver botón `"Cancelar cita"`. |
| **`INC-11`** | Documentos legales en borrador (`<PendingField>`) y URLs fallback rotas | `Alta` | `medio` | `Pendiente` | **Implementar** | Completar textos legales reales en `/legal/terminos` y `/legal/privacidad`, retirar `<PendingField>` y corregir fallbacks `/terminos`/`/privacidad` en `validar-registro.ts` (`OPI-02`). |
| **`INC-12`** | Telemetría cliente Sentry desconectada, muestreo `1.0` y sin `beforeSend` PII | `Alta` | `bajo` | `Pendiente` | **Implementar** | No recortado por `OPI-01`: crear `instrumentation-client.ts`, usar `NEXT_PUBLIC_SENTRY_DSN`, bajar `tracesSampleRate` y añadir `beforeSend` scrubbing + `withSentryConfig`. |
| **`INC-13`** | Brechas críticas de cobertura unitaria en route handlers (`app/api/**/route.ts`) | `Alta` | `medio` | `Pendiente` | **Implementar (selectivo)** | No recortado por `OPI-01`: cubrir `POST /api/auth/business`, `horarios-especiales`, happy paths de `suscripcion`/`catalogo`/`disponibilidad` y roles en `citas-api`. |
| **`INC-14`** | `33` de `40` hooks sin tests unitarios y suite UI solo `renderToStaticMarkup` | `Alta` | `alto` | `Pendiente` | **Implementar críticos / Posponer resto** | `OPI-04` sugiere priorizar pruebas de comportamiento de hooks críticos antes del lanzamiento y posponer la reescritura masiva de DOM tests UI. |
| **`INC-15`** | CRUD incompleto de Sucursales (`PATCH`/baja lógica) y Servicios (sin modal edición) | `Media` | `medio` | `Pendiente` | **Implementar acotado o posponer** | No incluido en UI simulada de `OPI-01`; `PATCH /api/negocio/servicios` ya existe en backend (solo falta modal UI), mientras `PATCH /api/negocio/sucursales` requiere endpoint + UI. |
| **`INC-16`** | Canales Realtime huérfanos con copy `"en tiempo real"` y sin `/clientes` | `Media` | `medio` | `Pendiente` | **Ocultar / retirar copy** | `OPI-01` descarta construir directorio `/clientes` en 15 días y pide retirar el copy `"en tiempo real"` de `DashboardCitas.tsx:30` (posponer publicación SQL Realtime). |
| **`INC-17`** | Sin `.env.example` documentado y config local Auth permisiva (`config.toml`) | `Media` | `bajo` | `Pendiente` | **Implementar** | No recortado por `OPI-01`: crear `.env.example` canónico (`STRIPE_PRICE_*`) y endurecer `supabase/config.toml` + validar Auth remoto (`OPI-05`). |
| **`INC-18`** | Sin escaneo automatizado de CVEs/SCA en CI ni `bun audit` online | `Media` | `bajo` | `Pendiente` | **Implementar** | Esfuerzo bajo: añadir paso SCA / `bun audit` en `.github/workflows/ci.yml` y verificar dependencias en entorno con red. |

---

## 4. Agrupación Propuesta para el Siguiente Plan (Plan C)

1. **Bloque A — Recorte honesto MVP (`OPI-01`, esfuerzo `bajo`, impacto inmediato):**
   `INC-01`, `INC-02`, `INC-04`, `INC-08` (`⌘K`/campana/selector), `INC-09` (ocultar Google), `INC-10` (retirar promesas WhatsApp), `INC-16` (retirar copy `"en tiempo real"`), y decisión explícita sobre `INC-06` (`"Invitar usuario"`).
2. **Bloque B — Flujos Core Operativos y Legales (`OPI-02`, esfuerzo `medio`–`alto`):**
   `INC-05` (UI real de suscripción/checkout), `INC-07` (cita manual autenticada con disponibilidad real), `INC-03` (UI de edición semanal de horarios), `INC-11` (textos legales y rutas fallback), `INC-09`/`INC-10` funcionales (validación inline/reset password y cancelación real en portal) y `INC-15` (edición de servicios/sucursales).
3. **Bloque C — Hardening, Observabilidad y QA Crítico (`OPI-04` + `OPI-05`, esfuerzo `bajo`–`medio`):**
   `INC-12` (Sentry cliente + PII), `INC-17` (`.env.example` + Auth config), `INC-18` (SCA en CI), `INC-13` (route handlers) e `INC-14` (hooks críticos), junto con la ejecución de validación viva en Staging (`URG-26`, `OPI-03`).
