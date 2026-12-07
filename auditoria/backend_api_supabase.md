# Auditoría Backend, API y Supabase — Agendur

**Fecha de auditoría:** 2026-11-19 (commit base `13d6e59` en rama `main`, árbol de trabajo limpio)  
**Alcance auditado:** `apps/web/app/api/`, `apps/web/lib/`, `apps/web/types/`, `apps/web/proxy.ts`, `apps/web/instrumentation.ts`, `apps/web/sentry.*.config.ts`, consumidores en hooks/UI, `supabase/migrations/`, `supabase/config.toml`, `supabase/tests/` y cumplimiento con `docs/reglas/REGLAS_BACKEND.md`.  
**Plazo objetivo:** entrega en 15 días.  
**Restricción de ejecución:** auditoría en modo sólo lectura sobre el código fuente; no se mutó la base remota ni se probaron proveedores externos reales.

---

## Resumen de verificación local ejecutada

- `cd apps/web && bun test`: **445 pass, 0 fail, 2190 expect()** en 47 archivos (pruebas unitarias/API con doubles y mocks locales; no validan PostgreSQL real, RLS en vivo ni Stripe/Turnstile/Redis).
- `cd apps/web && bunx tsc --noEmit`: **exit 0** (con `.next` preexistente en el checkout).
- `cd apps/web && bun run lint`: **exit 0** (0 errores, 5 warnings en `Modal.tsx`, `use-personal-mutations.ts`, `use-shell-actions.ts`, `dashboard-visual-alignment.test.tsx`, `profesionales-api.test.ts`).
- `bun run build`, `supabase/tests/wave3_role_matrix_rollback.sql` y `apps/web/scripts/verify-wave3-remote.ts`: **no ejecutados** (modo sólo lectura; sin acceso a base remota ni proveedores).

---

## Hallazgos detallados

### BE-01
- **ID preliminar**: `BE-01`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El procesador de webhooks de Stripe tiene fallos de idempotencia concurrente, activa suscripciones sin confirmar el pago, silencia actualizaciones de 0 filas ante eventos desordenados y responde HTTP `200` aunque falte `STRIPE_WEBHOOK_SECRET`. Para una entrega en 15 días con facturación real, eventos fuera de orden o reintentos pueden activar cuentas impagas, perder cancelaciones/fallos de cobro o procesar eventos en producción sin verificación de firma.
- **Archivos involucrados**:
  - `apps/web/lib/payments/stripe-webhooks.ts:28-37,49-73,91-151,162-226`
  - `apps/web/app/api/webhooks/stripe/route.ts:10-30`
  - `supabase/migrations/20260926214841_wave1_create_stripe_webhook_events.sql:11-22`
- **Evidencia de verificación**:
  - `processStripeWebhookEvent` (`stripe-webhooks.ts:28-37`) retorna `{ received: true, event: "unverified", handled: false }` cuando no existe `process.env.STRIPE_WEBHOOK_SECRET` (sin validar `NODE_ENV`), y `POST /api/webhooks/stripe` (`route.ts:27-30`) responde HTTP `200`.
  - La deduplicación (`stripe-webhooks.ts:49-73`) realiza `SELECT` en `stripe_webhook_events`, luego aplica cambios a `suscripciones` y al final hace `INSERT` (ignorando códigos distintos de `23505` salvo captura en Sentry). Dos entregas concurrentes del mismo `event.id` pasan el `SELECT` y ejecutan dos veces la mutación antes de que la PK rechace el segundo `INSERT`.
  - `checkout.session.completed` (`stripe-webhooks.ts:91-151`) actualiza `estado: "active"` sin comprobar `session.payment_status` ni `sub.status`, y captura excepciones de `stripe.subscriptions.retrieve` (`:108-112`) continuando con la activación.
  - `customer.subscription.updated` (`:162-180`), `customer.subscription.deleted` (`:187-195`) e `invoice.payment_failed` (`:203-214`) no usan `.select("id")` ni verifican filas afectadas: si llegan antes de `checkout.session.completed`, actualizan 0 filas, retornan `handled: true` y quedan registrados como procesados. Si falta `negocioId` en checkout (`:99-151`) o `subId` en factura (`:202-215`), cae al `return { received: true, event: event.type, handled: true }` en `:226`. No existe handler para `invoice.paid` / `invoice.payment_succeeded`.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### BE-02
- **ID preliminar**: `BE-02`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: El flujo de horarios semanales está desconectado de la UI y bloquea el alta de profesionales en cualquier sucursal recién creada (incluidos negocios nuevos tras onboarding). Ningún negocio nuevo puede registrar especialistas desde el panel sin intervención manual en base de datos.
- **Archivos involucrados**:
  - `supabase/migrations/20261001210242_branch_weekly_schedule.sql:36-132`
  - `apps/web/app/api/negocio/sucursales/horarios/route.ts:1-93`
  - `apps/web/app/api/negocio/profesionales/horarios/route.ts:1-108`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:34,165-221`
  - `apps/web/lib/backend/sucursales/servicio.ts:69-127`
  - `apps/web/lib/hooks/use-onboarding-form.ts:43-72`
  - `apps/web/lib/hooks/use-modal-sucursal-form.ts:31-58`
  - `apps/web/lib/hooks/use-modal-colaborador-create.ts:54-60`
- **Evidencia de verificación**:
  - `fn_inicializar_horario_profesional()` (`20261001210242:114-121`) lanza `RAISE EXCEPTION 'BRANCH_SCHEDULE_REQUIRED'` en `AFTER INSERT ON public.profesionales` si `horarios_sucursal` no tiene filas laborables para `new.sucursal_id`.
  - Tanto `useOnboardingForm` (`use-onboarding-form.ts:59-72`) como `useModalSucursalForm` (`use-modal-sucursal-form.ts:40-49`) crean la sucursal vía `POST /api/negocio/sucursales`, el cual no inserta `horarios_sucursal`.
  - Búsqueda en `apps/web/app/`, `apps/web/components/` y `apps/web/lib/` confirma **cero consumidores** de `/api/negocio/sucursales/horarios` y `/api/negocio/profesionales/horarios`.
  - `useModalColaboradorCreate` (`:55-59`) envía `horarios` a `POST /api/negocio/profesionales`, pero `crearProfesional` (`:34,165-221`) sólo valida el campo legado sin persistirlo y retorna el horario heredado de sucursal (o `409 BRANCH_SCHEDULE_REQUIRED` si la sede no tiene horario).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### BE-03
- **ID preliminar**: `BE-03`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Todas las cookies de sesión Supabase se emiten con `httpOnly: true`, impidiendo que el cliente browser (`createBrowserClient`) lea el JWT. En sesiones reales autenticadas vía `/api/auth/login` o `/api/auth/callback`, los módulos cliente (`ImageUploadButton` y `lib/realtime/`) envían peticiones como `anon` y fallan contra las políticas RLS de Storage (`logos-negocios`, `avatars-profesionales`).
- **Archivos involucrados**:
  - `apps/web/lib/supabase/server.ts:62-69`
  - `apps/web/proxy.ts:48-55`
  - `apps/web/lib/supabase/client.ts:14-25`
  - `apps/web/lib/hooks/use-login-form.ts:30-42`
  - `apps/web/components/negocio/ImageUploadButton.tsx:45-52`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabNegocio.tsx:63-65`
  - `apps/web/components/negocio/modales/ColaboradorModalEditExtras.tsx:38-44`
  - `apps/web/lib/realtime/citas-channel.ts:24`
  - `supabase/migrations/20260930015410_wave3_role_storage_policies.sql:59-139`
  - `apps/web/node_modules/@supabase/ssr/dist/module/cookies.js:162-165,193-206`
- **Evidencia de verificación**:
  - `server.ts:64` y `proxy.ts:50` sobrescriben `httpOnly: true` en `setAll`. `useLoginForm` (`use-login-form.ts:30-42`) autentica exclusivamente mediante `POST /api/auth/login`.
  - `@supabase/ssr/dist/module/cookies.js:162-165,193-206` demuestra que `createBrowserClient` (invocado en `lib/supabase/client.ts:25`) lee la sesión únicamente de `document.cookie`, inaccesible para cookies `HttpOnly`.
  - `20260930015410_wave3_role_storage_policies.sql:59-139` exige rol `authenticated` y `private.is_owner` / `private.is_owner_or_manager` para escribir en `storage.objects` (subida de logos y avatares desde `ImageUploadButton`). En `verify-wave3-remote.ts:268-275`, la subida sólo pasó porque el script usó `signInWithPassword` en memoria de Node, no el flujo de cookies HTTP del navegador.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### BE-04
- **ID preliminar**: `BE-04`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El alta, actualización y asignación de servicios de profesionales no son atómicas y pueden reportar éxito falso, borrar relaciones existentes ante un error de inserción o fallar con `500` sin compensación verificada (`OP-01`, `OP-02`, `OP-07`).
- **Archivos involucrados**:
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:150-163,191-221`
  - `apps/web/lib/backend/profesionales/actualizar-profesional.ts:107-152,200-221`
  - `apps/web/lib/backend/profesionales/asignar-servicios.ts:8-55`
  - `apps/web/lib/backend/personal/agregar-personal.ts:125-140`
  - `apps/web/lib/backend/personal/actualizar-personal.ts:132-134`
- **Evidencia de verificación**:
  - `crearProfesional` (`crear-profesional.ts:197-205,215-221`): si `profesional_servicios.insert` falla, sólo ejecuta `console.error` y devuelve `201` incluyendo `serviciosIds: cleanServiciosIds` no persistidos.
  - `actualizarProfesional` (`actualizar-profesional.ts:200-214`) actualiza la tabla `profesionales` antes de llamar a `asignarServiciosProfesional` (`asignar-servicios.ts:24-44`), la cual borra (`DELETE`) todas las relaciones previas antes de insertar las nuevas. Un fallo en `INSERT` deja al profesional modificado y sin servicios, devolviendo `500`. Además `asignar-servicios.ts:14-22` ignora silenciosamente IDs de servicios inexistentes o de otro negocio en lugar de devolver `400`.
  - `actualizarProfesional` (`:200-210`) no traduce `23503` (citas existentes al cambiar `sucursal_id`) ni `23505` (`profesionales_sucursal_usuario_key`), devolviendo `500` en lugar de `409` (a diferencia de `actualizar-personal.ts:132-134`). Tampoco valida formato de `email` ni esquema `http/https` de `avatar_url`.
  - `agregarPersonal` (`agregar-personal.ts:132-139`) intenta eliminar al profesional recién insertado si falla `profesional_servicios.insert`, pero ignora el error del `delete` compensatorio.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### BE-05
- **ID preliminar**: `BE-05`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: La funcionalidad de guardar "Notas Internas" desde el detalle de cita falla siempre con `400`, no existe máquina de estados en `PATCH /api/negocio/citas`, no se traduce el conflicto GiST (`23P01`) al reactivar citas canceladas, y `GET /api/negocio/citas` admite fechas imposibles que provocan `500`.
- **Archivos involucrados**:
  - `apps/web/lib/backend/reservas/citas-negocio.ts:73-84,112-171`
  - `apps/web/lib/hooks/use-negocio-citas.ts:32-58`
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:24-28,46-58`
  - `apps/web/components/negocio/modales/CitaDetailTicketSection.tsx:89-118`
  - `supabase/migrations/20260930015324_wave3_role_rls_grants.sql:147`
  - `supabase/migrations/20260927174725_wave2_citas_v2_integrity_snapshots.sql:295-299`
- **Evidencia de verificación**:
  - `CitaDetailTicketSection.tsx:89-118` y `useCitaDrawerState` (`use-cita-drawer-state.ts:27,46-58`) inicializan `notas` con `cita.notas_cliente` (en vez de `cita.notas_internas`) y llaman a `useUpdateCitaEstado` enviando `{ citaId, notas }` sin `nuevoEstado` (`use-negocio-citas.ts:48-52`).
  - `actualizarEstadoCitaNegocio` (`citas-negocio.ts:116-136`) ignora `notas` y responde `400 INVALID_ESTADO` si `nuevoEstado` no está en `["confirmada", "cancelada", "completada", "no_asistio"]`. (En SQL, `20260930015324:147` tampoco concede `UPDATE (notas_internas)` a `authenticated`).
  - `actualizarEstadoCitaNegocio` (`:155-168`) permite pasar de `cancelada` o `completada` a `confirmada` sin validar estado previo; si existe otra cita en ese horario, el constraint `citas_profesional_buffer_excl` lanza `23P01` y el handler responde `500` al no traducirlo a `409 SLOT_UNAVAILABLE`.
  - `consultarCitasNegocio` (`:73-84`) valida `fechaInicio`/`fechaFin` solo con `/^\d{4}-\d{2}-\d{2}$/` sin `isCalendarDate`, permitiendo fechas inválidas (ej. `2026-02-31`) que fallan en Postgres con `500`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### BE-06
- **ID preliminar**: `BE-06`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: La validación de fechas en horarios especiales lanza `RangeError` (`500`) ante fechas imposibles (`OP-03`), `GET` ignora fechas inválidas en lugar de rechazarlas, y las RPCs de reemplazo de horarios especiales y de profesional carecen de bloqueo `FOR UPDATE`.
- **Archivos involucrados**:
  - `apps/web/lib/schedules/special.ts:16-19`
  - `apps/web/app/api/negocio/horarios-especiales/route.ts:43-60,93,116`
  - `apps/web/lib/utils/business-date.ts:18-24`
  - `supabase/migrations/20260930185245_replace_special_schedule.sql:19-115`
  - `supabase/migrations/20261001033357_replace_professional_schedule.sql:19-80`
- **Evidencia de verificación**:
  - `validDate` (`special.ts:16-19`) ejecuta `new Date(\`${value}T00:00:00Z\`).toISOString()` sin verificar `!Number.isNaN(Date.parse(...))`; una fecha como `2026-99-99` dispara `RangeError` en `GET`, `PUT` y `DELETE /api/negocio/horarios-especiales`, produciendo `500` en lugar de `400`.
  - En `GET /api/negocio/horarios-especiales`, `queryInput` (`route.ts:52`) transforma una fecha inválida (ej. `fecha=abc` o `2026-02-31`) en `null`, retornando todas las excepciones sin error `400`.
  - `replace_special_schedule` (`20260930185245:67-113`) y `replace_professional_schedule` (`20261001033357:56-73`) ejecutan `DELETE` seguido de `INSERT` sin bloquear la fila padre con `FOR UPDATE` (contrario a `replace_branch_schedule` en `20261001210242:46-49`), permitiendo errores `23P01`/`23505` ante `PUT` concurrentes.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### BE-07
- **ID preliminar**: `BE-07`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El cálculo de disponibilidad pública ofrece slots de profesionales sin asignación M:N que luego son imposibles de reservar, silencia errores de base de datos/UUID como listas vacías (`OP-04`), y el modal manual de citas del panel depende del endpoint público con reglas incompatibles.
- **Archivos involucrados**:
  - `apps/web/lib/backend/reservas/disponibilidad.ts:30-39,77-85,95-135`
  - `apps/web/app/api/cliente/disponibilidad/route.ts:10-54`
  - `apps/web/app/api/cliente/catalogo/route.ts:38-80`
  - `apps/web/lib/backend/reservas/crear-reserva.ts:97-102,146-155`
  - `apps/web/lib/backend/profesionales/consultar-profesionales.ts:4-12`
  - `apps/web/lib/hooks/use-cita-manual-form.ts:42,61-78`
  - `apps/web/lib/utils/cita-manual-helpers.ts:10-12,32-58`
  - `supabase/migrations/20260930200132_drop_citas_legacy_columns.sql:395-400`
- **Evidencia de verificación**:
  - `obtenerDisponibilidad` (`disponibilidad.ts:123-135`) cuando no recibe `profesionalId` y `profesional_servicios` está vacío retorna todos los profesionales activos de la sucursal; sin embargo `crearReservaCita` (`crear-reserva.ts:146-155`) y `create_booking_transactional` (`20260930200132:395-400`) rechazan reservar sin fila en `profesional_servicios` (`400 INVALID_BOOKING_SELECTION`).
  - `disponibilidad/route.ts` no valida formato UUID y `disponibilidad.ts:37-38,83-85,95-134` ignora `.error` (incluido `22P02` por UUID malformado o fallos DB) devolviendo `[]`. Lo mismo ocurre en `cliente/catalogo/route.ts:38-80` y `getNegocioSucursalesIds` (`consultar-profesionales.ts:4-12`). Además, `disponibilidad.ts:77-85` no filtra `servicios` por `negocio_id` de la sucursal.
  - `useCitaManualForm` (`use-cita-manual-form.ts:68-78`) llama a `POST /api/cliente/reservas` sin seleccionar profesional (`resolveProfesionalId` en `cita-manual-helpers.ts:32-58`), con `getTodayIsoDate()` en UTC (`:10-12`), sujeto al rate limit público por IP, y sin enviar `aceptaPoliticaCancelacion` (lo que provoca `400 CANCELLATION_CONSENT_REQUIRED` si el negocio configuró política de cancelación).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### BE-08
- **ID preliminar**: `BE-08`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: La cookie `agendur_business` sobrevive al cierre de sesión y al callback PKCE (`I-01`), bloqueando con `403 BUSINESS_ACCESS_DENIED` a otro usuario (o al mismo usuario con otra cuenta) en el mismo navegador.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/logout/route.ts:22-45`
  - `apps/web/app/api/auth/callback/route.ts:20-27`
  - `apps/web/lib/auth/negocio-access.ts:169-173`
- **Evidencia de verificación**:
  - `logout/route.ts:26-30` sólo elimina cookies cuyo nombre inicia con `sb-` o contiene `auth`/`token`, excluyendo `agendur_business`.
  - `callback/route.ts:22-27` intercambia el código PKCE sin limpiar `agendur_business` (a diferencia de `login/route.ts:78`).
  - `resolveNegocioAccess` (`negocio-access.ts:171-172`) lee `agendur_business` y si el ID no pertenece al usuario autenticado lanza `403 BUSINESS_ACCESS_DENIED` sin hacer fallback, rompiendo `GET /api/auth/me` y todo el panel.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### BE-09
- **ID preliminar**: `BE-09`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Cloudflare Turnstile utiliza la clave de prueba pública como fallback en cualquier entorno (`production` incluido) si falta `CLOUDFLARE_TURNSTILE_SECRET_KEY`, permitiendo evadir la verificación anti-bot en registro (`SEC-01`). Adicionalmente se rompe la frontera servidor/cliente al compartir el módulo.
- **Archivos involucrados**:
  - `apps/web/lib/security/turnstile.ts:17-26,44-73`
  - `apps/web/components/security/TurnstileWidget.tsx:4,46-48`
  - `apps/web/app/api/auth/register/route.ts:47-65`
- **Evidencia de verificación**:
  - `turnstile.ts:25-26`: `const secretKey = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY || TURNSTILE_TEST_SECRET_KEY;` sin restringir a `test`/`development`. El `fetch` a `siteverify` (`:44-53`) no configura `AbortSignal.timeout` ni valida `data.hostname` / `data.action`.
  - `TurnstileWidget.tsx:4` (componente `"use client"`) importa `TURNSTILE_TEST_SITE_KEY` desde `@/lib/security/turnstile`, el mismo archivo que contiene `TURNSTILE_TEST_SECRET_KEY` y la función de verificación servidor.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### BE-10
- **ID preliminar**: `BE-10`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En el módulo de suscripciones, el plan `business` tiene precio `$0 MXN` en fallback inline, el flujo manual bloquea inmediatamente al negocio en estado `paused`, la lógica de vigencia permite bypass con `plan_nombre === "free"`, y varios errores DB se ocultan como `400`/`404` o conteo `0` (`PAY-05`).
- **Archivos involucrados**:
  - `apps/web/lib/payments/plans.ts:37-52`
  - `apps/web/lib/payments/stripe-client.ts:104-132`
  - `apps/web/lib/payments/guards.ts:20-47`
  - `apps/web/lib/payments/manual-adapter.ts:46-94`
  - `apps/web/lib/payments/index.ts:74-90`
  - `apps/web/lib/payments/suscripcion-negocio.ts:36-44`
  - `apps/web/app/api/negocio/suscripcion/portal/route.ts:17-32`
- **Evidencia de verificación**:
  - `plans.ts:38-52`: `business` define `limite_sucursales: 999`, `limite_profesionales: 999`, `precio_mensual_mxn: 0`, `precio_anual_mxn: 0`. Si faltan `STRIPE_PRICE_BUSINESS_*`, `buildSubscriptionCheckoutLineItem` (`stripe-client.ts:115-131`) genera un checkout recurrente de `unit_amount: 0`.
  - `ManualGatewayAdapter.registrarSolicitudPago` (`manual-adapter.ts:60-85`) realiza `upsert` sobrescribiendo la suscripción actual (incluso `trialing` o `active`) con `estado: "paused"`, y `isSubscriptionActive` (`guards.ts:20-47`) retorna `false` para `paused`, bloqueando citas y operaciones hasta confirmación manual inexistente en API. Por otro lado `guards.ts:22-24` retorna `true` incondicionalmente si `plan_nombre === "free"`.
  - `getSubscriptionUsage` (`payments/index.ts:74-90`) ignora `error` en las consultas de `sucursales` y `profesionales` (asumiendo `profesionales_usados = 0` si falla DB); `portal/route.ts:17-32` ignora `error` en `suscripciones` devolviendo `400` en lugar de `500`/`503`; `obtenerNegocioParaSuscripcion` (`suscripcion-negocio.ts:36-44`) convierte cualquier `error` DB en `null` (`404`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### BE-11
- **ID preliminar**: `BE-11`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: La validación de límites del plan (sucursales y profesionales) sufre condición de carrera TOCTOU (`OP-06`), y las bajas de sucursales, servicios y profesionales ejecutan `DELETE` físico que colisiona con claves foráneas restrictivas de historial (`23503` -> HTTP `500`).
- **Archivos involucrados**:
  - `apps/web/lib/backend/sucursales/servicio.ts:76-115,242-250`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:104-124`
  - `apps/web/lib/backend/profesionales/actualizar-profesional.ts:162-192`
  - `apps/web/lib/backend/profesionales/eliminar-profesional.ts:42-49`
  - `apps/web/lib/backend/personal/agregar-personal.ts:76-87`
  - `apps/web/lib/backend/personal/actualizar-personal.ts:103-111`
  - `apps/web/lib/backend/servicios/catalogo.ts:134-142`
  - `supabase/migrations/20260927174725_wave2_citas_v2_integrity_snapshots.sql:175-184`
  - `supabase/migrations/20260930015253_wave3_membership_lifecycle_model.sql:142-144`
- **Evidencia de verificación**:
  - Ninguna migración aplica triggers o locks para `limite_sucursales` o `limite_profesionales`: los 5 puntos de alta/reactivación leen `count` y posteriormente escriben en llamadas PostgREST separadas.
  - Aunque el baseline definía `ON DELETE CASCADE` en `citas`, `20260927174725:175-184` añadió las FKs compuestas `citas_negocio_sucursal_fkey`, `citas_negocio_servicio_fkey` y `citas_sucursal_profesional_fkey` sin `CASCADE` (y `20260930015253:142-144` añadió `ON DELETE RESTRICT` en `colaboradores`). Ninguno de los 3 endpoints `DELETE` (`sucursales`, `servicios`, `profesionales`) captura `23503` para retornar `409` ni realiza baja lógica (`activa`/`activo = false`), arrojando `500`. Adicionalmente, `eliminarSucursal` tampoco impide borrar la única sede o la sede matriz si aún no tiene citas.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### BE-12
- **ID preliminar**: `BE-12`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Varias capacidades funcionales prometidas por la UI o tipadas en el proyecto no tienen implementación real de backend o carecen de consumidores UI conectados (cobro de anticipos, página de pagos, gestión de personal/roles, checkout de planes, ventanas de anticipación, Realtime y WhatsApp).
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/pagos/page.tsx:1-64`
  - `apps/web/lib/utils/pagos-mock.ts:3-74`
  - `apps/web/lib/hooks/use-pagos-filters.ts:3-48`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:100-147`
  - `apps/web/lib/hooks/use-configuracion-form.ts:33-34`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx:70-80`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx:30-36,103-121`
  - `apps/web/app/api/negocio/personal/route.ts:1-78`
  - `apps/web/lib/payments/manual-adapter.ts:101-149`
  - `apps/web/lib/backend/notificaciones/whatsapp-service.ts:11-21`
  - `apps/web/lib/realtime/citas-channel.ts:15-55`
  - `apps/web/lib/realtime/presence-channel.ts:25-104`
  - `supabase/migrations/20260930200132_drop_citas_legacy_columns.sql:456-457`
- **Evidencia de verificación**:
  - `pagos/page.tsx` consume exclusivamente `TRANSACCIONES_MOCK` (`pagos-mock.ts`); `create_booking_transactional` siempre inserta `estado = 'pendiente_pago'` y `monto_anticipo_pagado = 0` (`20260930200132:456-457`) aunque `porcentaje_anticipo_default > 0` o servicio gratuito; no hay endpoint de cobro ni reembolso de anticipos.
  - `ConfiguracionTabHorarios.tsx:100-147` y `use-configuracion-form.ts:33-34` capturan `anticipacionMinima` y `anticipacionMaxima`, pero no se envían en `handleSave` (`:68-80`) ni existen en `negocios` / `disponibilidad.ts`.
  - `POST /api/negocio/suscripcion` (upgrade de plan vía Stripe Checkout) y `ManualGatewayAdapter.activarPlanManual` no tienen UI; `ConfiguracionTabSuscripcion` sólo llama `/api/negocio/suscripcion/portal`, que falla `400` para negocios en trial sin `customer_external_id`.
  - `/api/negocio/personal` (`GET`/`POST`/`PATCH` para `manager`/`receptionist`) no tiene callers frontend; `ConfiguracionTabUsuarios.tsx` deshabilita "Invitar usuario" y muestra datos estáticos cuando no hay profesionales.
  - `whatsapp-service.ts:11-21` sólo hace `console.log` simulado; `lib/realtime/` no tiene llamadas productivas y ninguna migración local añade `citas` a la publicación `supabase_realtime`. Tampoco existe API ni vista de directorio de `clientes` ni `reportes` conectado a datos reales (`reportes-data.ts:13-35` usa datos estáticos).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### BE-13
- **ID preliminar**: `BE-13`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Endurecimiento incompleto de infraestructura en Storage (`INF-02`), rate limiter (`SEC-02`) y telemetría cliente de Sentry.
- **Archivos involucrados**:
  - `supabase/migrations/00000000000000_remote_baseline.sql:715-721`
  - `apps/web/lib/security/rate-limit.ts:26,44-106`
  - `apps/web/lib/payments/suscripcion-negocio.ts:125-129`
  - `apps/web/sentry.client.config.ts:1-7`
- **Evidencia de verificación**:
  - `00000000000000_remote_baseline.sql:715-721` crea `logos-negocios` y `avatars-profesionales` sin `file_size_limit` ni `allowed_mime_types`; la restricción de 5 MB y PNG/JPG/WebP sólo existe en `ImageUploadButton.tsx:9-16`.
  - `rate-limit.ts:69-71` concatena siempre `:${ip}` (el límite de checkout `negocio:checkout:${negocio.id}` es evadible rotando IP o spoofeando `cf-connecting-ip`/`x-real-ip`/`x-forwarded-for` en `:44-59`), el pipeline Upstash (`:86-91`) ejecuta `ZCARD` y `ZADD` en la misma petición sin script Lua atómico, y sin Redis usa `Map` por proceso (`:26`).
  - Búsqueda en `apps/web/` confirma que `sentry.client.config.ts` no se importa en ningún módulo ni existe `instrumentation-client.ts` ni `withSentryConfig` en `next.config.ts`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### BE-14
- **ID preliminar**: `BE-14`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Desalineación entre tipos TypeScript y payloads reales (`I-02`), riesgo de `slug` vacío en registro, escaneo secuencial de usuarios en `Auth` y compensación parcial en baja de propietario (`I-03`).
- **Archivos involucrados**:
  - `apps/web/lib/types/index.ts:8-36`
  - `apps/web/lib/hooks/use-auth-me.ts:5-19`
  - `apps/web/app/api/auth/me/route.ts:14,88-131`
  - `apps/web/lib/utils/slug.ts:5-14`
  - `apps/web/lib/backend/auth/registrar-cuenta.ts:15-39`
  - `apps/web/lib/backend/personal/directorio.ts:16-34,114-120`
  - `apps/web/lib/backend/auth/eliminar-cuenta.ts:37-48,70-171`
- **Evidencia de verificación**:
  - `Negocio` (`lib/types/index.ts:19`) declara `owner_id: string` aunque `20260930015253:107` lo volvió nullable y omite `desactivado_at`. `AuthMeResponse` (`use-auth-me.ts:5-19`) declara `user.createdAt`, `Negocio`, `Suscripcion` y `PerfilUsuario.rol`, campos que `GET /api/auth/me` (`me/route.ts:31-32,77-130`) no devuelve, mientras omite `profesionalIds`/`sucursalIds` que el endpoint sí incluye. Además `me/route.ts` invoca `listNegocioAccess` dos veces (`:14` vía `resolveNegocioAccess` y `:120`).
  - `generateSlug` (`slug.ts:5-14`) produce `""` para nombres sin caracteres alfanuméricos ASCII (ej. `"!!!"`), permitiendo insertar `slug = ""` en `negocios`.
  - `findAuthUserByEmail` (`directorio.ts:16-34`) pagina `admin.auth.admin.listUsers` de 1000 en 1000 hasta 100,000 usuarios y `consultarPersonal` (`:114-120`) realiza N+1 `getUserById`.
  - `eliminarCuentaPropietario` (`eliminar-cuenta.ts:70-171`) cancela suscripciones en Stripe antes de `signOut` y de la RPC `delete_anonymized_owner`: un fallo parcial deja suscripciones canceladas en Stripe sin rollback externo, y el flujo rechaza cuentas no propietarias (`403 OWNER_REQUIRED`).
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### BE-15
- **ID preliminar**: `BE-15`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Incumplimientos menores de las reglas internas en `docs/reglas/REGLAS_BACKEND.md` (tamaño de módulo/funciones y uniformidad del contrato de errores HTTP), rutas privadas sin protección en `proxy.ts` y errores sintácticos en el script baseline SQL para bootstrap desde cero.
- **Archivos involucrados**:
  - `docs/reglas/REGLAS_BACKEND.md:23-38,95-103`
  - `apps/web/lib/backend/sucursales/servicio.ts:1-253`
  - `apps/web/app/api/auth/{login,register}/route.ts`, `apps/web/lib/backend/auth/validar-registro.ts`, `apps/web/app/api/negocio/suscripcion/portal/route.ts`
  - `apps/web/proxy.ts:69-73`
  - `supabase/migrations/00000000000000_remote_baseline.sql:39-40,50-51,349`
- **Evidencia de verificación**:
  - Análisis AST TypeScript sobre el backend confirma que todas las rutas `app/api/**/route.ts` cumplen `≤ 150` líneas, pero `lib/backend/sucursales/servicio.ts` tiene `253` líneas (`> 250`, excepción documentada en `REGLAS_BACKEND.md:34`) y **28 funciones** exceden el objetivo de 60 líneas (`registrarCuenta` 218, `crearProfesional` 215, `actualizarProfesional` 215, `crearReservaCita` 206, `obtenerDisponibilidad` 188, `eliminarCuentaPropietario` 161, `aplicarEventoVerificado` 153, `validarPayloadRegistro` 148, `agregarPersonal` 142, `actualizarConfiguracion` 134, `actualizarPersonal` 133, `GET /api/auth/me` 130, `consultarPersonal` 122, `POST /api/auth/login` 117, `procesarCambioSuscripcionNegocio` 111, `validarCambiosServicio` 108, entre otras).
  - `login/route.ts:47-53,66-72`, `register/route.ts:79-82` y `validar-registro.ts:53-77` retornan `{ success: false, error }` sin `ok: false`; `suscripcion/portal/route.ts:24-31,56-59` omite `success`.
  - `proxy.ts:69-73` sólo redirige anónimos en `/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, omitiendo `/personal`, `/configuracion`, `/pagos`, `/reportes` (las APIs protegen los datos, es inconsistencia de shell).
  - `00000000000000_remote_baseline.sql` duplica `created_at` y `updated_at` en `CREATE TABLE negocios` (`:39-40` y `:50-51`) y ejecuta `ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY` (`:349`) antes de que la migración wave1 `20260926214841` cree esa tabla.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### BE-16
- **ID preliminar**: `BE-16`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El estado real del proyecto Supabase remoto (`dolpnpuycjfppflcqexe`) y de los servicios externos (Stripe live, Cloudflare Turnstile, Upstash Redis, SMTP/Auth de Supabase y Sentry) no es verificable desde esta auditoría local en modo sólo lectura, y las pruebas de integración remotas no fueron ejecutadas.
- **Archivos involucrados**:
  - `supabase/config.toml:1-415`
  - `supabase/tests/wave3_role_matrix_rollback.sql:1-732`
  - `apps/web/scripts/verify-wave3-remote.ts:1-418`
  - `docs/BACKEND_SUPABASE.md:35-48,481-491`
- **Evidencia de verificación**:
  - Sin credenciales/MCP de Supabase ni acceso de red a los proveedores en este entorno de auditoría: no se pudo comprobar si `supabase_migrations.schema_migrations`, políticas RLS, grants, protección de contraseñas filtradas (`auth_leaked_password_protection`), límites reales de `storage.buckets` o `publication supabase_realtime` en remoto coinciden con las 25 migraciones locales.
  - Tampoco se pudo validar en vivo la entrega real de webhooks de Stripe, la configuración de `STRIPE_PRICE_*` / `STRIPE_WEBHOOK_SECRET` / `CLOUDFLARE_TURNSTILE_SECRET_KEY` / `UPSTASH_REDIS_REST_*` en despliegue ni el envío de correos de confirmación Auth o `bun run build`.
  - `supabase/tests/wave3_role_matrix_rollback.sql` y `apps/web/scripts/verify-wave3-remote.ts` no se ejecutaron para respetar el modo sólo lectura sobre el proyecto y evitar mutaciones/fixtures remotos.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `estado desconocido`
