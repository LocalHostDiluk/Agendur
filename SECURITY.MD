# Política de Seguridad de Agendur

Esta política define el canal de divulgación coordinada de vulnerabilidades, los tiempos objetivo de respuesta y los controles de seguridad arquitectónicos vigentes en **Agendur** (`apps/web` y `supabase/migrations/`).

---

## 1. Versiones soportadas

Agendur opera como plataforma SaaS desplegada continuamente desde la rama principal del repositorio. Únicamente la versión vigente recibe actualizaciones y parches de seguridad.

| Versión / Rama | Estado de soporte | Notas |
|---|---|---|
| `main` (despliegue vigente en producción) | Soportada | Next.js `16.3.4`, React `19.2.8`, Bun `1.4.2`, PostgreSQL/Supabase gestionado |
| Ramas anteriores, tags históricos o forks no oficiales | No soportadas | No reciben parches retroactivos |

---

## 2. Reporte privado de vulnerabilidades

Si identificas una vulnerabilidad de seguridad, fallo de aislamiento multiempresa, fuga de secretos o problema de integridad en pagos o autenticación:

- **NO** abras un *issue* público, *pull request* ni discusión pública en el repositorio.
- Envía un reporte privado a **`seguridad@agendur.app`** (canal operativo de respaldo: **`soporte@agendur.app`**).

### Información recomendada en el reporte

1. Descripción clara de la vulnerabilidad y su vector de explotación o impacto potencial.
2. Ruta, endpoint (`/api/...`), componente o migración SQL involucrada.
3. Pasos reproducibles o prueba de concepto mínima ejecutada en entorno controlado (sin acceder, modificar ni exfiltrar datos de negocios o clientes reales).
4. Cualquier mitigación sugerida, si aplica.

### Pruebas responsables

- Limita cualquier validación a cuentas o datos de prueba propios.
- Evita pruebas de denegación de servicio volumétricas o automatización agresiva contra entornos productivos.

---

## 3. SLA de acuse de recibo y remediación

| Etapa / Severidad | Tiempo objetivo (SLA) |
|---|---|
| Acuse de recibo del reporte privado | `<= 48 horas hábiles` |
| Triaje inicial, reproducción y clasificación | `<= 5 días hábiles` |
| Remediación — **Crítica (P0)** (fuga cross-tenant, bypass de auth/pagos, RCE) | `<= 72 horas` |
| Remediación — **Alta** | `<= 7 días` |
| Remediación — **Media** | `<= 30 días` |
| Remediación — **Baja** | Próximo ciclo planificado de mantenimiento |

Solicitamos mantener la confidencialidad del hallazgo hasta confirmar el despliegue de la corrección mediante divulgación coordinada.

---

## 4. Controles de seguridad activos en la arquitectura

Los siguientes controles están implementados en el código fuente y migraciones versionadas del repositorio:

### 4.1 Base de datos, RLS y privilegios mínimos (PostgreSQL / Supabase)

- **Row Level Security (RLS):** habilitado en las **16 tablas** de aplicación en `public`; lectura pública en `profesionales_publicos` mediante `security_invoker = true`.
- **Revocación de grants directos en PostgREST:** sin permisos de tabla ni columna para `anon` en tablas privadas; cierre global por defecto de `EXECUTE` en funciones públicas (`20261002031613_close_global_function_execute.sql`).
- **RPCs privilegiadas:** `create_booking_transactional`, `replace_branch_schedule`, `replace_professional_schedule`, `replace_special_schedule` y `delete_anonymized_owner` restringidas exclusivamente a `service_role`, con `search_path = ''` y bloqueos `FOR UPDATE` / *advisory locks* y exclusión GiST (`citas_profesional_buffer_excl`) contra reservas solapadas.
- **Integridad de suscripción y cuotas en DB (`20261120120000`):** triggers `private.enforce_subscription_and_quota()` en `sucursales` y `profesionales` que impiden saltarse límites del plan o suscripciones vencidas aun ante mutaciones directas con sesión `authenticated` en PostgREST.

### 4.2 Autenticación, sesiones y control de acceso multiempresa

- **Cookies seguras:** las cookies SSR de Supabase y la cookie de selección activa `agendur_business` se emiten con `HttpOnly`, `SameSite=Lax`, `path=/` y `Secure` en producción (`apps/web/lib/supabase/server.ts`, `apps/web/proxy.ts`, `apps/web/app/api/auth/business/route.ts`).
- **Protección de rutas en `apps/web/proxy.ts`:** refresca tokens SSR y redirige sesiones no autenticadas en las **8 rutas del panel**: `/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` y `/reportes`.
- **Autorización por capacidad y alcance (`apps/web/lib/auth/negocio-access.ts`):** `requireNegocioAccess(capability)` valida sesión con `supabase.auth.getUser()`, membresía vigente (`owner`, `manager`, `receptionist`, `professional`) y alcance por sucursal/profesional sin confiar en `user_metadata`, parámetros de formulario ni cookies sin membresía.
- **Separación de fronteras (`lib/supabase/{client,server,admin}.ts`):** `SUPABASE_SERVICE_ROLE_KEY` solo existe en servidor; `admin.ts` bloquea ejecución en navegador y toda consulta con `service_role` aplica filtros explícitos por `negocio_id` / alcance autorizado.

### 4.3 Validación de origen CSRF tras reverse proxy y Open Redirect

- **`apps/web/lib/security/origin.ts` (`resolveRequestOrigin`, `isTrustedOrigin`, `assertTrustedOrigin`):** aplicado en endpoints mutantes de identidad (`DELETE /api/auth/account`, `POST /api/auth/business`, `PUT /api/auth/profile`, `POST /api/auth/logout` y resolución de `callbackUrl` en `POST /api/auth/register`).
  - Solo interpreta `x-forwarded-host` y `x-forwarded-proto` cuando `TRUST_PROXY_HEADERS === "true"` o `TRUST_CF_HEADERS === "true"`, validando estrictamente el patrón del host (`FORWARDED_HOST_PATTERN`).
  - Valida `Origin` contra el origen resuelto y aplica verificación defensiva `Sec-Fetch-Site` (`same-origin` / `none`) cuando corresponde.
- **Prevención de Open Redirect (`GET /api/auth/callback`):** acepta únicamente destinos relativos internos que comienzan con `/` y no comienzan con `//` ni `/\`.

### 4.4 Integraciones externas fail-closed (Turnstile y Stripe Webhooks)

- **Cloudflare Turnstile (`apps/web/lib/security/turnstile.ts`):**
  - En producción (`NODE_ENV === "production"`), si falta `CLOUDFLARE_TURNSTILE_SECRET_KEY`, falla cerrado devolviendo `503` en `POST /api/auth/register`.
  - Las claves de prueba oficiales de Cloudflare solo se utilizan en `development` o `test`.
- **Webhooks de Stripe (`apps/web/lib/payments/stripe-webhooks.ts`, `POST /api/webhooks/stripe`):**
  - Verifica obligatoriamente la firma criptográfica mediante `stripe.webhooks.constructEventAsync` usando el cuerpo crudo (`request.text()`).
  - Falla cerrado (`500`) en producción si falta `STRIPE_WEBHOOK_SECRET`; la bandera local `ALLOW_UNVERIFIED_STRIPE_WEBHOOKS=true` es ignorada en `NODE_ENV === "production"`.
  - **Idempotencia atómica:** reclama `event.id` en `stripe_webhook_events` antes de aplicar efectos y libera el reclamo compensatoriamente si ocurre un fallo antes de completar la actualización.

### 4.5 Rate limiting atómico, validación de entradas y subida segura de archivos

- **Rate limiting distribuido (`apps/web/lib/security/rate-limit.ts`):** algoritmo *Sliding Window* ejecutado mediante script Lua atómico sobre Upstash Redis REST (con fallback en memoria local). Extrae IP validando formato IPv4/IPv6 (`cf-connecting-ip` solo si `TRUST_CF_HEADERS === "true"`) y responde HTTP `429` con cabeceras `Retry-After`, `X-RateLimit-Limit` y `X-RateLimit-Remaining`.
- **Validación de UUIDs y errores (`apps/web/lib/utils/api-error.ts`):** `isValidResourceId` valida identificadores antes de consultar la base y `apiError` traduce errores PostgreSQL `22P02` a HTTP `400` (`INVALID_UUID`, sin reporte Sentry ni exposición de mensajes técnicos en producción).
- **Subida de imágenes (`POST /api/negocio/upload`):** exige sesión/capacidad (`config:write` o `staff:write`), valida pertenencia de ruta (`negocioId` o `sucursalId` autorizado) sin *path traversal*, límite de `5 MiB`, MIME permitido (`image/png`, `image/jpeg`, `image/webp`) y verificación de *magic bytes* en servidor, alineado con los límites de `storage.buckets` en `20261120120000`.

### 4.6 Observabilidad con scrubbing PII y cabeceras HTTP OWASP

- **Sentry con protección PII (`apps/web/lib/utils/sentry-scrub.ts`):** `sendDefaultPii: false` en cliente (`instrumentation-client.ts` / `sentry.client.config.ts`), servidor (`sentry.server.config.ts`) y Edge (`sentry.edge.config.ts`), con `beforeSend` y `beforeBreadcrumb` redactando correos electrónicos, teléfonos, JWTs, tokens `Bearer`, parámetros sensibles (`token`, `code`, `password`, `secret`, `cookie`) y cabeceras de autenticación/cookies.
- **Cabeceras HTTP OWASP (`apps/web/next.config.ts`):**
  - `poweredByHeader: false`
  - `Content-Security-Policy` restrictiva (`default-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self' https://checkout.stripe.com`, orígenes explícitos para Supabase, Stripe, Cloudflare Turnstile y Sentry)
  - `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()`
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- **Auditoría de dependencias (SCA):** `.github/workflows/ci.yml` ejecuta `bun install --frozen-lockfile` y `bun audit --audit-level=high` en cada push a `main` y pull request.

---

## 5. Requisitos operativos previos al despliegue en producción

- Verificar que todas las migraciones (incluida `20261120120000_wave4_urgent_security_and_schedules.sql`) estén aplicadas y verificadas en el proyecto Supabase destino.
- Habilitar **Leaked Password Protection** en el Dashboard de Supabase Auth.
- Configurar secretos reales para `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY` y `UPSTASH_REDIS_REST_*` (ver [`.env.example`](.env.example)).
- Activar `TRUST_CF_HEADERS=true` (y/o `TRUST_PROXY_HEADERS=true`) únicamente cuando la aplicación corra detrás de un proxy inverso o CDN que sobrescriba de forma confiable las cabeceras de origen/IP.
