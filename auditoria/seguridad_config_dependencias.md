# Auditoría de Seguridad, Configuración y Dependencias — Agendur

**Fecha de auditoría:** 2026-11-19  
**Alcance revisado:** Autenticación, sesiones, `proxy.ts`, guards por rol, políticas RLS/grants/Storage/`SECURITY DEFINER` en `supabase/migrations/` y `supabase/tests/wave3_role_matrix_rollback.sql`, validación de inputs, webhooks de Stripe, multi-tenancy, variables de entorno, cabeceras en `next.config.ts`, Sentry, `SECURITY.MD`, y dependencias en `package.json`, `apps/web/package.json` y `bun.lock`.  
**Modo de auditoría:** Solo lectura sobre el código fuente y configuración local. No se realizó ninguna modificación sobre código, dependencias ni base de datos remota.

---

## Resumen de Verificación Local

- **Suite de pruebas (`bun run test`):** `445 pass`, `0 fail`, `2190 expect()` en `47` archivos (ejecutado con mocks/dobles de prueba de Supabase y Stripe; `NODE_ENV=test` omite rate limiting, Turnstile y usa claves dummy de prueba).
- **Linter (`bun run lint`):** `0` errores, `5` advertencias (`cache hit` vía Turborepo).
- **Pruebas SQL (`supabase/tests/wave3_role_matrix_rollback.sql`):** Revisadas estáticamente; no ejecutadas contra instancia PostgreSQL/Supabase viva (`estado desconocido` respecto a su aplicación efectiva en el proyecto remoto).
- **Variables de entorno y secretos:** No existen archivos `.env*` en el repositorio ni `.env.example`. El estado real de los secretos en despliegue, configuración efectiva de Supabase Auth (confirmación de correo, protección contra contraseñas filtradas, MFA, captcha) y estado de RLS/Storage en la instancia remota es **`estado desconocido`**.
- **Auditoría de CVEs en vivo:** No ejecutada contra registro npm/OSV por aislamiento de red en entorno local (`estado desconocido` sobre advisories recientes).

---

## Inventario de Hallazgos

### SEC-01
- **ID preliminar**: `SEC-01`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Fallback fail-open de Cloudflare Turnstile hacia claves oficiales de prueba.** `verifyTurnstileToken` concatena `process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY || TURNSTILE_TEST_SECRET_KEY` (`"1x0000000000000000000000000000000AA"`), y `TurnstileWidget` usa `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY || TURNSTILE_TEST_SITE_KEY`. Si la variable de entorno privada falta en producción, el endpoint de registro `POST /api/auth/register` valida los tokens contra el secreto de pruebas de Cloudflare, el cual acepta cualquier token no vacío sin verificación anti-bot real.
- **Archivos involucrados**:
  - `apps/web/lib/security/turnstile.ts:17-26`
  - `apps/web/components/security/TurnstileWidget.tsx:46-48`
  - `apps/web/app/api/auth/register/route.ts:47-65`
- **Evidencia de verificación**: Lectura directa de `apps/web/lib/security/turnstile.ts:25-26` (`const secretKey = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY || TURNSTILE_TEST_SECRET_KEY;`) sin comprobación de `NODE_ENV === "production"`, ni fallo explícito al arrancar o verificar. La presencia de la variable en despliegue remoto tiene **`estado desconocido`**.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-02
- **ID preliminar**: `SEC-02`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Webhook de Stripe fail-open sin `STRIPE_WEBHOOK_SECRET` y condición de carrera en idempotencia.** En `processStripeWebhookEvent`, si `STRIPE_WEBHOOK_SECRET` no está definido (incluso en producción), la función retorna `{ received: true, event: "unverified", handled: false }` y `POST /api/webhooks/stripe` devuelve HTTP `200 OK` (`{ ok: true, ... }`) sin validar firma ni abortar. Además, la deduplicación consulta `stripe_webhook_events` antes de `aplicarEventoVerificado` e inserta el `event_id` *después* de aplicar los cambios en `suscripciones`, dejando una ventana de carrera ante entregas concurrentes del mismo evento.
- **Archivos involucrados**:
  - `apps/web/lib/payments/stripe-webhooks.ts:28-37`, `49-75`
  - `apps/web/app/api/webhooks/stripe/route.ts:10-30`
- **Evidencia de verificación**: Inspección de `apps/web/lib/payments/stripe-webhooks.ts:28-37` (`if (!webhookSecret) { return { received: true, event: "unverified", handled: false, ... }; }`) y líneas `49-67` (patrón `SELECT` -> efectos -> `INSERT` en lugar de `INSERT ... ON CONFLICT DO NOTHING` previo o bloqueo transaccional).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-03
- **ID preliminar**: `SEC-03`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Plan `business` con precio `$0 MXN` en fallback de Stripe Checkout y sobrescritura destructiva de suscripción vía pasarela manual.** `PLANES_CONFIG.business` define `limite_sucursales: 999`, `limite_profesionales: 999`, `precio_mensual_mxn: 0` y `precio_anual_mxn: 0`. Si faltan los `STRIPE_PRICE_BUSINESS_*` (o `STRIPE_PRICE_ENTERPRISE_*`), `buildSubscriptionCheckoutLineItem` genera `price_data` con `unit_amount: 0`, permitiendo contratar el plan ilimitado sin cobro. Adicionalmente, `ManualGatewayAdapter.registrarSolicitudPago` (alcanzable desde `POST /api/negocio/suscripcion` con `pasarela: "manual" | "transferencia" | "efectivo"`) ejecuta `upsert` sobre `suscripciones` sobrescribiendo de inmediato el plan, límites, vigencia y cambiando `estado` a `"paused"` aunque el negocio tuviera una suscripción `active` o `trialing` vigente.
- **Archivos involucrados**:
  - `apps/web/lib/payments/plans.ts:37-52`
  - `apps/web/lib/payments/stripe-client.ts:104-132`
  - `apps/web/lib/payments/manual-adapter.ts:46-94`
  - `apps/web/lib/payments/suscripcion-negocio.ts:103-121`
- **Evidencia de verificación**: Lectura de `apps/web/lib/payments/plans.ts:42-45` (`precio_mensual_mxn: 0`, `precio_anual_mxn: 0`) y `stripe-client.ts:113-131` (`unit_amount: ... * 100`), más `manual-adapter.ts:75-85` (`.upsert({ negocio_id, ...updatePayload }, { onConflict: "negocio_id" })`).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### SEC-04
- **ID preliminar**: `SEC-04`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Bypass de límites de suscripción y validaciones de backend mediante acceso directo `authenticated` a PostgREST.** Aunque el acceso `anon` al esquema `public` fue cerrado correctamente, el rol `authenticated` conserva privilegios `INSERT` y `UPDATE` directos sobre `negocios`, `sucursales`, `profesionales`, `colaboradores`, `servicios`, `citas`, `clientes`, `horarios_*` y `excepciones_horario_*`. Cualquier usuario autenticado puede obtener un JWT directamente vía `/auth/v1/token` (usando `NEXT_PUBLIC_SUPABASE_ANON_KEY`) y consumir PostgREST omitiendo `assertActiveSubscription`, las cuotas `limite_sucursales` / `limite_profesionales` (incluyendo reactivación de `activa`/`activo`), la creación de suscripción inicial y las validaciones de URLs/formatos de Next.js.
- **Archivos involucrados**:
  - `supabase/migrations/20260930015324_wave3_role_rls_grants.sql:123-158`, `166-170`, `186-232`, `323-330`
  - `supabase/migrations/20260926214630_wave1_close_anonymous_data_api.sql:32-49`
- **Evidencia de verificación**: Inspección de los `GRANT INSERT`/`UPDATE` a `authenticated` y políticas RLS permisivas en `20260930015324_wave3_role_rls_grants.sql` frente a la arquitectura actual donde todas las operaciones operativas de negocio usan `createAdminClient()` en Route Handlers de Next.js (excepto `PUT /api/auth/profile` que usa `createClient()`). El estado efectivo en producción tras aplicar migraciones requiere verificación remota (`estado desconocido` para estado aplicado en remoto, `alta` sobre la definición en migraciones).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### SEC-05
- **ID preliminar**: `SEC-05`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Rutas privadas del panel omitidas en `proxy.ts` y protección fail-open ante ausencia de variables de Supabase.** `proxy.ts` solo considera protegidas `/dashboard`, `/agendas`, `/onboarding` y `/sucursales`, dejando sin redirección en borde a `/configuracion`, `/personal`, `/pagos` y `/reportes`. Como `app/(negocio)/layout.tsx` es un Client Component sin validación server-side, las visitas no autenticadas reciben el shell HTML completo (y `/pagos` y `/reportes` muestran tablas y gráficas mock sin autenticar). Adicionalmente, si `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_ANON_KEY` faltan fuera de `NODE_ENV=test`, `proxy.ts` omite el bloque `if (supabaseUrl && supabaseKey)` y deja pasar todas las rutas sin autenticación.
- **Archivos involucrados**:
  - `apps/web/proxy.ts:28-105` (especialmente `28`, `69-74`)
  - `apps/web/app/(negocio)/layout.tsx:1-80`
  - `apps/web/app/(negocio)/configuracion/ConfiguracionView.tsx:14-31`
  - `apps/web/app/(negocio)/personal/PersonalView.tsx:36-74`
  - `apps/web/app/(negocio)/pagos/page.tsx:1-64`
  - `apps/web/app/(negocio)/reportes/page.tsx:1-41`
- **Evidencia de verificación**: Lectura de `apps/web/proxy.ts:69-73` (solo 4 prefijos listados) frente a los 8 segmentos existentes en `apps/web/app/(negocio)/`, y línea `28` (`if (supabaseUrl && supabaseKey)` sin `else` de denegación).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-06
- **ID preliminar**: `SEC-06`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Bypass de Rate Limiting por spoofing de cabeceras HTTP de IP y almacén en memoria no compartido.** `getClientIp` toma sin validar la procedencia de proxy confiable las cabeceras `cf-connecting-ip`, `x-real-ip` y el primer elemento de `x-forwarded-for`. Cualquier cliente puede rotar `CF-Connecting-IP` en cada petición para evadir límites en `/api/auth/login`, `/api/auth/register`, `/api/auth/account`, `/api/cliente/reservas` y `/api/negocio/suscripcion`. Además, si faltan `UPSTASH_REDIS_REST_URL`/`TOKEN` o falla la petición a Upstash (captura silenciosa en línea `103`), recurre a `memoryStore` por proceso, ineficaz en despliegues serverless o multi-instancia.
- **Archivos involucrados**:
  - `apps/web/lib/security/rate-limit.ts:26-60`, `74-138`
  - `apps/web/app/api/auth/login/route.ts:13-40`
  - `apps/web/app/api/auth/register/route.ts:10-37`
  - `apps/web/app/api/auth/account/route.ts:16-29`
  - `apps/web/app/api/cliente/reservas/route.ts:13-25`
  - `apps/web/lib/payments/suscripcion-negocio.ts:124-149`
- **Evidencia de verificación**: Lectura directa de `apps/web/lib/security/rate-limit.ts:44-60` y `74-106`, confirmado además por `apps/web/tests/security.test.ts:446-476` que explícitamente verifica la precedencia de dichas cabeceras falsificables.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-07
- **ID preliminar**: `SEC-07`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Conflicto entre cookies de sesión `httpOnly: true` y el cliente Supabase del navegador (`createBrowserClient`).** Tanto `proxy.ts` como `lib/supabase/server.ts` fuerzan `httpOnly: true` en todas las cookies escritas por `createServerClient` (`sb-*`). Sin embargo, `ImageUploadButton.tsx` (subida de logos y avatares a Supabase Storage) y `lib/realtime/citas-channel.ts` utilizan `createClient()` de `lib/supabase/client.ts` (`createBrowserClient`), el cual depende de leer `document.cookie` para obtener el JWT. Al estar marcadas `httpOnly: true`, el navegador no puede leer el token y opera como `anon`, fallando la subida de imágenes y la suscripción Realtime autenticada.
- **Archivos involucrados**:
  - `apps/web/proxy.ts:48-55`
  - `apps/web/lib/supabase/server.ts:62-69`
  - `apps/web/lib/supabase/client.ts:14-26`
  - `apps/web/components/negocio/ImageUploadButton.tsx:45-50`
  - `apps/web/lib/realtime/citas-channel.ts:24-40`
  - `apps/web/node_modules/@supabase/ssr/dist/module/cookies.js:76-84`
- **Evidencia de verificación**: Verificado en `apps/web/node_modules/@supabase/ssr/dist/module/cookies.js:76-84` (`const parsed = parse(document.cookie)`) y contraste con `proxy.ts:50` y `server.ts:64` (`httpOnly: true`). Se recomienda mantener `httpOnly: true` y mover la subida de archivos a un Route Handler autenticado en servidor.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### SEC-08
- **ID preliminar**: `SEC-08`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Inconsistencia de autorización para `manager` en `/api/negocio/profesionales` y ausencia de validación en `avatar_url`, `email` y `serviciosIds`.** `ROLE_CAPABILITIES` reserva `staff:write` exclusivamente para `owner`, bloqueando a `manager` en `/api/negocio/personal`. No obstante, `POST`, `PATCH` y `DELETE /api/negocio/profesionales` exigen `"branches:write"` (capacidad concedida a `manager`), permitiendo a un gerente crear, editar, reactivar y eliminar permanentemente profesionales. Adicionalmente, `crearProfesional` y `actualizarProfesional` aceptan `avatar_url` sin validar esquema (`https://` o `/`) ni longitud (a diferencia de `configuracion.ts:102-110`), no validan formato de `email`, `crearProfesional` valida `horarios` (línea `34`) y luego los ignora, y `asignarServiciosProfesional` pasa IDs sin validar formato UUID.
- **Archivos involucrados**:
  - `apps/web/lib/auth/negocio-access.ts:43-51`
  - `apps/web/app/api/negocio/profesionales/route.ts:36-93`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:34`, `145-189`
  - `apps/web/lib/backend/profesionales/actualizar-profesional.ts:107-141`, `214`
  - `apps/web/lib/backend/profesionales/asignar-servicios.ts:8-20`
  - `apps/web/components/negocio/modales/ColaboradorModalEditExtras.tsx:25-31`
- **Evidencia de verificación**: Lectura de `negocio-access.ts:43-51` vs `profesionales/route.ts:38, 55, 72`; en `crear-profesional.ts:160-163` y `actualizar-profesional.ts:131-141` `avatar_url` únicamente pasa por `.trim()`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-09
- **ID preliminar**: `SEC-09`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Buckets de Storage públicos sin restricciones de MIME ni tamaño en servidor/BD y listables por `anon`.** Los buckets `logos-negocios` y `avatars-profesionales` se crean con `public = true` sin `allowed_mime_types` ni `file_size_limit` en SQL ni en `supabase/config.toml`. La validación de `PNG/JPG/WebP` y `5 MB` solo existe en el cliente (`ImageUploadButton.tsx`), por lo que un usuario autorizado que invoque Storage directamente puede subir `image/svg+xml` o `text/html` (XSS almacenado si se abre directamente la URL del objeto) o archivos de hasta `50MiB`. Asimismo, las políticas `SELECT` públicas en `storage.objects` permiten listar nombres de carpeta (`negocio_id` y `sucursal_id`).
- **Archivos involucrados**:
  - `supabase/migrations/00000000000000_remote_baseline.sql:715-743`
  - `supabase/migrations/20260930015410_wave3_role_storage_policies.sql:59-139`
  - `supabase/config.toml:114-124`
  - `apps/web/components/negocio/ImageUploadButton.tsx:9-16`
- **Evidencia de verificación**: Inspección de `00000000000000_remote_baseline.sql:715-721` (`INSERT INTO storage.buckets (id, name, public)` sin columnas `file_size_limit`/`allowed_mime_types`) y políticas en `20260930015410_wave3_role_storage_policies.sql` (sin validación de mimetype/tamaño en `WITH CHECK`). El estado de configuración manual en el Dashboard remoto es `estado desconocido`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-10
- **ID preliminar**: `SEC-10`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: **Escaneo lineal de hasta 100,000 cuentas Auth (`listUsers`), enumeración de usuarios y vinculación sin consentimiento.** `findAuthUserByEmail` pagina secuencialmente con `admin.auth.admin.listUsers({ page, perPage: 1000 })` hasta 100 páginas en memoria por cada `POST`/`PATCH /api/negocio/personal`, generando riesgo de latencia extrema, consumo de cuota y DoS en Supabase Auth. Adicionalmente, permite a cualquier dueño de negocio enumerar si un correo está registrado en la plataforma (`409 USER_MUST_REGISTER` vs éxito) y vincular su `usuario_id` como `manager`, `receptionist` o `profesional` sin invitación ni confirmación del usuario destino. (`registrar-cuenta.ts` también revela existencia previa del correo en registro.)
- **Archivos involucrados**:
  - `apps/web/lib/backend/personal/directorio.ts:16-34`
  - `apps/web/lib/backend/personal/agregar-personal.ts:34-61`, `107-120`
  - `apps/web/lib/backend/personal/actualizar-personal.ts:91-96`
  - `apps/web/lib/backend/auth/registrar-cuenta.ts:55-91`
- **Evidencia de verificación**: Lectura de `directorio.ts:20-32` (`for (let page = 1; page <= 100; page += 1)` con comentario explícito `ponytail: scans up to 100k accounts`) y `agregar-personal.ts:37-54`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### SEC-11
- **ID preliminar**: `SEC-11`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: **Validación manual sin esquemas Zod y errores de sintaxis UUID (`22P02`) tratados como HTTP `500` con envío a Sentry.** No existe `zod` declarado en `apps/web/package.json`. Varios endpoints pasan parámetros sin validar formato UUID o longitud a PostgREST/Postgres (`GET /api/negocio/citas?sucursalId=...`, `PATCH /api/negocio/citas` con `citaId`, `asignarServiciosProfesional` con `serviciosIds`). Cuando Postgres devuelve `22P02` (sin `.status`), `apiError` emite HTTP `500` y dispara `Sentry.captureException`, generando ruido de observabilidad. Además, `suscripcion-negocio.ts` no valida tipo/longitud de `notas_admin`, `sucursales/servicio.ts` solo exige teléfono E.164 en la primera sucursal, `catalogo/route.ts` no acota `slug`, y `citas-negocio.ts` ignora `notas` enviado por `useUpdateCitaEstado`.
- **Archivos involucrados**:
  - `apps/web/package.json:12-34`
  - `apps/web/lib/utils/api-error.ts:21-36`
  - `apps/web/lib/backend/reservas/citas-negocio.ts:89-105`, `117-168`
  - `apps/web/lib/backend/sucursales/servicio.ts:156-203`, `226-252`
  - `apps/web/lib/payments/suscripcion-negocio.ts:68-76`, `112`
  - `apps/web/app/api/cliente/catalogo/route.ts:13-28`
  - `apps/web/lib/hooks/use-negocio-citas.ts:36-53`
- **Evidencia de verificación**: Lectura de `api-error.ts:21-36`, `citas-negocio.ts:89-105, 117` y `sucursales/servicio.ts:167, 194`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### SEC-12
- **ID preliminar**: `SEC-12`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: **Comprobación `Origin` frágil detrás de reverse proxies y ausencia de validación CSRF explícita en rutas mutantes de negocio.** `DELETE /api/auth/account` y `POST /api/auth/business` comparan `request.headers.get("origin") !== new URL(request.url).origin`. Detrás de proxies TLS o balanceadores donde `request.url` tenga host/esquema interno distinto al público, las peticiones legítimas fallarán con `403` (mismo riesgo al construir `callbackUrl` en `register/route.ts:70` u `origin` en `suscripcion-negocio.ts:100`). En contraste, las demás rutas mutantes autenticadas por cookies (`/api/auth/profile`, `/api/auth/logout`, `/api/negocio/*`) carecen de validación `Origin`/`Sec-Fetch-Site` como defensa adicional a `SameSite=Lax`.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/account/route.ts:8-14`
  - `apps/web/app/api/auth/business/route.ts:7-9`
  - `apps/web/app/api/auth/register/route.ts:70`
  - `apps/web/lib/payments/suscripcion-negocio.ts:100`
  - `apps/web/app/api/auth/profile/route.ts:4-38`
  - `apps/web/app/api/auth/logout/route.ts:5-52`
- **Evidencia de verificación**: Lectura directa de todas las rutas en `apps/web/app/api/`. También en `apps/web/app/api/auth/callback/route.ts:15-18`, conviene reforzar `next` bloqueando explícitamente `/\` además de `//`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-13
- **ID preliminar**: `SEC-13`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: **Cabeceras de seguridad HTTP incompletas en `next.config.ts`.** Actualmente configura `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `Strict-Transport-Security: max-age=31536000; includeSubDomains`. Falta `Content-Security-Policy` (CSP), `Permissions-Policy` (cámara, micrófono, geolocalización) y `poweredByHeader: false` (para suprimir `X-Powered-By: Next.js`).
- **Archivos involucrados**:
  - `apps/web/next.config.ts:1-33`
- **Evidencia de verificación**: Lectura completa de `apps/web/next.config.ts:1-33`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### SEC-14
- **ID preliminar**: `SEC-14`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: **Configuración de Sentry con muestreo al 100 %, sin `beforeSend` para scrubbing PII y sin integración de build (`withSentryConfig`).** Los archivos `sentry.client.config.ts`, `sentry.server.config.ts` y `sentry.edge.config.ts` fijan `tracesSampleRate: 1.0`, omiten `environment` y `enabled`, y no implementan `beforeSend` ni `beforeBreadcrumb` para sanear tokens, cookies o PII residual en payloads/breadcrumbs. `sentry.client.config.ts:4` referencia `process.env.SENTRY_DSN` (no expuesto al navegador) y `next.config.ts` no utiliza `withSentryConfig` para source maps o túnel anti-bloqueadores.
- **Archivos involucrados**:
  - `apps/web/sentry.client.config.ts:1-8`
  - `apps/web/sentry.server.config.ts:1-7`
  - `apps/web/sentry.edge.config.ts:1-7`
  - `apps/web/instrumentation.ts:1-14`
  - `apps/web/next.config.ts:1-33`
- **Evidencia de verificación**: Lectura completa de los cuatro archivos de Sentry/instrumentación y `next.config.ts`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-15
- **ID preliminar**: `SEC-15`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: **Ausencia de `.env.example` documentado y parámetros de endurecimiento Auth no observables en despliegue remoto.** No existe archivo `.env.example` pese a estar permitido en `.gitignore`. En `supabase/config.toml` (entorno local) figuran `minimum_password_length = 6`, `enable_confirmations = false`, `[auth.captcha]` deshabilitado y `[auth.mfa.totp]` deshabilitado. El estado real de los secretos de producción (`SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_REST_*`, `SENTRY_DSN`) y de las opciones de Supabase Auth remoto (como protección contra contraseñas filtradas indicada en `wave3_role_matrix_rollback.sql:6`) no es verificable desde el repositorio local. *(Nota positiva verificada en código: ningún secreto de servidor usa prefijo `NEXT_PUBLIC_*` y `admin.ts:3-7` bloquea ejecución en navegador.)*
- **Archivos involucrados**:
  - `.gitignore:43-46`
  - `supabase/config.toml:154-234`, `295-311`
  - `supabase/tests/wave3_role_matrix_rollback.sql:6`
  - `apps/web/lib/supabase/admin.ts:3-36`
- **Evidencia de verificación**: Búsqueda global de `.env*` (`find ... -name ".env*"` sin resultados) y lectura de `supabase/config.toml` y variables `process.env.*` en `apps/web`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `estado desconocido`

---

### SEC-16
- **ID preliminar**: `SEC-16`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: **Archivo `SECURITY.MD` incompleto y con formato de nota interna.** Contiene únicamente 3 líneas informales con errores tipográficos (`"Aplicaciones de arquitectra de seguridad"`, `"back un backlog de remediaccoin"`), sin canal de reporte de vulnerabilidades, alcance, política de divulgación coordinada ni versiones soportadas.
- **Archivos involucrados**:
  - `SECURITY.MD:1-3`
- **Evidencia de verificación**: Lectura completa de `SECURITY.MD:1-3`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-17
- **ID preliminar**: `SEC-17`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: **Dependencias de desarrollo/UI pesadas en `dependencies` de producción y configuración contradictoria de scripts de ciclo de vida.** `apps/web/package.json` incluye `"shadcn": "^4.21.0"` en `dependencies` (arrastrando `@babel/core`, `@modelcontextprotocol/sdk`, `execa`, `ts-morph`, `@dotenvx/dotenvx`, `undici`, `socks`, `zod`) en lugar de `devDependencies` o uso bajo demanda. Además, `"preline": "^5.0.0"` carga en el bundle cliente dependencias pesadas (`apexcharts`, `datatables.net`, `dropzone`, `nouislider`, `vanilla-calendar-pro`) y ejecuta `import("preline")` globalmente en cada cambio de ruta (`PrelineScript.tsx`). En el `package.json` raíz, `"sharp"` y `"unrs-resolver"` aparecen simultáneamente en `ignoreScripts` y `trustedDependencies`, y `packageManager: "bun@1.3.14"` difiere del binario instalado localmente (`1.4.2`).
- **Archivos involucrados**:
  - `apps/web/package.json:12-47`
  - `package.json:18-26`
  - `bun.lock`
  - `apps/web/components/theme/PrelineScript.tsx:1-19`
  - `apps/web/app/layout.tsx:48`
  - `apps/web/lib/utils.ts:1`
- **Evidencia de verificación**: Lectura de `package.json`, `apps/web/package.json`, `bun.lock` e inspección de `apps/web/node_modules/*/package.json` mediante `bun -e`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### SEC-18
- **ID preliminar**: `SEC-18`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: **Sin escaneo automatizado de vulnerabilidades (CVEs) en CI ni verificación online de dependencias.** Las versiones bloqueadas (`next@16.3.4`, `react@19.2.8`, `@sentry/nextjs@10.73.0`, `@supabase/supabase-js@2.116.0`, `@supabase/ssr@0.12.6`, `stripe@22.6.1`) no pudieron contrastarse contra `bun audit` ni bases de advisories por restricción de red local, y `.github/workflows/ci.yml` únicamente ejecuta `lint`, `test` y `build` sin paso de auditoría de dependencias ni análisis SCA.
- **Archivos involucrados**:
  - `.github/workflows/ci.yml:1-19`
  - `package.json`
  - `apps/web/package.json`
  - `bun.lock`
- **Evidencia de verificación**: Lectura completa de `.github/workflows/ci.yml:1-19` y salida de versiones en `bun.lock`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `estado desconocido`

---

### SEC-19
- **ID preliminar**: `SEC-19`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: **Creación manual de citas desde el panel usa el endpoint público `/api/cliente/reservas`.** `useCitaManualForm` envía las citas creadas por personal autenticado del negocio al endpoint público `POST /api/cliente/reservas`, marcando `aceptaPrivacidad: true` de forma fija sin consentimiento del cliente, dejándolas en estado `pendiente_pago` y exponiendo al negocio al límite de rate-limit por IP público (`20` reservas cada `10` min), lo que puede bloquear a recepcionistas compartiendo IP corporativa.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-cita-manual-form.ts:68-78`
  - `apps/web/lib/hooks/use-reserva.ts:20-35`
  - `apps/web/app/api/cliente/reservas/route.ts:11-25`
  - `apps/web/app/api/negocio/citas/route.ts:38-77` (solo implementa `GET` y `PATCH`)
- **Evidencia de verificación**: Lectura de `use-cita-manual-form.ts:73-78` y `app/api/negocio/citas/route.ts` (ausencia de `POST`).
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

## Aspectos Positivos Verificados

- **Secretos de servidor protegidos:** `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CLOUDFLARE_TURNSTILE_SECRET_KEY` y `UPSTASH_REDIS_REST_TOKEN` no tienen prefijo `NEXT_PUBLIC_*`, y `apps/web/lib/supabase/admin.ts:3-7` lanza error si se carga en navegador.
- **Hardening SQL en Wave 1–3:** RLS habilitado en tablas `public`, acceso `anon` revocado (`20260926214630`), `search_path = ''` y `REVOKE EXECUTE` aplicados en triggers y RPCs críticas (`create_booking_transactional`, `replace_*_schedule`, `delete_anonymized_owner`), `Profesionales` y `Citas` protegidos por claves compuestas multi-tenant y exclusión GiST contra sobreventa.
- **Aislamiento de inquilino en Route Handlers:** Todos los endpoints `/api/negocio/*` pasan por `requireNegocioAccess(capability)` con validación fail-closed de cookie `agendur_business` (`resolveNegocioAccess`) y control de Open Redirect en `/api/auth/callback`, `validateRedirectUrl` en suscripción y portal de Stripe.
