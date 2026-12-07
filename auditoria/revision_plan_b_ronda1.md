# Revisión Independiente — Plan B (`PLAN_B_URGENTE.md`) · Ronda 1

- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur`
- **Baseline comparado:** `backup-pre-plan-b-urgente` (`13d6e59`)
- **Alcance revisado:** 15 tareas (`T1`–`T15`) contra [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md), [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md).
- **Resumen global:** **13 tareas `APROBADA`** (`T1`–`T13`) y **2 tareas `RECHAZADA`** (`T14`, `T15`).

---

## 1. Resultados de la Batería Obligatoria de Verificación

| Verificación | Comando ejecutado | Resultado exacto |
|---|---|---|
| TypeScript + Next typegen | `bun run typecheck` | **Exit `0`** (`next typegen && tsc --noEmit`, 0 errores) |
| ESLint | `bun run lint` | **Exit `0`** (`0 errors, 3 warnings`: `Modal.tsx:36`, `use-shell-actions.ts:47`, `dashboard-visual-alignment.test.tsx:15`; warnings previos de `use-personal-mutations.ts:72` y `profesionales-api.test.ts:105` resueltos) |
| Aislamiento `mock.module` | `cd apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts && bun test tests/errors.test.tsx tests/realtime.test.ts` | **Exit `0`**: `21 pass, 0 fail` (94 `expect`) y `20 pass, 0 fail` (102 `expect`) |
| Suite completa | `bun run test` | **Exit `0`**: `511 pass, 0 fail, 2735 expect() calls` en 47 archivos |
| Build producción offline | `bun run build` | **Exit `0`**: Turbopack compiló en `13.7s`, TypeScript en `22.4s`, `42/42` páginas estáticas; `/beneficios` y `/api/negocio/upload` presentes, `/cards` eliminado |
| Higiene Git | `git diff --check` y `git diff --check backup-pre-plan-b-urgente` | **Exit `0`** (sin errores de whitespace) |
| Estado Git vs `13d6e59` | `git diff --stat backup-pre-plan-b-urgente` + `git status --short` | `154 files changed, 7367 insertions(+), 3190 deletions(-)` más nuevos: `apps/web/app/(beneficios)/`, `apps/web/app/api/negocio/upload/`, `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql` |
| Grafo de imports (Tarjan SCC) | Script Python sobre `apps/web/{app,components,lib}` | **`Total SCCs > 1: 0`** |
| SQL en vivo / Playwright real | `which psql supabase docker` | Sin `psql`, `supabase` ni `docker` instalados → ejecución SQL viva y Playwright navegador en **`estado desconocido`** |

### Conteo de Líneas (`wc -l`) en Archivos Críticos Tocados

- **Páginas y layouts (`<= 100` líneas):**
  - `apps/web/app/(negocio)/layout.tsx`: `93`
  - `apps/web/app/(negocio)/dashboard/page.tsx`: `95`
  - `apps/web/app/(negocio)/agendas/page.tsx`: `99`
  - `apps/web/app/(negocio)/sucursales/page.tsx`: `87`
  - `apps/web/app/(negocio)/personal/page.tsx`: `7`
  - `apps/web/app/(negocio)/configuracion/page.tsx`: `5`
  - `apps/web/app/(beneficios)/layout.tsx`: `3`
  - `apps/web/app/(beneficios)/beneficios/page.tsx`: `25`
  - `apps/web/app/layout.tsx`: `36`
- **Vistas y componentes `.tsx` (`<= 150` líneas):**
  - `apps/web/app/(negocio)/personal/PersonalView.tsx`: `106`
  - `apps/web/app/(negocio)/configuracion/ConfiguracionView.tsx`: `102`
  - `apps/web/app/global-error.tsx`: `72`
  - `apps/web/app/not-found.tsx`: `64`
  - `apps/web/components/cliente/BookingCalendar.tsx`: `147`
  - `apps/web/components/cliente/BookingPortal.tsx`: `146`
  - `apps/web/components/cliente/BookingStepDatos.tsx`: `145`
  - `apps/web/components/cliente/BookingStepHora.tsx`: `145`
  - `apps/web/components/negocio/modales/CitaDetailDrawer.tsx`: `144`
  - `apps/web/components/negocio/configuracion/ConfiguracionForm.tsx`: `143`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabRecordatorios.tsx`: `143`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx`: `143`
  - Resto de componentes `.tsx` tocados: `<= 139` líneas.
- **Hooks y utilidades `.ts` (`<= 100` líneas):**
  - `apps/web/lib/hooks/use-cita-manual-form.ts`: `99`
  - `apps/web/lib/hooks/use-configuracion-form.ts`: `99`
  - `apps/web/lib/hooks/use-onboarding-form.ts`: `99`
  - `apps/web/lib/hooks/use-confirm-dialog.ts`: `96`
  - `apps/web/lib/hooks/use-horarios-especiales-state.ts`: `94`
  - `apps/web/lib/hooks/use-booking-form.ts`: `91`
  - `apps/web/lib/hooks/use-cita-drawer-state.ts`: `90`
  - `apps/web/lib/hooks/use-sucursales-mutations.ts`: `90`
  - `apps/web/lib/utils/shell-navigation.ts`: `90`
  - `apps/web/lib/utils/calendar-event.ts`: `87`
  - `apps/web/lib/utils/dashboard-metrics.ts`: `83`
  - `apps/web/lib/utils/dashboard-series.ts`: `59`
  - `apps/web/lib/schedules/special.ts`: `59`
- **Módulos backend (`<= 250` líneas) y rutas API (`<= 150` líneas):**
  - `apps/web/lib/payments/stripe-webhooks.ts`: `247`
  - `apps/web/lib/backend/reservas/crear-reserva.ts`: `243`
  - `apps/web/lib/security/rate-limit.ts`: `235`
  - `apps/web/lib/backend/auth/registrar-cuenta.ts`: `225`
  - `apps/web/lib/backend/reservas/disponibilidad.ts`: `217`
  - `apps/web/lib/backend/sucursales/servicio.ts`: `216`
  - `apps/web/lib/payments/suscripcion-negocio.ts`: `216`
  - `apps/web/lib/payments/stripe-client.ts`: `200`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts`: `199`
  - `apps/web/lib/backend/personal/directorio.ts`: `198`
  - `apps/web/lib/payments/manual-adapter.ts`: `197`
  - `apps/web/app/api/negocio/horarios-especiales/route.ts`: `134`
  - `apps/web/app/api/cliente/catalogo/route.ts`: `118`
  - `apps/web/app/api/negocio/upload/route.ts`: `117`
  - `apps/web/app/api/cliente/reservas/route.ts`: `110`
  - `apps/web/proxy.ts`: `136`

---

## 2. Dictamen por Tarea (`T1`–`T15`)

### `T1` — Blindaje de Webhooks Stripe, Plan `business` Enterprise, Pasarela Manual y Errores DB de Suscripción
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/lib/payments/stripe-webhooks.ts`:
    - Fail-open cerrado en líneas `156-170`: sin `STRIPE_WEBHOOK_SECRET`, solo omite verificación si `(NODE_ENV === "development" || NODE_ENV === "test") && ALLOW_UNVERIFIED_STRIPE_WEBHOOKS === "true"`; en otro caso lanza `"STRIPE_WEBHOOK_SECRET no está configurado."` (`500` en `apps/web/app/api/webhooks/stripe/route.ts:47-50`).
    - Idempotencia atómica en `claimWebhookEvent` (líneas `37-47`) con `INSERT` previo y manejo de `23505`, más liberación compensatoria `releaseWebhookClaim` (`DELETE`, líneas `49-56` y `185-190`) respaldada por `grant delete on table public.stripe_webhook_events to service_role;` en `T15` (nota: la aplicación efectiva en BD depende de corregir el fallo bloqueante de `T15`).
    - Validación en `handleCheckoutCompleted` (líneas `81-128`): exige `negocioId`, exige `payment_status === "paid" || "no_payment_required"`, llama `stripe.subscriptions.retrieve(subscriptionId)` y usa `resolveStatus(sub.status)`, comprobando `.select("id").single()`.
    - `updateSubscriptionByExternalId` (líneas `58-73`) valida `.select("id").maybeSingle()` y lanza si `!data`; handlers `invoice.paid` e `invoice.payment_succeeded` añadidos en líneas `236-238`.
  - `apps/web/lib/payments/plans.ts:4-14`, `stripe-client.ts:109-121` y `suscripcion-negocio.ts:83-93`: bloquean autocheckout `$0` para `business` sin price ID configurado con error tipado `EnterpriseQuoteRequiredError` (`400 ENTERPRISE_QUOTE_REQUIRED`).
  - `apps/web/lib/payments/manual-adapter.ts:56-150`: `registrarSolicitudPago` consulta la fila actual y, si está vigente (`active` o `trialing` vía `isSubscriptionActive`), solo actualiza `notas_admin` sin degradar a `paused`.
  - `apps/web/lib/payments/guards.ts:20-42`: eliminado el bypass `plan_nombre === "free"`.
  - `apps/web/lib/payments/index.ts:48-76`, `suscripcion-negocio.ts:39-57` y `apps/web/app/api/negocio/suscripcion/portal/route.ts:17-45,69`: propagan errores DB (`500`) y uniformizan `success: false`/`true`.
  - `apps/web/tests/payments.test.ts` (cubierto en `bun run test`): incluye casos para fail-closed, `23505` atómico, `releaseWebhookClaim`, `ENTERPRISE_QUOTE_REQUIRED`, `ManualGatewayAdapter` y propagación DB. Todos los archivos `lib/payments/*.ts` están `<= 247` líneas.

### `T2` — Blindaje de Turnstile, Protección de las 8 Rutas Privadas en `proxy.ts` y Limpieza de Cookie `agendur_business`
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/lib/security/turnstile.ts:19-37,62`: `resolveTurnstileSecretKey` restringe `TURNSTILE_TEST_SECRET_KEY` a `development`/`test` y falla cerrado en producción sin secret; adjunta `signal: AbortSignal.timeout(5000)`.
  - `apps/web/components/security/TurnstileWidget.tsx:33,49-61,112-121`: define `TURNSTILE_DEV_SITE_KEY` localmente (0 imports desde `@/lib/security/turnstile`) y renderiza alerta `role="alert"` + `onError` en producción sin site key.
  - `apps/web/app/api/auth/register/route.ts:58-72`: retorna `503` cuando Turnstile reporta indisponibilidad.
  - `apps/web/proxy.ts:4-13,102-104`: `PROTECTED_ROUTES` cubre los 8 segmentos (`/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos`, `/reportes`) y redirige a `/login` en rutas protegidas si faltan credenciales Supabase.
  - `apps/web/app/(negocio)/layout.tsx:29-49,77-82` (`93` líneas `<= 100`): redirige a `/login` ante `ApiClientError` `401` y evita cargar `NegocioAppointmentModal` sin sesión o en `/onboarding`.
  - `apps/web/app/api/auth/logout/route.ts:35-49` y `callback/route.ts:15-39`: validan `/\` y expiran `agendur_business`.
  - `apps/web/lib/auth/negocio-access.ts:171`: hace fallback seguro `(selected ? accesses.find(...) : undefined) ?? accesses[0]`.
  - `apps/web/tests/auth.test.ts:368,390,671-862`: elimina aserciones laxas `[401, 500]`/`[200, 500]` y valida todos los escenarios.

### `T3` — Desacople de `next/font/google` a Variables CSS Locales, Script `typecheck` y Alineación de Bun `1.4.2` en CI
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `grep -rn "next/font" apps/web/{app,components,lib}` devolvió `0` coincidencias.
  - `apps/web/app/globals.css:83-85,237,242`: define `--font-bricolage`, `--font-inter`, `--font-space-mono` con stacks locales y `font-size-adjust: from-font`.
  - `apps/web/app/layout.tsx` (`36` líneas) y `apps/web/app/global-error.tsx` (`72` líneas): sin imports de `next/font/google`.
  - `package.json:13,15,20`, `apps/web/package.json:10,12`, `turbo.json:11-13` y `.github/workflows/ci.yml:15-17`: `packageManager: "bun@1.4.2"`, `bun-version: 1.4.2`, scripts `typecheck` y `test:e2e` configurados.
  - `bun run typecheck` y `bun run build` offline pasaron con exit `0`.

### `T4` — Ruptura del Ciclo SCC de 42 Archivos (`UnifiedColaborador` y Auto-imports en Hooks) y Corrección de Eliminación de Colaborador
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/lib/hooks/use-personal-mutations.ts:54-77`: ante error en `deleteProfesional.mutateAsync`, muestra `notify.error("No se pudo eliminar", msg)` sin eliminar del estado local ni disparar `notify.success`. Warning de ESLint en línea `72` eliminado.
  - `apps/web/lib/types/index.ts:250-282`: define `UnifiedColaborador` y `AuthMeResponse`; `apps/web/app/(negocio)/personal/page.tsx:3` reexporta `type { UnifiedColaborador } from "@/lib/types"`.
  - `grep -rn "@/app/(negocio)/personal/page" apps/web/lib apps/web/components` → `0` coincidencias.
  - `grep -rn 'from "@/lib/hooks"' apps/web/lib/hooks` → `0` coincidencias.
  - `apps/web/lib/hooks/use-personal-actions.ts:3`, `lib/utils/personal-colaboradores.ts:1-6`, `lib/utils/dashboard-details.ts:1`, `lib/utils/personal-role.ts:1` y `use-confirm-dialog.ts:8`: sin imports hacia `components/` o `hooks/` (nota: `use-register-brand.ts:2` conserva su import preexistente `useAuthBrand` sin formar ciclo).
  - Análisis Tarjan SCC en todo `apps/web/{app,components,lib}`: **`Total SCCs > 1: 0`**.

### `T5` — Eliminación de `/cards`, Renombre `(beneificios)` → `(beneficios)` y Limpieza de Contaminación Global `mock.module` en Tests
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `ls apps/web/app/(beneificios)` confirma que no existe; existen `apps/web/app/(beneficios)/layout.tsx` (`3` líneas) y `apps/web/app/(beneficios)/beneficios/page.tsx` (`25` líneas) sin comentarios borrador, y `/cards` ya no figura en la salida de `bun run build`.
  - `apps/web/components/beneficios/index.ts:1-5`: solo los 5 re-exports puros sin comentarios `//DJ say:`.
  - `apps/web/tests/processing-overlay.test.tsx:6-10` y `tests/errors.test.tsx:6-10`: exportan `{ captureException, captureMessage, init }`.
  - Los mocks de `next/navigation` en `dashboard-views.test.tsx`, `landing.test.ts`, `onboarding-ui.test.tsx`, `extended-views.test.tsx`, `query-infrastructure.test.ts`, `shell.test.ts` y `shell-navigation.test.tsx` unificados.
  - Ejecución aislada (`processing-overlay` + `realtime` y `errors` + `realtime`): **`21 pass, 0 fail`** y **`20 pass, 0 fail`**.

### `T6` — Desbloqueo Backend de Horarios Semanales (`INC-03`), Atomicidad/RBAC de Profesionales y Personal, Bajas Seguras (`23503 -> 409`) y Eliminación de Escaneo `listUsers`
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/lib/backend/sucursales/servicio.ts:46-61,111,190-216` (`216` líneas `<= 250`): `createSucursal` ejecuta `ensureDefaultBranchSchedule` (lunes–sábado `09:00`–`18:00`) con rollback compensatorio si falla; `eliminarSucursal` bloquea `es_matriz` (`409 CANNOT_DELETE_MAIN_BRANCH`) y `23503` (`409 BRANCH_IN_USE`). *(Observación no bloqueante: se conservó `getSucursalesByNegocio` en líneas `11-33` porque `apps/web/tests/public-deactivation.test.ts:4,32` la importa directamente, manteniéndose el archivo dentro del límite `<= 250`).*
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:117-147,182-198` (`199` líneas): persiste `parsedHorarios` vía `replace_professional_schedule` y revierte con `.delete()` si falla `profesional_servicios` o el RPC; valida email y `avatar_url` (`11-40`).
  - `apps/web/lib/backend/profesionales/asignar-servicios.ts:11-57,77-119` y `actualizar-profesional.ts:115-144`: validan UUIDs y pertenencia al negocio antes de mutar, restauran asignaciones previas ante fallo y mapean `23503`/`23505` a `409`.
  - `apps/web/app/api/negocio/profesionales/route.ts:38,55,72`: `POST`, `PATCH` y `DELETE` exigen `"staff:write"`.
  - `apps/web/lib/backend/profesionales/eliminar-profesional.ts:51-57` y `servicios/catalogo.ts:144-150`: mapean `23503` a `409 RESOURCE_IN_USE`.
  - `apps/web/lib/backend/personal/directorio.ts:21-50,81-103`, `agregar-personal.ts:40-46,130-140` y `actualizar-personal.ts:74-84`: acotan `listUsers` a `page: 1, perPage: 1000`, validan perfil en `perfiles_usuario` devolviendo `409 USER_NOT_ELIGIBLE`, comprueban `cleanupError` y usan concurrencia acotada (`Promise.allSettled`).

### `T7` — Endurecimiento de Rate Limiting y Disponibilidad/Catálogo Público sin Falsos Slots ni Errores DB Ocultos
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/lib/security/rate-limit.ts:33-50,95-122,139-144` (`235` líneas `<= 250`): `getClientIp` solo confía en `cf-connecting-ip` con `TRUST_CF_HEADERS === "true"` y valida IPv4/IPv6; `resolveRateLimitKey` respeta `identifier` y `RESOURCE_PREFIX_PATTERN`; el script Lua en Upstash Redis solo hace `ZADD` si `count < limit`.
  - `apps/web/app/api/cliente/catalogo/route.ts:83-103` y `disponibilidad/route.ts:14-19,43-48`: aplican `enforceRateLimitResponse`, validan `slug <= 120` y validan UUIDs (`400 INVALID_PARAMS`).
  - `apps/web/lib/backend/reservas/disponibilidad.ts:63-101,172-217` (`217` líneas): elimina fallback sin filas en `profesional_servicios`, filtra `servicios` por `negocio_id`, propaga errores DB y retorna `disponiblesPorHora`.
  - `apps/web/lib/backend/profesionales/consultar-profesionales.ts:10` y `reservas/crear-reserva.ts:29-151` (`243` líneas): propagan errores reales de Supabase distinguiéndolos de `PGRST116`/`22P02`.

### `T8` — Endpoint Autenticado `POST /api/negocio/upload` y Detección de Sesión en `app/not-found.tsx`
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/app/api/negocio/upload/route.ts:1-117` (`117` líneas `<= 150`): valida sesión y capacidad (`config:write` para `logos-negocios`, `staff:write` para `avatars-profesionales`), ruta segura sin traversal, pertenencia de negocio/sucursal, tamaño `<= 5 MB`, MIME permitido y magic bytes (PNG/JPEG/WebP).
  - `apps/web/components/negocio/ImageUploadButton.tsx:45-64` (`102` líneas): envía `FormData` a `/api/negocio/upload` (`credentials: "same-origin"`).
  - `apps/web/app/not-found.tsx:16-41` (`64` líneas): consulta `/api/auth/me` con `credentials: "same-origin"`.
  - `grep -rn "@/lib/supabase/client" apps/web/` confirma `0` usos en `ImageUploadButton.tsx` y `not-found.tsx`.

### `T9` — Notas Internas, Máquina de Estados de Citas en `/agendas` y Validación de Fechas en Horarios Especiales
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/lib/backend/reservas/citas-negocio.ts:15-21,55-60,79-170` (`177` líneas `<= 250`): valida `isCalendarDate`, máquina de estados completa (incluyendo rechazo `409 INVALID_STATE_TRANSITION` en terminales), persiste `notas_internas` y mapea `23P01` → `409 SLOT_UNAVAILABLE`. *(La aplicación efectiva en Supabase de `GRANT UPDATE (notas_internas)` depende de corregir `T15`.)*
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:6-7,31-84` (`90` líneas `<= 100`): imports relativos, inicializa `notas_internas ?? ""`, sincroniza `activeCita` y ejecuta `onCitaUpdated`.
  - `apps/web/components/negocio/modales/CitaDetailDrawer.tsx:36-38,97-138` (`144` líneas `<= 150`): botón `"Marcar no asistió"` en `confirmada` y ocultamiento de acciones de estado en terminales.
  - `apps/web/lib/hooks/use-agenda-ui.ts:7-30` (`64` líneas) y `agendas/page.tsx:84-87` (`99` líneas): sincronizan `selectedDate` con `negocioTz` y `selectedCita` al actualizar.
  - `apps/web/lib/schedules/special.ts:18-20` (`59` líneas) y `app/api/negocio/horarios-especiales/route.ts:54-56` (`134` líneas): rechazan fechas imposibles (`2026-99-99`, `2026-02-31`) con `400` sin `RangeError`.

### `T10` — Campos `"Próximamente"` en `/configuracion`, Separación de Plantillas, Visibilidad de `"Guardar cambios"`, Usuarios y Suscripción
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:104-128` (`136` líneas) y `ConfiguracionTabRecordatorios.tsx:41-44,106-130` (`143` líneas): badge `"Próximamente"` y `disabled` + `opacity-60 cursor-not-allowed` en los 4 controles sin columna BD, manteniendo activos los selectores de canal y momento.
  - `apps/web/lib/hooks/use-configuracion-form.ts:5,17-27,52-68` (`99` líneas): import relativo `./use-negocio-mutations` y estado independiente `plantillasPorTipo`.
  - `apps/web/components/negocio/configuracion/ConfiguracionHeader.tsx:8,29` (`43` líneas) y `ConfiguracionForm.tsx:38-53,72,125` (`143` líneas): ocultan `"Guardar cambios"` en `usuarios`/`suscripcion` y condicionan `useSuscripcion(canReadBilling)` / `ConfiguracionUsuariosConPermiso` (`canReadStaff`).
  - `apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx:103-109` (`118` líneas) y `ConfiguracionTabSuscripcion.tsx:14-21,55-60` (`143` líneas): eliminan la fila ficticia y mapean `estadoSuscripcion`.

### `T11` — KPIs Reales sin Piso Ficticio, Resolución de Nombres de Sucursal/Servicio y Traducción de Suscripción en `/dashboard`
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/lib/utils/dashboard-metrics.ts:4-83` (`83` líneas) y `dashboard-series.ts:4-59` (`59` líneas): aceptan `hoy`, eliminan `+12.5%` / piso `78` / clamp `[55, 96]` / `"2.4"`, devolviendo `0.0%`, `0` y `"0.0"` cuando no hay datos y contando `cancelada || no_asistio`.
  - `apps/web/app/(negocio)/dashboard/page.tsx:28,34,38,88-93` (`95` líneas `<= 100`): consulta `useServicios()`, pasa `hoy` a métricas/series y pasa `sucursales` + `servicios` a `DashboardCitas`.
  - `apps/web/components/negocio/dashboard/DashboardCitasViews.tsx:13-22`, `DashboardCitaRow.tsx:16-22` y `DashboardCitaCard.tsx:15-21`: resuelven nombres de sucursal y servicio.
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:13-30`: traduce `active`, `trialing`, `past_due`, `paused`, `canceled` y fallback `"Sin plan"`.

### `T12` — Profesional Libre, Normalización E.164, Aislamiento `.dark`/Contraste y Calendario Público
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/components/cliente/BookingPortal.tsx:9-20,48,56-59,74,82-86` (`146` líneas): imports directos sin ciclo de barrel, estado vacío sin sedes, variables claras con `colorScheme: "light"` en el contenedor raíz y en `PortalSkeletons.tsx:19-20`, y `BookingMobileBar.tsx:30-38` con contraste explícito.
  - `apps/web/lib/hooks/use-booking-form.ts:9-10,48-83` (`91` líneas): usa `disponiblesPorHora?.[horaDisponible]`, reintenta candidatos en `409`, normaliza teléfonos y corrige copy `SLOT_CONFLICT_MSG`.
  - `apps/web/components/cliente/BookingStepDatos.tsx:89`, `ModalCitaManualClientFields.tsx:86-87`, `lib/hooks/use-cita-manual-form.ts:5-6,14,66,80` (`99` líneas) y `app/api/cliente/reservas/route.ts:58-66,95`: normalizan y validan teléfonos E.164 con espacios/guiones.
  - `apps/web/components/cliente/BookingSummaryTicket.tsx` y `BookingConfirmationTicket.tsx`: reemplazan `#A39C8C` sobre blanco por `#736A5A`.
  - `apps/web/components/cliente/BookingCalendar.tsx:33` (`147` líneas), `BookingCalendarGrid.tsx:36-45,100` (`136` líneas) y `BookingStepServicio.tsx:35-43,108-110` (`132` líneas): usan `getBusinessToday(timeZone)`, calculan `focusableDate` accesible para `tabIndex={0}` en meses futuros y evitan saltar a paso `"hora"` sin recargar disponibilidad.
  - `apps/web/lib/utils/calendar-event.ts:12,42-43,53-66` (`87` líneas): soporta `timeZone` en `TZID` y `ctz`. *(Observación no bloqueante: `BookingConfirmation.tsx:38-45`, fuera de la lista de archivos de `T12`, aún no pasa `timeZone` al construir `calendarEvent`.)*

### `T13` — Consistencia RBAC en UI (`/personal`, `/configuracion`, `/sucursales` y `SidebarNav`)
- **Veredicto:** **`APROBADA`**
- **Evidencia verificada:**
  - `apps/web/app/(negocio)/personal/PersonalView.tsx:65-87,90,97-98` (`106` líneas `<= 150`) y `configuracion/ConfiguracionView.tsx:29-54` (`102` líneas `<= 150`): tarjetas `role="alert"` estructuradas con texto exacto y `<Link href="/dashboard">Volver al dashboard</Link>`; `PersonalView` pasa `canWrite={canWriteStaff}` a `PersonalHorarios`.
  - `apps/web/app/(negocio)/sucursales/page.tsx:23-26,39-84` (`87` líneas `<= 100`), `SucursalesHeader.tsx`, `SucursalesBranchList.tsx`, `SucursalesBranchRow.tsx`, `SucursalesServiceCatalog.tsx` y `SucursalesServiceRow.tsx`: evalúan `branches:write` y `services:write` cuando `Array.isArray(capabilities)` y ocultan botones de alta/edición/baja para `receptionist`/`professional`.
  - `apps/web/lib/utils/shell-navigation.ts:18,34-66` y `components/negocio/shell/SidebarNav.tsx:16-17,112-123`: filtran `/personal` (`staff:read`), `/pagos` (`billing:read`) y `/configuracion` (`config:read`) vía prop o `useAuthMe`.

### `T14` — Suite E2E Playwright (`booking.pw.ts` y Configuración Unificada) y Parametrización de `verify-wave3-remote.ts`
- **Veredicto:** **`RECHAZADA`**
- **Lo que sí se verificó correcto:**
  - `apps/web/e2e/playwright-existing.config.ts` eliminado y `apps/web/playwright.config.ts:3-22` unificado con `PLAYWRIGHT_BASE_URL`, `channel` opcional y `reuseExistingServer: !process.env.CI`.
  - `apps/web/scripts/verify-wave3-remote.ts:6-7,312,413,419`: exige `WAVE3_REMOTE_PROJECT` y tiene `0` `console.log`.
- **Motivos concretos de rechazo:**
  1. **Aserción rota en `apps/web/e2e/booking.pw.ts:216`:** comprueba `await expect(page.locator("#reserva-datos-error")).toContainText("ya no está disponible")`, pero `T12` (`apps/web/lib/hooks/use-booking-form.ts:10,79`) cambió el mensaje ante `409` a `"Ese horario acaba de ocuparse. Por favor elige otro horario disponible."`, que no contiene `"ya no está disponible"` y fallará al ejecutar Playwright.
  2. **Selector incompatible en `apps/web/scripts/verify-wave3-remote.ts:298`:** con `WAVE3_BROWSER=1`, espera `page.getByText("No tienes permiso para consultar el directorio.")` (con punto final), mientras que `apps/web/app/(negocio)/personal/PersonalView.tsx:77` renderiza `"No tienes permiso para consultar el directorio del personal."` (el punto final impide la coincidencia de subcadena).
  - *(Nota: ejecución real de Playwright no verificable localmente por ausencia de navegador — `estado desconocido` — pero ambas fallas son inconsistencias deterministas entre los tests y el código fuente actual.)*

### `T15` — Migración SQL Consolidada (`20261120120000_wave4_urgent_security_and_schedules.sql`), `config.toml` y `wave3_role_matrix_rollback.sql`
- **Veredicto:** **`RECHAZADA`**
- **Estado de ejecución SQL en vivo:** **`estado desconocido`** (no existen `psql`, `supabase` ni `docker` en el entorno local).
- **Fallo bloqueante detectado en validación estática:**
  - En `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql:448-456`:
    ```sql
      if not has_column_privilege('authenticated', 'public.citas', 'estado', 'UPDATE')
         or not has_column_privilege('authenticated', 'public.citas', 'notas_cliente', 'UPDATE')
         or not has_column_privilege('authenticated', 'public.citas', 'notas_internas', 'UPDATE')
         or not has_column_privilege('authenticated', 'public.citas', 'negocio_id', 'UPDATE')
         or not has_column_privilege('authenticated', 'public.citas', 'precio_servicio_snapshot', 'UPDATE')
         or not has_column_privilege('authenticated', 'public.citas', 'monto_anticipo_pagado', 'UPDATE')
    ```
    Las líneas `451-453` invierten la aserción con `not has_column_privilege(...)` sobre `negocio_id`, `precio_servicio_snapshot` y `monto_anticipo_pagado`. Dado que `20260930015324_wave3_role_rls_grants.sql:91-147` revocó `UPDATE` de tabla en `public.citas` a `authenticated` y otorgó `UPDATE` únicamente sobre `(estado, notas_cliente)` (ampliado en `20261120120000:82` a `notas_internas`), `has_column_privilege` para esas tres columnas protegidas es `FALSE`, por lo que `not has_column_privilege(...)` evalúa a `TRUE` y **la migración abortará y hará rollback incondicionalmente en PostgreSQL** con `Postcondition failed: citas column grants are incorrect`.
- **Resto de comprobaciones estáticas de `T15` (correctas):**
  - `grant delete on table public.stripe_webhook_events to service_role;` (línea `79`), `grant update (estado, notas_cliente, notas_internas) on public.citas to authenticated;` (línea `82`), `private.enforce_subscription_and_quota()` con `SECURITY DEFINER`, `set search_path = ''`, `FOR UPDATE` sobre `suscripciones` y triggers en `sucursales`/`profesionales` (líneas `86-232`), `FOR UPDATE` en `replace_special_schedule` y `replace_professional_schedule` (líneas `235-426`), actualización de `storage.buckets` a `5242880` bytes y MIME `png`/`jpeg`/`webp` (líneas `429-432`), `supabase/config.toml:117-127` y aserciones en `supabase/tests/wave3_role_matrix_rollback.sql:113-144,432-463,812-933`.
