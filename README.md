# Agendur

Plataforma SaaS multiempresa para gestionar citas y publicar portales de reservas de negocios con una o varias sucursales. Centraliza catálogo de servicios, profesionales, horarios, datos del negocio, equipo y suscripciones.

El repositorio contiene una aplicación **full-stack con Next.js**, organizada como **monolito modular dentro de un monorepo** Turborepo + Bun. Supabase proporciona autenticación, base de datos PostgreSQL y Storage; Stripe integra la facturación de suscripciones y Sentry aporta observabilidad con scrubbing PII.

El esquema vigente, los contratos de horarios/reservas, la matriz de roles y el procedimiento de operación remota están en [Backend y Supabase remoto](docs/BACKEND_SUPABASE.md), documento canónico del backend, complementado por el [Inventario integral del backend](docs/INVENTARIO_BACKEND.md).

## Contenido

- [Funcionalidades y estado actual](#funcionalidades-y-estado-actual)
- [Tecnologías y frameworks](#tecnologías-y-frameworks)
- [Arquitectura](#arquitectura)
- [Patrones de diseño](#patrones-de-diseño)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Modelo de datos](#modelo-de-datos)
- [Flujo de reservas](#flujo-de-reservas)
- [Panel del negocio](#panel-del-negocio)
- [Estados de carga, error y confirmación](#estados-de-carga-error-y-confirmación)
- [Rutas y API](#rutas-y-api)
- [Instalación y configuración](#instalación-y-configuración)
- [Pruebas y calidad](#pruebas-y-calidad)
- [Seguridad y operación](#seguridad-y-operación)
- [Limitaciones y próximos pasos](#limitaciones-y-próximos-pasos)
- [Contribución y documentación](#contribución-y-documentación)

## Funcionalidades y estado actual

| Área | Implementación presente |
| --- | --- |
| Landing y legales | Portada pública (`/`) con capacidades verificables, página `/beneficios` y documentos legales en `/legal/terminos` y `/legal/privacidad`. |
| Registro e identidad | Registro con datos del administrador y del negocio, contraseña mínima de 12 caracteres confirmada, consentimientos versionados y verificación Cloudflare Turnstile. Crea perfil, negocio y prueba de suscripción de 14 días. |
| Sesión y multinegocio | Login, logout, consulta del usuario (`/api/auth/me`), cambio de negocio activo (`/api/auth/business`), intercambio PKCE (`/api/auth/callback`) y baja de cuenta de propietario (`/api/auth/account`). |
| Onboarding | Flujo guiado para actualizar perfil, configurar país/zona horaria del negocio y registrar la primera sucursal con horario base. |
| Portal público | `/reserva/[negocioSlug]` consume catálogo, disponibilidad y creación de reservas mediante TanStack Query, con calendario propio, skeletons, confeti de confirmación y descarga `.ics`. |
| Disponibilidad | Intersecta horarios semanales y excepciones de sucursal y profesional; aplica duración, buffer del servicio y ocupación activa. |
| Reservas | Valida selección, contacto y consentimientos; persiste la cita transaccionalmente en DB y traduce conflictos de horario a HTTP `409` (`SLOT_UNAVAILABLE`). |
| Dashboard | Consulta usuario, citas y suscripción; filtra por la sucursal seleccionada en el shell, calcula KPIs y gráficas, y ofrece copia del enlace público y acceso al flujo real de suscripción. |
| Agendas | Cronograma, vista semanal y mensual conectados a `/api/negocio/citas`, filtro global de sucursal y estado, accesibilidad por teclado, panel de detalle con notas internas (`notas_internas`) y alta manual autenticada (`POST /api/negocio/citas`) con selector de profesional y disponibilidad real. |
| Servicios y sucursales | Pestañas de sucursales y servicios con alta, edición (`PATCH /api/negocio/sucursales`, `ModalNuevoServicio` con `servicioToEdit`), activación/pausa y edición de horarios semanales de sucursal. |
| Personal y horarios | Directorio, alta, edición, baja lógica y roles de profesionales y colaboradores (`/api/negocio/profesionales`, `/api/negocio/personal`), edición semanal de horarios de sede y profesional (`onEditHorario`) y excepciones por fecha (`/api/negocio/horarios-especiales`). |
| Configuración y uploads | Perfil del negocio con subida segura de logotipo/avatares (`POST /api/negocio/upload`), selector de planes y suscripción (`ConfiguracionPlanesSelector`), Customer Portal de Stripe y eliminación de cuenta. El cobro de anticipos en línea aparece marcado como «Próximamente». |
| Suscripciones | Adaptadores Stripe y manual (`Starter`, `Pro`, `Business`), consulta de uso/límites, Checkout, Customer Portal y procesamiento de webhooks con verificación criptográfica e idempotencia atómica. |
| Errores y tema | Páginas dedicadas `404`, `403`, error de servidor y negocio no encontrado; modo claro/oscuro con script anti-FOUC y `ThemeProvider` tolerante a bloqueos de `localStorage`. |
| Pagos y reportes del panel | Rutas `/pagos` y `/reportes` protegidas en `proxy.ts` con vistas previas simuladas y entradas de navegación deshabilitadas marcadas como «Pronto» (fuera de alcance funcional MVP). |
| WhatsApp y Realtime | `lib/backend/notificaciones/whatsapp-service.ts` opera sin proveedor activo en el MVP; módulos de `lib/realtime/` preparados sin integración live ni publicación SQL habilitada. |

## Tecnologías y frameworks

Versiones declaradas en los manifiestos del proyecto (`package.json`, `apps/web/package.json`); `bun.lock` conserva la resolución de dependencias.

| Categoría | Tecnología | Uso |
| --- | --- | --- |
| Runtime y paquetes | Bun `1.4.2` | Instalación, workspaces, scripts, typecheck y pruebas. |
| Monorepo | Turborepo `^2.11.11` | Orquestación de tareas sobre `apps/web`. |
| Framework full-stack | Next.js `16.4.6` | App Router, layouts, páginas, Route Handlers y convención `proxy.ts`. |
| Interfaz | React / React DOM `19.2.8` | Componentes, hooks y composición de UI. |
| Lenguaje | TypeScript `^5` | Tipado estricto y alias `@/*` dentro de la aplicación. |
| Estilos | Tailwind CSS `^4`, PostCSS | Utilidades CSS, tokens semánticos en `globals.css` y animaciones nativas. |
| Estado remoto | TanStack React Query `^5.102.8` | Consultas, mutaciones, caché e invalidación. |
| Backend gestionado | Supabase JS `^2.116.0`, SSR `^0.12.6` | PostgreSQL, Auth, cookies SSR, Storage y utilidades Realtime. |
| Pagos | Stripe SDK `^22.6.1` | Suscripciones del negocio, Customer Portal y webhooks firmados. |
| Observabilidad | Sentry para Next.js `^10.78.0` | Captura de errores en cliente, servidor y Edge con scrubbing PII. |
| UI y animaciones | `@base-ui/react`, `motion`, `lucide-react`, `sileo`, `recharts` | Primitivas accesibles, transiciones, iconos, notificaciones y gráficas. |
| Utilidades visuales | `@blobatar/react`, `blobatar`, `canvas-confetti`, `class-variance-authority`, `cn`, `tw-animate-css` | Avatares, efectos y variantes de estilos. |
| Herramientas de UI | `shadcn` (`^4.21.0` en `devDependencies`) | CLI de componentes declarada exclusivamente en desarrollo. |
| Calidad | ESLint `^9` (`eslint --max-warnings=0`), Bun Test, Playwright `^1.63.0` | Análisis estático estricto, pruebas unitarias/integración y E2E en navegador. |
| Protección antiabuso | Cloudflare Turnstile; Upstash Redis opcional | Verificación anti-spam y rate limiting distribuido con script Lua atómico. |

## Arquitectura

La aplicación web, su API interna y los servicios de dominio se construyen como una única unidad desplegable: `apps/web`.

```mermaid
flowchart TD
  UI["Páginas y componentes React"] --> Q["Hooks y TanStack Query"]
  Q --> HTTP["apiFetch y Route Handlers"]
  UI --> HTTP
  HTTP --> DOMAIN["Servicios de dominio (lib/backend/)"]
  HTTP --> PAY["Adaptadores de suscripción (lib/payments/)"]
  HTTP --> SEC["Origen/CSRF, Rate Limit y Turnstile"]
  DOMAIN --> SB["Supabase: Auth, PostgreSQL y Storage"]
  PAY --> SB
  PAY --> STRIPE["Stripe"]
  SEC --> CF["Turnstile y Upstash Redis opcional"]
```

| Capa | Ubicación | Responsabilidad |
| --- | --- | --- |
| Presentación | `apps/web/app/`, `apps/web/components/` | Páginas, layouts, formularios, modales, estados de error y UI por dominio. |
| Estado remoto | `apps/web/lib/hooks/`, `apps/web/lib/query/` | Acceso HTTP (`apiFetch`), claves de caché, consultas y mutaciones. |
| API / BFF | `apps/web/app/api/` | Contratos HTTP delgados; valida peticiones, sesión, capacidades y origen. |
| Dominio | `apps/web/lib/backend/` | Reglas de negocio por dominio (`auth`, `configuracion`, `notificaciones`, `personal`, `profesionales`, `reservas`, `servicios`, `sucursales`). |
| Facturación | `apps/web/lib/payments/` | Planes, límites, vigencia, guardas y adaptadores Stripe/manual. |
| Seguridad | `apps/web/lib/security/`, `apps/web/proxy.ts` | Validación de origen tras proxy, rate limit Lua en Redis, Turnstile y proxy de sesión. |
| Persistencia | `apps/web/lib/supabase/`, `supabase/` | Clientes separados (`client.ts`, `server.ts`, `admin.ts`), esquema SQL, RLS y 26 migraciones. |
| Eventos | `apps/web/lib/realtime/` | Canales preparados para cambios y presencia (sin consumidor productivo en MVP). |

**Multiempresa:** `negocios` representa al tenant y se vincula a un propietario mediante `owner_id` (y membresías de equipo en `colaboradores` / `profesionales`). Toda ruta privada verifica sesión, capacidad (`requireNegocioAccess`) y pertenencia del recurso en servidor; todas las tablas aplican RLS y las consultas con `service_role` filtran explícitamente por `negocio_id` / alcance autorizado.

## Patrones de diseño

| Patrón | Evidencia | Aplicación |
| --- | --- | --- |
| **Adapter** | [`PaymentGatewayAdapter`](apps/web/lib/payments/types.ts), [`StripeGatewayAdapter`](apps/web/lib/payments/stripe-adapter.ts), [`ManualGatewayAdapter`](apps/web/lib/payments/manual-adapter.ts) | Contrato común para Stripe y pagos manuales (transferencia/efectivo). |
| **Factory simple y Strategy** | [`getPaymentAdapter()`](apps/web/lib/payments/index.ts) | Selecciona la pasarela y estrategia de Checkout manteniendo una interfaz uniforme. |
| **Singleton por contexto** | [`getAdminClient()`](apps/web/lib/supabase/admin.ts), [`getQueryClient()`](apps/web/lib/query/client.ts) | Reutiliza el cliente administrativo en servidor y el `QueryClient` en navegador (aislado por request en SSR). |
| **Proxy con inicialización diferida** | `adminClient` en [`admin.ts`](apps/web/lib/supabase/admin.ts) | Crea el cliente `service_role` bajo demanda en servidor y bloquea ejecución accidental en navegador. |
| **Observer / publicación-suscripción** | [`citas-channel.ts`](apps/web/lib/realtime/citas-channel.ts), [`layout del negocio`](apps/web/app/%28negocio%29/layout.tsx) | Suscripción de eventos de sucursal (`agendur:branch-change`) y estado del sidebar con `useSyncExternalStore`. |
| **Provider y composición** | [`QueryProvider`](apps/web/components/providers/QueryProvider.tsx), [`ThemeProvider`](apps/web/components/theme/ThemeProvider.tsx) | Estado transversal de caché y tema accesible en el árbol de componentes. |
| **Service Layer por dominio** | [`crear-reserva.ts`](apps/web/lib/backend/reservas/crear-reserva.ts), [`disponibilidad.ts`](apps/web/lib/backend/reservas/disponibilidad.ts), [`citas-negocio.ts`](apps/web/lib/backend/reservas/citas-negocio.ts), [`servicio.ts`](apps/web/lib/backend/sucursales/servicio.ts) | Concentra reglas de negocio en `lib/backend/` dejando delgados los Route Handlers. |
| **Fachada HTTP y errores tipados** | [`apiFetch`](apps/web/lib/query/api-client.ts), [`api-error.ts`](apps/web/lib/utils/api-error.ts) | Centraliza envelopes JSON, validación UUID (`22P02` → `400`), enmascaramiento 5xx y captura Sentry. |
| **Guarda de autorización compartida** | `getAuthenticatedNegocio()` en [`servicios/route.ts`](apps/web/app/api/negocio/servicios/route.ts) | Reutiliza `requireNegocioAccess` por capacidad y alcance multisede. |

## Estructura del proyecto

| Ruta | Contenido |
| --- | --- |
| `apps/web/app/(landing)/` | Landing pública (`/`) y páginas legales (`/legal/terminos`, `/legal/privacidad`). |
| `apps/web/app/(beneficios)/` | Página pública `/beneficios` con su layout dedicado. |
| `apps/web/app/(auth)/` | Páginas `/login` y `/register`. |
| `apps/web/app/(negocio)/` | Panel privado: `/dashboard`, `/onboarding`, `/agendas`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` («Pronto») y `/reportes` («Pronto»), con `loading.tsx` por vista. |
| `apps/web/app/(cliente)/` | Portal público de reservas `/reserva/[negocioSlug]`, con `loading.tsx` y `not-found.tsx`. |
| `apps/web/app/api/` | Route Handlers de `auth`, `cliente`, `negocio` y `webhooks`. |
| `apps/web/app/403/`, `not-found.tsx`, `error.tsx`, `global-error.tsx` | Páginas y límites de error de la aplicación. |
| `apps/web/components/` | Componentes por dominio (`auth`, `beneficios`, `cliente`, `errors`, `landing`, `negocio/<subdominio>`, `providers`, `security`, `theme`, `ui`). |
| `apps/web/lib/` | Dominios `backend/`, `payments/`, `security/`, `supabase/`, `auth/`, `hooks/`, `query/`, `schedules/`, `types/`, `utils/`. |
| `apps/web/tests/` | Suite de pruebas unitarias y de integración controlada con Bun Test. |
| `apps/web/e2e/` | Escenarios Playwright (`booking.pw.ts`, `booking-branches.pw.ts`). |
| `apps/web/proxy.ts` | Convención Proxy de Next.js 16: refresca sesión SSR y protege las 8 rutas del panel. |
| `supabase/migrations/` | 26 migraciones SQL versionadas (`00000000000000_remote_baseline.sql` hasta `20261120120000_wave4_urgent_security_and_schedules.sql`). |
| `supabase/tests/` | Matriz de verificación SQL (`wave3_role_matrix_rollback.sql`). |
| `docs/` | Documento canónico (`BACKEND_SUPABASE.md`), inventario (`INVENTARIO_BACKEND.md`), reglas (`reglas/`), diseño (`diseño/Design-system.md`) y guías (`planes/`). |
| `auditoria/` | Auditoría consolidada, planes de remediación (`PLAN_A`, `PLAN_B`, `PLAN_C`) y actas de ejecución. |
| `AGENTS.md`, `CLAUDE.md`, `SECURITY.MD`, `.env.example` | Gobernanza del monorepo, política de seguridad y plantilla de variables de entorno. |
| `.github/workflows/ci.yml` | Pipeline CI (SCA, typecheck, lint, test, build). |
| `package.json`, `turbo.json`, `bun.lock` | Workspaces, tareas Turborepo y resolución de dependencias. |

Los grupos de rutas entre paréntesis organizan el código en App Router y no forman parte de la URL pública.

## Modelo de datos

La base de datos PostgreSQL cuenta con **16 tablas de aplicación** en `public`, todas con RLS habilitado y 26 migraciones versionadas en `supabase/migrations/`. Detalle completo de relaciones, triggers y restricciones en [Modelo vigente](docs/BACKEND_SUPABASE.md#modelo-vigente).

| Tabla | Función y relaciones principales |
| --- | --- |
| `negocios` | Tenant, propietario (`owner_id` nullable con anonimización al darse de baja), marca, país, zona horaria y configuración de reservas. |
| `perfiles_usuario` | Nombres, apellidos, teléfono y locale asociados a `auth.users`. |
| `consentimientos_usuario` | Documento, versión y aceptación asociados al usuario. |
| `sucursales` | Sedes del negocio con validación de suscripción/cuota vía trigger. |
| `servicios` | Catálogo del negocio con precio, duración y `buffer_minutos`. |
| `profesionales` | Especialistas asociados a sucursales con herencia de horario y trigger de cuota. |
| `profesional_servicios` | Relación muchos a muchos entre profesionales y servicios. |
| `colaboradores` | Membresías de gerente/recepción por negocio y sede. |
| `horarios_sucursal` | Horarios semanales de apertura de cada sucursal. |
| `horarios_profesional` | Horarios semanales de cada profesional. |
| `excepciones_horario_sucursal`, `excepciones_horario_profesional` | Bloques especiales o cierre por fecha. |
| `clientes` | Contacto normalizado y único por negocio. |
| `citas` | Reserva vinculada a cliente, claves de tenant consistentes, snapshots, `hora_fin_buffer`, notas internas y consentimientos. |
| `suscripciones` | Plan, pasarela, periodo, estado y límites del negocio. |
| `stripe_webhook_events` | Ledger de idempotencia del webhook de Stripe, exclusivo de servidor. |

La vista `profesionales_publicos` expone el catálogo sin email ni teléfono utilizando `security_invoker = true`. Los buckets públicos `logos-negocios` y `avatars-profesionales` restringen archivos a `5 MiB` y tipos MIME `image/png`, `image/jpeg`, `image/webp` (`20261120120000`).

Las citas manejan los estados `pendiente_pago`, `confirmada`, `completada`, `cancelada` y `no_asistio`. La restricción GiST `citas_profesional_buffer_excl` impide ocupación solapada del mismo profesional en citas activas contemplando `hora_fin_buffer`.

## Flujo de reservas

1. El visitante abre `/reserva/[negocioSlug]`; `useCatalogo` obtiene negocio, sucursales, servicios y profesionales activos.
2. Selecciona sucursal, servicio, profesional (o cualquier profesional disponible) y fecha; `useDisponibilidad` consulta los horarios libres reales.
3. Introduce sus datos de contacto y acepta el aviso de privacidad y, cuando aplica, la política de cancelación.
4. `useCrearReserva` envía la solicitud a `POST /api/cliente/reservas`. El servidor valida IDs, reglas, suscripción vigente y disponibilidad antes de ejecutar `create_booking_transactional`.
5. Ante concurrencia, PostgreSQL `23P01` se traduce a HTTP `409` (`SLOT_UNAVAILABLE`); la UI limpia el horario elegido y recarga disponibilidad. Al confirmar, muestra confirmación, permite descargar `.ics` e invalida cachés.

## Panel del negocio

| Página | Datos principales | Acciones disponibles |
| --- | --- | --- |
| `/dashboard` | `useAuthMe`, `useCitasNegocio`, `useSuscripcion`, `useSelectedBranchId` | Indicadores filtrados por sede global, gráficas diarias/mensuales, copia del enlace público y acceso al flujo de suscripción. |
| `/agendas` | `useCitasNegocio`, `useSucursales`, `useServicios`, `useCatalogo`, `useAgendaUi` | Cronograma, semana y mes accesibles por teclado, filtro global de sede, panel de detalle con estado y `notas_internas`, y alta manual autenticada (`POST /api/negocio/citas`). |
| `/sucursales` | `useSucursales`, `useServicios`, `useSucursalesMutations` | Gestión de sucursales (crear, editar, horario semanal, pausar/eliminar) y catálogo de servicios (`ModalNuevoServicio` con `servicioToEdit`, pausa/activación y borrado). |
| `/personal` | `useProfesionales`, `useSucursales`, `useServicios`, `usePersonalActions` | Directorio por sucursal/búsqueda, alta/edición/desactivación de profesionales, edición directa de horarios semanales (`onEditHorario`), excepciones por fecha y roles (`PersonalRolesModal`). |
| `/configuracion` | `useConfiguracion`, `useSuscripcion`, `useAuthMe` | Datos del negocio, subida de logotipo (`POST /api/negocio/upload`), políticas de reserva, selector de planes y Customer Portal de Stripe, y baja definitiva de cuenta (`DELETE /api/auth/account`). |
| `/pagos` y `/reportes` | Datos de vista previa simulados | Pantallas protegidas por `proxy.ts`; enlaces deshabilitados en barra lateral con insignia «Pronto» hasta su implementación real post-MVP. |

## Estados de carga, error y confirmación

- Cada ruta del panel y el portal público declara un `loading.tsx` construido con `SkeletonBlock`, `SkeletonText` y `SkeletonCircle` (`globals.css`).
- [`useDelayedSkeleton`](apps/web/lib/hooks/use-delayed-skeleton.ts) aplica un retraso inicial de `200 ms` para evitar parpadeos en cargas rápidas y oculta el skeleton inmediatamente cuando finaliza la carga (sin demora mínima artificial).
- `ProcessingOverlay` acompaña procesos largos (pago, reporte o reserva) con estados de carga, éxito y error respetando `prefers-reduced-motion`.
- `ConfirmDialog` y [`useConfirmDialog`](apps/web/lib/hooks/use-confirm-dialog.ts) centralizan confirmaciones destructivas (cancelar citas, eliminar sucursales/servicios o dar de baja la cuenta).

## Rutas y API

### Rutas de páginas

- **Públicas:** `/`, `/beneficios`, `/login`, `/register`, `/reserva/[negocioSlug]`, `/legal/terminos`, `/legal/privacidad`, `/403`.
- **Protegidas en `apps/web/proxy.ts` (8 rutas del panel):** `/onboarding`, `/dashboard`, `/agendas`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` (vista previa «Pronto») y `/reportes` (vista previa «Pronto»).

### Endpoints HTTP (`apps/web/app/api/`)

| Métodos | Endpoint | Propósito |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Registro de administrador y negocio, consentimientos versionados, rate limit y Turnstile. |
| `POST` | `/api/auth/login` | Inicio de sesión por correo/contraseña y rate limit. |
| `POST` | `/api/auth/logout` | Cierre de sesión SSR, limpieza de cookies y validación de origen. |
| `GET` | `/api/auth/me` | Usuario, perfil, negocio activo, capacidades, negocios disponibles y estado de onboarding. |
| `GET` | `/api/auth/callback` | Intercambio de código PKCE de Supabase Auth y redirección interna validada. |
| `PUT` | `/api/auth/profile` | Actualización de perfil del usuario autenticado (con validación de origen). |
| `POST` | `/api/auth/business` | Selección de negocio activo en cookie `agendur_business` `HttpOnly` (con validación de origen). |
| `DELETE` | `/api/auth/account` | Baja definitiva y anonimización de propietario, cancelación Stripe, validación de origen y rate limit. |
| `GET` | `/api/cliente/catalogo?slug=...` | Catálogo público (negocio, sucursales, servicios y profesionales activos). |
| `GET` | `/api/cliente/disponibilidad` | Horarios disponibles por `sucursalId`, `servicioId`, `fecha` y `profesionalId` opcional. |
| `POST` | `/api/cliente/reservas` | Creación pública de reserva con rate limit, validación de IDs/consentimiento y RPC transaccional. |
| `GET` / `POST` / `PATCH` | `/api/negocio/citas` | Consulta filtrada de citas, alta manual autenticada (`POST`) y cambio de estado o `notas_internas` (`PATCH`). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/negocio/sucursales` | Consulta, alta (E.164 obligatorio), edición/desactivación lógica (`PATCH`) y eliminación de sucursales. |
| `GET` / `PUT` | `/api/negocio/sucursales/horarios` | Consulta y reemplazo transaccional del horario semanal de sucursal. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/negocio/servicios` | Consulta, alta, edición/pausa y eliminación de servicios del catálogo. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/negocio/profesionales` | Consulta, alta con herencia de horario, edición/asignación de servicios y baja de profesionales. |
| `GET` / `PUT` | `/api/negocio/profesionales/horarios` | Consulta y reemplazo transaccional del horario semanal de profesional. |
| `GET` / `POST` / `PATCH` | `/api/negocio/personal` | Directorio unificado y gestión de colaboradores (`manager`, `receptionist`, `professional`) por capacidades `staff:*`. |
| `GET` / `PUT` / `DELETE` | `/api/negocio/horarios-especiales` | Consulta, guardado y borrado de excepciones de horario por sucursal/profesional y fecha. |
| `GET` / `PUT` | `/api/negocio/configuracion` | Consulta y actualización de datos comerciales, marca y políticas del negocio. |
| `GET` / `POST` | `/api/negocio/suscripcion` | Consulta de suscripción/límites e inicio de Checkout Stripe o solicitud manual. |
| `POST` | `/api/negocio/suscripcion/portal` | Creación de sesión del Customer Portal de Stripe. |
| `POST` | `/api/negocio/upload` | Subida autenticada de logos/avatares a Supabase Storage (<= 5 MiB, magic bytes PNG/JPEG/WebP). |
| `POST` | `/api/webhooks/stripe` | Recepción de eventos Stripe con firma criptográfica e idempotencia atómica. |

## Instalación y configuración

### Requisitos

- Git y **Bun `1.4.2`** (declarado en `packageManager` en `package.json` y en `.github/workflows/ci.yml`).
- Proyecto Supabase configurado con las migraciones de `supabase/migrations/` y autenticación por correo.
- Credenciales de Stripe, Cloudflare Turnstile y (opcionalmente) Upstash Redis y Sentry según el entorno.

### 1. Instalar dependencias

```bash
git clone https://github.com/LocalHostDiluk/Agendur.git
cd Agendur
bun install --frozen-lockfile
```

### 2. Preparar la base de datos

La base `Citas` (`dolpnpuycjfppflcqexe`) es el entorno de desarrollo compartido; no se levanta una instancia Supabase local paralela.

- `supabase/migrations/00000000000000_remote_baseline.sql` representa el baseline histórico verificado el 24 de septiembre de 2026 y no debe reaplicarse sobre esa base.
- Las 26 migraciones versionadas en `supabase/migrations/` (hasta `20261120120000_wave4_urgent_security_and_schedules.sql`) son inmutables una vez aplicadas. Consulta precondiciones, respaldo y validación remota en [Operación y verificación](docs/BACKEND_SUPABASE.md#operación-y-verificación).

### 3. Configurar variables de entorno

Copia la plantilla canónica [`.env.example`](.env.example) de la raíz a `apps/web/.env.local` (nunca subas `.env` o `.env.local` al repositorio):

```bash
cp .env.example apps/web/.env.local
```

Variables principales definidas en [`.env.example`](.env.example):

```dotenv
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=tu_supabase_service_role_key

# Registro y versionado legal (aceptan rutas internas o URLs HTTPS)
NEXT_PUBLIC_TERMS_URL=/legal/terminos
NEXT_PUBLIC_PRIVACY_URL=/legal/privacidad
NEXT_PUBLIC_TERMS_VERSION=v1
NEXT_PUBLIC_PRIVACY_VERSION=v1

# Stripe — variables canónicas prioritarias (lib/payments/plans.ts)
STRIPE_SECRET_KEY=tu_stripe_secret_key
STRIPE_WEBHOOK_SECRET=tu_stripe_webhook_secret
STRIPE_PRICE_STARTER_MENSUAL=price_starter_mensual_placeholder
STRIPE_PRICE_STARTER_ANUAL=price_starter_anual_placeholder
STRIPE_PRICE_PRO_MENSUAL=price_pro_mensual_placeholder
STRIPE_PRICE_PRO_ANUAL=price_pro_anual_placeholder
STRIPE_PRICE_BUSINESS_MENSUAL=
STRIPE_PRICE_BUSINESS_ANUAL=
ALLOW_UNVERIFIED_STRIPE_WEBHOOKS=false

# Cloudflare Turnstile (fail-closed en producción)
NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY=
CLOUDFLARE_TURNSTILE_SECRET_KEY=

# Upstash Redis y confianza en cabeceras de proxy (opcional)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
TRUST_CF_HEADERS=false
# TRUST_PROXY_HEADERS=false

# Sentry (opcional; scrubbing PII activo)
NEXT_PUBLIC_SENTRY_DSN=
SENTRY_DSN=
SENTRY_TRACES_SAMPLE_RATE=0.1

# Playwright E2E y script remoto Wave 3 (opcionales)
PLAYWRIGHT_BASE_URL=
PLAYWRIGHT_CHANNEL=
```

Notas clave de configuración:

- **Precios Stripe (`apps/web/lib/payments/plans.ts`):** las variables canónicas `STRIPE_PRICE_STARTER_MENSUAL`, `STRIPE_PRICE_STARTER_ANUAL`, `STRIPE_PRICE_PRO_MENSUAL`, `STRIPE_PRICE_PRO_ANUAL`, `STRIPE_PRICE_BUSINESS_MENSUAL` y `STRIPE_PRICE_BUSINESS_ANUAL` tienen prioridad. Los alias históricos `STRIPE_PRICE_EMPRENDEDOR_*`, `STRIPE_PRICE_PYME_*` y `STRIPE_PRICE_ENTERPRISE_*` se conservan únicamente como fallback legado.
- **Comportamiento fail-closed en producción:**
  - **Turnstile (`lib/security/turnstile.ts`):** las claves de prueba de Cloudflare solo se usan cuando `NODE_ENV` es `development` o `test`. En producción (`NODE_ENV=production`), si falta `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `POST /api/auth/register` falla cerrado con HTTP `503`.
  - **Webhooks Stripe (`lib/payments/stripe-webhooks.ts`):** si falta `STRIPE_WEBHOOK_SECRET` en producción, `POST /api/webhooks/stripe` falla cerrado con HTTP `500` (la bandera local `ALLOW_UNVERIFIED_STRIPE_WEBHOOKS=true` es ignorada cuando `NODE_ENV=production`).
- **Supabase Auth:** configura la URL del sitio y habilita el callback `/api/auth/callback` para cada origen utilizado.
- **Legal en registro:** `POST /api/auth/register` devuelve `503` si faltan URLs legales válidas (`/legal/terminos`, `/legal/privacidad` o URL HTTPS) y `409` si las versiones aceptadas difieren de las configuradas.

### 4. Comandos desde la raíz

Los scripts del `package.json` raíz delegan en el workspace `apps/web` mediante Turborepo (salvo `test:e2e`, que invoca Playwright en `apps/web`):

| Comando | Acción |
| --- | --- |
| `bun run dev` | Inicia el servidor de desarrollo Next.js (`http://localhost:3000`). |
| `bun run typecheck` | Ejecuta `next typegen && tsc --noEmit` con tipado estricto. |
| `bun run lint` | Ejecuta `eslint --max-warnings=0` (cero errores y cero warnings). |
| `bun run test` | Ejecuta la suite de pruebas Bun (`bun test`) en `apps/web`. |
| `bun run test:e2e` | Ejecuta las pruebas E2E Playwright (`bun --cwd apps/web run test:e2e`). |
| `bun run build` | Genera el build de producción Next.js (`turbo.json` desactiva caché de build). |
| `bun run start` | Sirve el build de producción generado previamente. |
| `bun audit --audit-level=high` | Auditoría SCA de dependencias frente a vulnerabilidades altas/críticas (requiere red). |

## Pruebas y calidad

- **Suite controlada (`apps/web/tests/`):** cubre autenticación, identidad, onboarding, baja de cuenta, reservas, disponibilidad, pagos/webhooks, seguridad/CSRF/rate-limit, horarios, hooks y componentes/páginas del panel. Muchas pruebas utilizan mocks locales (`NODE_ENV=test`), por lo que no sustituyen la verificación con proveedores reales en staging.
- **Pruebas E2E (`apps/web/e2e/`):** `booking.pw.ts` y `booking-branches.pw.ts` se ejecutan con `bun run test:e2e` (`playwright.config.ts` usa `chromium`, puerto por defecto `http://127.0.0.1:3107` salvo `PLAYWRIGHT_BASE_URL`, y canal opcional `PLAYWRIGHT_CHANNEL`). Interceptan llamadas de API para validar flujos de interfaz.
- **Verificación remota y SQL:** [verify-wave3-remote.ts](apps/web/scripts/verify-wave3-remote.ts) (opt-in vía `WAVE3_REMOTE_PROJECT`) y [wave3_role_matrix_rollback.sql](supabase/tests/wave3_role_matrix_rollback.sql) permiten validar RLS, herencia de horarios, concurrencia real `201/409` y baja de cuenta contra el entorno remoto controlado. Ver procedimiento en [Operación y verificación](docs/BACKEND_SUPABASE.md#operación-y-verificación).

### Integración continua

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) se ejecuta en cada `push` a `main` y en cada `pull_request` usando **Bun `1.4.2`**:

```bash
bun install --frozen-lockfile
bun audit --audit-level=high
bun run typecheck
bun run lint        # eslint --max-warnings=0
bun run test
bun run build
```

Playwright E2E (`bun run test:e2e`) no forma parte del workflow CI por requerir navegador Chromium instalado.

## Seguridad y operación

Consulta la política formal completa, el canal de reporte privado y los SLA en [SECURITY.MD](SECURITY.MD). Resumen de controles vigentes:

- **Protección de rutas en `apps/web/proxy.ts`:** refresca la sesión SSR y redirige usuarios no autenticados a `/login?redirectTo=...` en las **8 rutas del panel**: `/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` y `/reportes`.
- **Cabeceras de seguridad HTTP (`apps/web/next.config.ts`):** `poweredByHeader: false`, `Content-Security-Policy` (`CSP`), `Permissions-Policy` (`camera=(), microphone=(), geolocation=(), interest-cohort=()`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `Strict-Transport-Security`.
- **Validación de origen CSRF (`apps/web/lib/security/origin.ts`):** `assertTrustedOrigin` y `resolveRequestOrigin` con soporte seguro para proxies TLS cuando `TRUST_PROXY_HEADERS === "true"` o `TRUST_CF_HEADERS === "true"`.
- **Cookies seguras:** `HttpOnly`, `SameSite=Lax`, `path=/` y `Secure` en producción; saneamiento de `next` en `/api/auth/callback` contra Open Redirect.
- **Rate limiting atómico (`apps/web/lib/security/rate-limit.ts`):** script Lua Sliding Window sobre Upstash Redis REST (fallback en memoria local) en auth, reservas públicas y suscripciones, respondiendo `429` con `Retry-After` y `X-RateLimit-*`.
- **Fail-closed en producción:** Cloudflare Turnstile y verificación de firma de webhooks Stripe (`stripe_webhook_events` atómico).
- **RLS, triggers y Storage:** 16 tablas con RLS, sin grants para `anon`, triggers de suscripción/cuota (`20261120120000`), subida de imágenes validada en `POST /api/negocio/upload` (`5 MiB`, magic bytes PNG/JPEG/WebP) y scrubbing PII en Sentry (`sendDefaultPii: false`, `lib/utils/sentry-scrub.ts`).
- **Páginas de error y privacidad:** `/403` declara `robots: { index: false, follow: false }`.

## Limitaciones y próximos pasos

- **Capacidades diferidas fuera del MVP (`OPI-01`):** módulos reales de `/pagos` (Stripe Connect) y `/reportes` (hoy vistas previas «Pronto»), cobro de anticipos en reservas, Google OAuth, integración real con proveedor WhatsApp, directorio `/clientes` y publicación live de `supabase_realtime`.
- **Deuda estructural diferida post-lanzamiento (`OPI-04`):** refactors masivos `MEJ-04` (migración de `<button>`/tablas/modales/fetch), `MEJ-05` (desacople Server/Client en `page.tsx`), `MEJ-06` (reemplazo transversal de hex inline y `focus:outline-*`) y `MEJ-07` (partición de funciones backend > 60 líneas).
- **Validaciones pendientes en staging / entorno vivo:** aplicar y verificar en remoto la migración `20261120120000_wave4_urgent_security_and_schedules.sql`, ejecutar `wave3_role_matrix_rollback.sql`, `verify-wave3-remote.ts` y `bun run test:e2e` en Chromium real, activar *Leaked Password Protection* en Supabase Auth Dashboard, validar entrega en vivo de Stripe/Turnstile/Upstash/Sentry y confirmar datos fiscales definitivos en textos legales si el despliegue comercial lo requiere.

## Contribución y documentación

Antes de proponer cambios, lee [`AGENTS.md`](AGENTS.md) y [`CLAUDE.md`](CLAUDE.md), trabaja en una rama limpia, conserva `bun.lock` y verifica `typecheck`, `lint` (`--max-warnings=0`), `test`, `build` y `git diff --check`.

Documentación normativa y técnica del repositorio:

- [Gobernanza del monorepo (`AGENTS.md`)](AGENTS.md) y [guía para agentes (`CLAUDE.md`)](CLAUDE.md)
- [Reglas de construcción — Frontend](docs/reglas/REGLAS_FRONTEND.md)
- [Reglas de construcción — Backend](docs/reglas/REGLAS_BACKEND.md)
- [Backend y Supabase remoto (documento canónico)](docs/BACKEND_SUPABASE.md)
- [Inventario integral del backend](docs/INVENTARIO_BACKEND.md)
- [Sistema de diseño unificado](docs/dise%C3%B1o/Design-system.md)
- [Reglas de Next.js 16 en `apps/web`](apps/web/AGENTS.md)
- [Política de seguridad (`SECURITY.MD`)](SECURITY.MD)
- [Plantilla de variables de entorno (`.env.example`)](.env.example)
- [Baseline y migraciones Supabase](supabase/migrations/) ([baseline remoto](supabase/migrations/00000000000000_remote_baseline.sql))
- [Manifiesto de la aplicación (`apps/web/package.json`)](apps/web/package.json)

**Licencia:** el repositorio no incluye un archivo `LICENSE`; no se declara una licencia de distribución en este documento.
