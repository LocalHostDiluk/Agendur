# Revisión Independiente Plan B — Ronda 2

- **Alcance auditado:** `T1`–`T15` definidas en `/home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md`
- **Base comparativa:** `git diff --name-only backup-pre-plan-b-urgente` (154 archivos rastreados modificados/eliminados + 4 archivos nuevos de implementación/migración: `apps/web/app/(beneficios)/beneficios/page.tsx`, `apps/web/app/(beneficios)/layout.tsx`, `apps/web/app/api/negocio/upload/route.ts`, `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql`)
- **Resumen de veredictos:** **15 `APROBADA` / 0 `RECHAZADA`** (con verificación viva de browser/staging en `T14` y ejecución SQL viva en `T15` en **`estado desconocido`** por ausencia de binarios/entorno en esta máquina)

---

## Resultados Globales Verificados

Todos los comandos globales ejecutados en `/home/localhostdiluk/Escritorio/Agendur` tras el estado vigente del repositorio finalizaron con **código de salida `0`**:

| Verificación | Comando | Resultado exacto observado |
|---|---|---|
| TypeScript | `bun run typecheck` | `exit 0` (`web:typecheck`: `next typegen && tsc --noEmit`, `✓ Types generated successfully`) |
| Linter | `bun run lint` | `exit 0` (`eslint`, `0 errors, 3 warnings` en `apps/web/components/ui/Modal.tsx:36`, `apps/web/lib/hooks/use-shell-actions.ts:47`, `apps/web/tests/dashboard-visual-alignment.test.tsx:15`) |
| Aislamiento `mock.module` (1) | `cd apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` | `exit 0` (`21 pass`, `0 fail`, `94 expect() calls`, `428.00ms`) |
| Aislamiento `mock.module` (2) | `cd apps/web && bun test tests/errors.test.tsx tests/realtime.test.ts` | `exit 0` (`20 pass`, `0 fail`, `102 expect() calls`, `1141.00ms`) |
| Suite unitaria/integración | `bun run test` | `exit 0` (`511 pass`, `0 fail`, `2735 expect() calls` en `47` archivos, `3.44s`) |
| Build producción | `bun run build` | `exit 0` (`Next.js 16.3.4 (Turbopack)`, `42/42` páginas estáticas; rutas `/beneficios` y `/api/negocio/upload` incluidas, `/cards` ausente; `13.362s`) |
| Integridad diff | `git diff --check` | `exit 0` (salida vacía, sin errores de formato/conflictos) |
| Ejecución viva BD / E2E | `which psql supabase docker chromium google-chrome playwright` / `~/.cache/ms-playwright` | Sin `psql`, `supabase`, `docker`, `chromium`/`google-chrome` ni cache de Playwright (`estado desconocido`) |

---

## Veredicto por Tarea (`T1`–`T15`)

### `T1` — Pagos, Stripe Webhooks y Suscripciones: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/lib/payments/stripe-webhooks.ts` (`247` líneas): `resolveWebhookSecret` (L156–170) lanza `Error("STRIPE_WEBHOOK_SECRET no está configurado.")` fuera de `(NODE_ENV === "development" || NODE_ENV === "test") && ALLOW_UNVERIFIED_STRIPE_WEBHOOKS === "true"`. `claimWebhookEvent` (L37–56) inserta el evento antes de procesar y retorna `handled: false` ante `23505`; `releaseWebhookClaim` (L182–190) elimina el reclamo en `catch`. `handleCheckoutCompleted` (L75–130) valida `negocioId`, `payment_status === "paid" || "no_payment_required"`, consulta `stripe.subscriptions.retrieve(subscriptionId)` y resuelve estado con `resolveStatus(sub.status)`. L58–73, L132–145 y L209–239 verifican `.select("id").maybeSingle()` y manejan `"invoice.paid"` / `"invoice.payment_succeeded"`.
  - `apps/web/lib/payments/plans.ts` (L4–14, L61–82), `stripe-client.ts` (L109–121) y `suscripcion-negocio.ts` (L83–93): lanzan `EnterpriseQuoteRequiredError` (`status = 400`, `code = "ENTERPRISE_QUOTE_REQUIRED"`) para `business` sin price ID.
  - `apps/web/lib/payments/manual-adapter.ts` (L93–150): ante suscripción `active`/`trialing` vigente invoca `registrarNotaEnVigente` (actualiza únicamente `notas_admin`); en caso contrario ejecuta upsert con `estado: "paused"`.
  - `apps/web/lib/payments/guards.ts` (L20–42): sin bypass por `plan_nombre === "free"`.
  - `apps/web/lib/payments/index.ts` (L48–73), `suscripcion-negocio.ts` (L39–57) y `apps/web/app/api/negocio/suscripcion/portal/route.ts` (L17–45, L69): propagan errores DB (`sucListError`, `profError`, `error`, `subError`); `/portal` retorna `success: false, ok: false` en `400` y `apiSuccess` (`success: true, ok: true`) en `200`. Todos los módulos `lib/payments/*.ts` tienen `<= 250` líneas (máx. `247`).
- **Tests:** `apps/web/tests/payments.test.ts` pasando dentro de `bun run test` (`511 pass`).

### `T2` — Turnstile, Proxy, Auth Callback/Logout y Layout Protegido: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/components/security/TurnstileWidget.tsx` (L33, L49–61, L112–121): no importa `@/lib/security/turnstile`, usa `TURNSTILE_DEV_SITE_KEY` local, y en producción sin `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY` dispara `onError` y alerta `role="alert"`.
  - `apps/web/lib/security/turnstile.ts` (L19–37, L62): `TURNSTILE_TEST_SECRET_KEY` restringida a `development`/`test`, fail-closed en producción y `signal: AbortSignal.timeout(5000)`.
  - `apps/web/app/api/auth/register/route.ts` (L58–71): retorna `503` cuando Turnstile no está disponible y `400` en fallo de verificación.
  - `apps/web/proxy.ts` (L4–13, L102–104): `PROTECTED_ROUTES` cubre las 8 rutas (`/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos`, `/reportes`) y redirige a `/login?redirectTo=...` si faltan variables Supabase en ruta protegida.
  - `apps/web/app/(negocio)/layout.tsx` (`93` líneas `<= 100`; L36–49, L77–82): redirige a `/login` ante 401 `authError` y condiciona `NegocioAppointmentModal` con `canLoadCatalog = Boolean(authData?.user) && !isOnboarding`.
  - `apps/web/app/api/auth/logout/route.ts` (L35–49), `callback/route.ts` (L15–38) y `lib/auth/negocio-access.ts` (L171): expiran cookie `agendur_business`, bloquean open redirect `/\` y aplican fallback `(selected ? accesses.find(...) : undefined) ?? accesses[0]`.
- **Tests:** `apps/web/tests/auth.test.ts` pasando dentro de `bun run test`.

### `T3` — Tipografía sin `next/font/google`, Scripts `typecheck`/`test:e2e` y CI: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/app/layout.tsx` y `apps/web/app/global-error.tsx` sin `next/font/google`; `apps/web/app/globals.css` (L83–85) define `--font-bricolage`, `--font-inter`, `--font-space-mono`.
  - `package.json` raíz (L13, L15, L20): define `typecheck`, `test:e2e` y `"packageManager": "bun@1.4.2"`. `apps/web/package.json` (L10, L12): `"typecheck": "next typegen && tsc --noEmit"`, `"test:e2e": "playwright test"`. `turbo.json` (L11–13) incluye `typecheck`. `.github/workflows/ci.yml` (L15–17) fija `bun-version: 1.4.2` y ejecuta `bun run typecheck`.
- **Comandos:** `bun run typecheck` (`exit 0`) y `bun run build` offline (`exit 0`, `42/42` páginas).

### `T4` — Tipos Compartidos, Desacoplamiento de Capas y Mutaciones de Personal: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/lib/types/index.ts` (L250–282) exporta `UnifiedColaborador` y `AuthMeResponse`; `apps/web/app/(negocio)/personal/page.tsx` (L3) reexporta desde `@/lib/types`.
  - Verificación `grep`: `0` coincidencias de `@/app/(negocio)/personal/page` en `apps/web/lib` y `apps/web/components`; `0` coincidencias de ciclos `@/lib/hooks` en `apps/web/lib/hooks/`, `apps/web/components/negocio/personal/` y `apps/web/components/negocio/modales/` (`NONE`).
  - `apps/web/lib/hooks/use-personal-mutations.ts` (L73–76) notifica error real al fallar en lugar de éxito ficticio. `personal-colaboradores.ts`, `dashboard-details.ts`, `personal-role.ts` y `use-personal-actions.ts` respetan dirección de dependencias.

### `T5` — Ruta `/beneficios` y Normalización de Mocks en Tests: **`APROBADA`**
- **Evidencia en código:**
  - Carpeta `apps/web/app/(beneificios)` eliminada; existen `apps/web/app/(beneficios)/layout.tsx` (`3` líneas), `apps/web/app/(beneficios)/beneficios/page.tsx` (`25` líneas) y `apps/web/components/beneficios/index.ts` (`5` líneas). Ruta `○ /beneficios` presente en `next build`.
  - Mocks de `@sentry/nextjs` (2 tests) exportan `captureException, captureMessage, init`; mocks de `next/navigation` (7 tests) exportan `usePathname, useSearchParams, useRouter`.
- **Comandos:** Ambas corridas de aislamiento `mock.module` con `tests/realtime.test.ts` pasaron (`21 pass` y `20 pass`, `0 fail`).

### `T6` — Operaciones de Sucursales, Profesionales, Servicios y Personal: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/lib/backend/sucursales/servicio.ts` (`216` líneas `<= 250`): `ensureDefaultBranchSchedule` (L46–61, días `1..6`, `09:00`–`18:00`) con rollback (L35–44); `eliminarSucursal` bloquea matriz (`409 CANNOT_DELETE_MAIN_BRANCH`) y mapea `23503` (`409 BRANCH_IN_USE`). *Observación no bloqueante:* se conservó `getSucursalesByNegocio` (L11–33) porque `apps/web/tests/public-deactivation.test.ts` la importa y prueba activamente, manteniendo el archivo debajo del límite (`216 <= 250`).
  - `crear-profesional.ts` invoca `replace_professional_schedule` (L126–147) y revierte (L117–124) si falla asignación/horario, validando email y `avatar_url`. `asignar-servicios.ts` valida UUIDs/tenant y restaura `prevIds` ante fallo de insert. `actualizar-profesional.ts` valida antes de actualizar y mapea `23503`/`23505` -> `409` (`STAFF_HISTORY_SCOPE_LOCKED`/`STAFF_ALREADY_EXISTS`). `app/api/negocio/profesionales/route.ts` (L38, L55, L72) exige `"staff:write"`. `eliminar-profesional.ts` (L51–57) y `servicios/catalogo.ts` (L144–150) mapean `23503` -> `409 RESOURCE_IN_USE`.
  - `directorio.ts` (L21–103) acota `listUsers({page: 1, perPage: 1000})`, verifica `perfiles_usuario` y usa `Promise.allSettled` en lotes de `5`. `agregar-personal.ts` (L42–45, L131–140) y `actualizar-personal.ts` (L78–81) devuelven `409 USER_NOT_ELIGIBLE` uniforme.
- **Tests:** `operaciones-bajas.test.ts`, `profesionales-api.test.ts` y `personal-api.test.ts` pasando en `bun run test`.

### `T7` — Rate Limiting, Disponibilidad y Catálogo Cliente: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/lib/security/rate-limit.ts` (L33–50, L95–122): confía en `cf-connecting-ip` solo si `TRUST_CF_HEADERS === "true"`, valida IPs (`normalizeValidIp`), soporta `identifier` y `keyPrefix`, y utiliza `SLIDING_WINDOW_LUA` en Upstash sin insertar cuando `count >= limit`, con fallback en memoria.
  - `app/api/cliente/catalogo/route.ts` (L83–102) y `app/api/cliente/disponibilidad/route.ts` (L14–48): aplican rate limit (`60/60s`), validación UUID y `isCalendarDate`, y propagan errores DB.
  - `lib/backend/reservas/disponibilidad.ts` (L91–101, L159–216): elimina fallback a todos los profesionales cuando `profesional_servicios` está vacío, filtra `servicios.negocio_id`, propaga errores y retorna `disponiblesPorHora`.
- **Tests:** `security.test.ts` y `disponibilidad.test.ts` pasando en `bun run test`.

### `T8` — Endpoint Server-Side `/api/negocio/upload` y Eliminación de Cliente Browser Directo: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/app/api/negocio/upload/route.ts` (`117` líneas `<= 120`): autentica `config:write`/`staff:write`, valida bucket (`logos-negocios` / `avatars-profesionales`), tenant/path, tamaño máximo 5 MB y magic bytes (`PNG`/`JPEG`/`WEBP`).
  - `grep -rn "@/lib/supabase/client" apps/web/components/negocio/ImageUploadButton.tsx apps/web/app/not-found.tsx` -> `0` coincidencias.
- **Tests/Build:** `tests/image-upload.test.ts` pasando en `bun run test`; ruta `ƒ /api/negocio/upload` compilada en `next build`.

### `T9` — Gestión de Citas, Máquina de Estados, `notas_internas` y Horarios Especiales: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/lib/backend/reservas/citas-negocio.ts`: valida fechas con `isCalendarDate`, aplica máquina de estados (`pendiente_pago`->`confirmada|cancelada`; `confirmada`->`completada|cancelada|no_asistio`; terminales->`409 INVALID_STATE_TRANSITION`), persiste `notas_internas` (`<= 2000`) y mapea `23P01` -> `409 SLOT_UNAVAILABLE`.
  - `use-cita-drawer-state.ts`, `CitaDetailDrawer.tsx` (`144` líneas `<= 150`), `use-agenda-ui.ts` y `app/(negocio)/agendas/page.tsx` (`99` líneas `<= 100`): sincronizan `activeCita`, `notas_internas`, botón `Marcar no asistió` y `negocioTz`.
  - `lib/schedules/special.ts` (L18–20) valida calendario real con `isCalendarDate` (rechaza `2026-99-99`, `2026-02-31`, `2025-02-29` sin `RangeError`); `app/api/negocio/horarios-especiales/route.ts` (L54–56) devuelve `null` cuando una `fecha` explícita es inválida.
- **Tests:** `citas-api.test.ts`, `cita-detail-drawer.test.tsx` y `horarios-especiales.test.ts` pasando en `bun run test`.

### `T10` — Configuración del Negocio, Controles Pendientes y Suscripción: **`APROBADA`**
- **Evidencia en código:**
  - `ConfiguracionTabHorarios.tsx` (L104–126) y `ConfiguracionTabRecordatorios.tsx` (L41–44, L106–129): muestran badge `"Próximamente"` y `disabled` en los 4 controles sin persistencia activa.
  - `use-configuracion-form.ts` (L50–67): separa `plantillasPorTipo`. `ConfiguracionHeader.tsx` (L15, L29) y `ConfiguracionForm.tsx` (L39–42, L49–52, L68–73, L99–104, L125) ocultan guardar en `"usuarios"`/`"suscripcion"` y protegen queries. `ConfiguracionTabUsuarios.tsx` (L103–109) y `ConfiguracionTabSuscripcion.tsx` (L14–21, L55–60) retiran la fila ficticia y mapean estados reales.
- **Tests:** `tests/configuracion.test.tsx` pasando en `bun run test`.

### `T11` — Dashboard KPIs, Series Reales y Desacoplamiento de Vistas: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/lib/utils/dashboard-metrics.ts` (L4–83) y `dashboard-series.ts` (L4–59): calculan KPIs/series reales con pisos `0%` / `0` / `"0.0"` y filtro `hoy`.
  - `apps/web/app/(negocio)/dashboard/page.tsx` (`96` líneas `<= 100`; L25–38, L88–93): guards `enabled` y paso de `sucursales`, `servicios`, `hoy`. Actualizados `DashboardCitasViews.tsx`, `DashboardCitaRow.tsx`, `DashboardCitaCard.tsx` y `DashboardSubscriptionCard.tsx`.
- **Tests:** `tests/dashboard-views.test.tsx` pasando en `bun run test`.

### `T12` — Portal de Reservas Público, Cita Manual y Normalización de Teléfono: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/components/cliente/BookingPortal.tsx` (L22–23, L48, L56–59, L74, L82–87): elimina ciclo `./`, fija `PORTAL_SHELL` y `colorScheme: "light"`, muestra estado vacío sin sucursales y entrega `disponiblesPorHora`.
  - `apps/web/lib/hooks/use-booking-form.ts` (L9–10, L48–84): asigna profesional cuando el cliente elige `"Cualquier profesional disponible"` consultando `disponiblesPorHora`, gestiona conflicto `409` (`onSlotConflict`), aplica `normalizePhone` y corrige textos. `BookingStepDatos.tsx` (L89), `use-cita-manual-form.ts`, `ModalCitaManualClientFields.tsx` (L86–87) y `app/api/cliente/reservas/route.ts` (L58–66, L95) aplican el mismo contrato `normalizePhone`.
  - Actualizados `BookingMobileBar.tsx`, `BookingSummaryTicket.tsx`, `BookingConfirmationTicket.tsx` (`#736A5A`), `PortalSkeletons.tsx`, `BookingCalendar.tsx`, `BookingCalendarGrid.tsx`, `BookingStepServicio.tsx` y `lib/utils/calendar-event.ts`.
- **Tests:** `tests/booking-portal.test.tsx` y `tests/reservas.test.ts` pasando en `bun run test`.

### `T13` — Permisos y Vistas de Personal, Configuración, Sucursales y Sidebar: **`APROBADA`**
- **Evidencia en código:**
  - `apps/web/app/(negocio)/personal/PersonalView.tsx` (L65–87, L98), `configuracion/ConfiguracionView.tsx` (L29–54), `sucursales/page.tsx` (`87` líneas `<= 100`; L22–27, L39–84), componentes `SucursalesHeader.tsx`, `SucursalesBranchList.tsx`, `SucursalesBranchRow.tsx`, `SucursalesServiceCatalog.tsx`, `SucursalesServiceRow.tsx`, `shell-navigation.ts` (L18, L29–66) y `SidebarNav.tsx` (L16–17, L112–123).
- **Tests:** `tests/personal.test.tsx` y `tests/sucursales-servicios.test.tsx` pasando en `bun run test`.

### `T14` — Suite E2E Playwright y Script de Verificación Remota: **`APROBADA`** *(ejecución viva: `estado desconocido`)*
- **Evidencia estática y contraste exhaustivo selector-a-código:**
  - `apps/web/playwright.config.ts` (L1–23): configura `PLAYWRIGHT_BASE_URL` (fallback `http://127.0.0.1:3107`), `PLAYWRIGHT_CHANNEL` opcional, `browserName: "chromium"` y `reuseExistingServer: !process.env.CI`.
  - `ls -la apps/web/e2e`: confirma ausencia de `e2e/playwright-existing.config.ts`; sólo existen `booking.pw.ts` y `booking-branches.pw.ts`.
  - `apps/web/e2e/booking.pw.ts` (L1–230) contrastado contra UI/hooks reales:
    - `/register`: campos, etiquetas de los 3 pasos y payload (`"+52 8112345678"`) coinciden con `RegisterStepAccount.tsx`, `RegisterStepProfile.tsx`, `RegisterStepBusiness.tsx` y `register-api.ts:45`.
    - `/onboarding`: fallback HTML para redirección 3xx de `proxy.ts` consistente; selectores de identidad y primera sucursal coinciden con `OnboardingIdentityBusinessFields.tsx` y `OnboardingFirstBranchFields.tsx`.
    - `/reserva/mi-negocio`: con 1 sucursal (`branch-1`), `BookingPortal.tsx` + `use-booking-wizard.ts` inician en `"fecha"` con `#reserva-sucursal-hidden` = `"branch-1"`; `getByLabel("Fecha")` coincide con `#reserva-fecha` (`BookingHiddenInputs.tsx:64-71`); secuencia `#paso-servicio` -> `#reserva-servicio-service-1` -> `"Continuar"` -> `#paso-hora` -> `#selector-profesional-visible` (`"pro-1"`) -> `"10:00"` -> `"Continuar"` -> `#paso-datos` -> `#reserva-nombre`, `#reserva-apellido`, `#reserva-email`, `#reserva-privacidad`, `#reserva-cancelacion`, `"Confirmar reserva"` (`BookingStepDatos.tsx:139` `aria-label`); ante `409 SLOT_UNAVAILABLE`, `use-booking-form.ts` invoca `setError(SLOT_CONFLICT_MSG)` + `onSlotConflict` (`setCurrentStepKey("hora")`), conservando `#reserva-datos-error` en el DOM (Playwright `toContainText` lee su `textContent` aun cuando `#paso-datos` quede en `display: none`), recarga `["10:30"]`, selecciona `"10:30"` y tras enviar renderiza `BookingConfirmation.tsx:61` (`<h2 className="sr-only">Reserva registrada</h2>`).
  - `apps/web/e2e/booking-branches.pw.ts` (L1–77): verifica `#paso-sucursal`, `Progreso de la reserva`, `aria-pressed` y `#reserva-sucursal-hidden` contra `BookingStepSucursal.tsx`, `BookingStepper.tsx` y `BookingHiddenInputs.tsx`.
  - Coherencia de módulo de personal verificada en `PersonalView.tsx`, `PersonalHeader.tsx`, `ModalNuevoColaborador.tsx` y `ColaboradorModalBasicFields.tsx`.
  - `apps/web/scripts/verify-wave3-remote.ts` (L1–420): requiere `WAVE3_REMOTE_PROJECT` (L6–10), usa `process.stdout.write` (L313, L414, L420), `0` coincidencias de `console.` (verificado con `grep`).
- **Ejecución viva:** **`estado desconocido`** (no existen Chrome/Chromium ni navegadores en `~/.cache/ms-playwright`, ni proyecto/credenciales staging `WAVE3_REMOTE_PROJECT` en este entorno).

### `T15` — Migración Wave 4 (`20261120120000`), Storage Config y Rollback Test SQL: **`APROBADA`** *(ejecución SQL viva: `estado desconocido`)*
- **Evidencia estática línea por línea:**
  - `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql` (`559` líneas):
    - **Precondiciones (L8–76):** verifican existencia de las 8 tablas públicas, `storage.buckets`, schema `private`, roles, `public.citas.notas_internas`, las 5 columnas de `public.suscripciones` (`estado`, `limite_sucursales`, `limite_profesionales`, `trial_ends_at`, `current_period_end`), los 2 RPCs previos, ausencia previa de `private.enforce_subscription_and_quota()`/triggers, y los 2 buckets (`logos-negocios`, `avatars-profesionales`). Coherentes con el baseline y migraciones Wave 1–3.
    - **Grants (L79, L82):** `grant delete on table public.stripe_webhook_events to service_role;` y `grant update (estado, notas_cliente, notas_internas) on public.citas to authenticated;` (manteniendo bloqueadas columnas sensibles como `negocio_id`, `precio_servicio_snapshot` y `monto_anticipo_pagado`).
    - **`private.enforce_subscription_and_quota()` (L86–238):** `SECURITY DEFINER`, `set search_path = ''`, `REVOKE ALL ... FROM public, anon, authenticated, service_role`. Resuelve `v_negocio_id` en `sucursales` o vía join en `profesionales`; calcula `v_is_trusted_server` (L148–160); permite desactivaciones (`UPDATE`, `not v_is_active`, L163–165) sin riesgo de reparenting porque `authenticated` carece de `UPDATE` sobre `sucursales.negocio_id` y `profesionales.sucursal_id`; serializa concurrencia con `PERFORM 1 FROM public.suscripciones ... FOR UPDATE` (L167–184); valida expiración `active`/`trialing` (L186–196; seguro bajo `NOT NULL` actual de `estado` y `current_period_end` en el baseline; *observación menor de endurecimiento:* usar `not coalesce(v_is_sub_valid, false)` protegería si cambiaran restricciones futuras); y aplica límite `LIMIT_EXCEEDED` excluyendo `new.id` en `UPDATE` (L198–223).
    - **RPCs con `FOR UPDATE` (L241–432):** `replace_special_schedule` (ramas `sucursal` L291–298 y `profesional` L323–330) y `replace_professional_schedule` (L373–381) bloquean la fila padre con `FOR UPDATE`, conservan `security invoker`, `set search_path = ''` y `EXECUTE` exclusivo para `service_role`.
    - **Buckets y `supabase/config.toml` (L435–438 y `config.toml` L114–128):** alineados en `5242880` (`"5MiB"`) y `["image/png", "image/jpeg", "image/webp"]`.
    - **Postcondiciones (L440–557):** validan booleana y explícitamente todos los grants de `stripe_webhook_events` y columnas de `citas`, `prosecdef`/`proacl`/`search_path`/triggers de `enforce_subscription_and_quota`, `FOR UPDATE` y privilegios en ambos RPCs, y límites/MIME en `storage.buckets`.
  - `supabase/tests/wave3_role_matrix_rollback.sql` (L133–152, L354–366, L440–479, L682–699, L828–953): verifica grants Wave 4, actualización de `notas_internas`, `LIMIT_EXCEEDED` en creación y reactivación de `sucursales`/`profesionales`, `SUBSCRIPTION_EXPIRED` sin suscripción o vencida, y `DELETE` sobre `stripe_webhook_events` con `service_role`.
- **Ejecución SQL viva:** **`estado desconocido`** (sin `psql`, `supabase` ni `docker` instalados en el entorno local para ejecutar migración y rollback test contra PostgreSQL).
