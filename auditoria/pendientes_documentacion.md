# Auditoría de Pendientes y Documentación — Agendur

- **Fecha de auditoría:** 2026-11-19 (workspace local en commit `13d6e59`, rama `main`)
- **Alcance:** Documentación (`README.md`, `SECURITY.MD`, `docs/**`, `apps/web/CLAUDE.md`, `apps/web/AGENTS.md`) contrastada en modo solo lectura contra código fuente (`apps/`, `supabase/`) y verificaciones locales sin mutación.
- **Límites de verificación:** No se ejecutaron consultas ni mutaciones contra Supabase remoto, Stripe, Redis, Cloudflare Turnstile ni SMTP; cualquier ítem que dependa de estado vivo remoto/dashboard se marca como **`estado desconocido`**.

---

## 1. Línea base verificada y escaneo de marcadores en código

### 1.1 Comprobaciones locales ejecutadas (solo lectura)
- `bun --version`: **`1.4.2`** (discrepa con `1.3.14` declarado en `package.json:18` y `.github/workflows/ci.yml:15`).
- `bun test` (en `apps/web`): **445 aprobadas, 0 fallos, 2,190 `expect()` en 47 archivos** (`QA-01` resuelto; `tests/agendas.test.tsx:10-12` usa `getBusinessToday`).
- `bun --bun ./node_modules/eslint/bin/eslint.js .` (en `apps/web`): **0 errores, 5 warnings** (`QA-02` resuelto; `LandingLanguageContext.tsx` usa `useSyncExternalStore`). Warnings observados: `components/ui/Modal.tsx:36`, `lib/hooks/use-personal-mutations.ts:72`, `lib/hooks/use-shell-actions.ts:47`, `tests/dashboard-visual-alignment.test.tsx:15`, `tests/profesionales-api.test.ts:105`.
- `bun --bun ./node_modules/typescript/bin/tsc --noEmit --incremental false` (en `apps/web`): **0 errores** (`INF-01` resuelto).
- Límites de líneas (`REGLAS_FRONTEND.md` §1, `GUIA_REFACTOR_FRONTEND.md` §0, `REGLAS_BACKEND.md` §1):
  - `page.tsx`, `layout.tsx`, `loading.tsx` > 100 líneas: **0 archivos**.
  - Componentes `.tsx` (excl. `components/ui/**`) > 150 líneas: **0 archivos**.
  - Hooks y utilidades `.ts` (`lib/hooks/`, `lib/utils/`) > 100 líneas: **0 archivos**.
  - Rutas `app/api/**/route.ts` > 150 líneas: **0 archivos** (máxima: `horarios-especiales/route.ts` con 130 líneas).
  - Módulos backend > 250 líneas: **1 archivo** (`apps/web/lib/backend/sucursales/servicio.ts`, 253 líneas — excepción explícita documentada en `REGLAS_BACKEND.md:34-38`).
- `git status --short`: árbol limpio.

### 1.2 Marcadores en código fuente (`apps/`, `supabase/`)
- **`TODO` / `FIXME` / `HACK` / `XXX`**: **0 ocurrencias**.
- **`@ts-ignore` / `@ts-expect-error`**: **0 ocurrencias**.
- **`eslint-disable`**: **10 ocurrencias**:
  - 4 en tests (`@typescript-eslint/no-explicit-any` en cabecera de `tests/auth.test.ts:1`, `tests/shell-navigation.test.tsx:1`, `tests/profesionales-api.test.ts:1`, `tests/personal-api.test.ts:1`).
  - 6 en componentes UI (`react-hooks/set-state-in-effect` en `components/ui/icon-cloud.tsx:56,147`; `@next/next/no-img-element` en `ConfiguracionTabNegocio.tsx:39`, `ColaboradorModalEditExtras.tsx:26`, `BookingMobileHeader.tsx:13`, `BookingSummarySidebar.tsx:30`).
- **`console.log` / `console.debug` / `console.info`**: **4 ocurrencias en código no-test**:
  - 1 en producción (`apps/web/lib/backend/notificaciones/whatsapp-service.ts:14`, stub intencional de WhatsApp).
  - 3 en script operativo (`apps/web/scripts/verify-wave3-remote.ts:311,412,418`).
- **Funciones stub / mock / código de pruebas expuesto**:
  - `enviarNotificacionWhatsApp` (`lib/backend/notificaciones/whatsapp-service.ts:11-21`).
  - `TRANSACCIONES_MOCK` (`lib/utils/pagos-mock.ts`) consumido por `use-pagos-filters.ts` y `/pagos`.
  - Datos estáticos hardcoded (`lib/utils/reportes-data.ts`) consumidos por `/reportes`.
  - Canales Realtime sin consumidores (`lib/realtime/citas-channel.ts`, `presence-channel.ts`).
  - Páginas borrador/referencia (`apps/web/app/(beneificios)/beneficios/page.tsx:1`, `apps/web/app/(beneificios)/cards/page.tsx:1`) con comentario `// archivo de cards como referencia base de dj, mañana le continuo`.

---

## 2. Matriz de contraste de bugs y backlogs documentados

### 2.1 `docs/BUGS.MD`
| Bug | Resumen | Estado verificado | Evidencia |
|---|---|---|---|
| Bug 1 | Rename `BenifitCard.tsx` → `BenefitCard.tsx` | **Resuelto** | `apps/web/components/beneficios/BenefitCard.tsx`, `index.ts:5`, `BenefitsGrid.tsx:12` |
| Bug 2 | `t.benefits.card` → `t.benefits.cards` | **Resuelto** | `apps/web/components/beneficios/BenefitsGrid.tsx:24` |
| Bug 3 | Bloque `es.benefits` faltante/placeholder | **Resuelto** | `apps/web/lib/landing-i18n.ts:99-136` |
| Bug 4 | `en.nav.benefits` en minúscula | **Resuelto** | `apps/web/lib/landing-i18n.ts:329` (`"Benefits"`) |
| Bug 5 | `'${shape}'` literal en clase | **Resuelto** | `apps/web/components/beneficios/BenefitCard.tsx:23` |
| Bug 6 | Import `Icon` sin uso + comentarios `//DJ say:` | **A medias** | Import corregido (`BenefitCard.tsx:1`), pero persisten comentarios `//DJ say:` en `components/beneficios/index.ts:1-3` (ver `DOC-27`) |

### 2.2 `README.md` (tablas históricas `Mejoras prioritarias del sistema`)
| ID | Estado verificado | Detalle clave |
|---|---|---|
| `DS-01`..`DS-05` | **`estado desconocido`** (remoto) / cubierto en SQL local | 25 migraciones presentes en `supabase/migrations/` hasta `20261002031613`; estado vivo de Supabase y leaked password protection no comprobado sin acceso remoto. |
| `DS-06` | **Resuelto en BD/tipos; inconcluso en API/UI** | Columnas `citas.notas_internas` (`00000000000000_remote_baseline.sql:275`) y `profesionales.cargo` (`:176`) existen, pero `notas_internas` no se lee ni guarda en API/drawer (`DOC-04`). |
| `BE-01` (`PAY-04`) | **Abierto** | `stripe-webhooks.ts:28-37` omite webhook sin `STRIPE_WEBHOOK_SECRET` y responde `200` (`DOC-01`). |
| `BE-02` (`PAY-02`) | **Abierto** | `stripe-webhooks.ts:49-73` hace `SELECT` → efecto → `INSERT` no atómico (`DOC-02`). |
| `BE-03` | **Abierto** | `citas-negocio.ts:112-136` ignora `notas` y exige `nuevoEstado` (`DOC-04`). |
| `BE-04` | **Abierto** | `cita-manual-helpers.ts:32-59` mantiene fallback a `negocioId` / UUID nulo, franjas fijas y omite `aceptaPoliticaCancelacion` (`DOC-07`). |
| `BE-05` (`SEC-02`) | **Abierto** | `rate-limit.ts:44-106` confía cabeceras IP sin política ingress; Redis pipeline no atómico; `/api/cliente/catalogo` y `/disponibilidad` sin límite (`DOC-09`). |
| `BE-06` | **Abierto** | `getSucursalesByNegocio` sigue exportado sin uso productivo (`sucursales/servicio.ts:13`); WhatsApp sigue simulado (`whatsapp-service.ts:14`) (`DOC-17`, `DOC-23`). |
| `OP-01` (README) | **A medias** | CRUD `/api/negocio/profesionales` existe, pero `use-personal-mutations.ts:72-78` oculta errores de `DELETE` como éxito (`DOC-12`) y `use-modal-colaborador-create.ts:58` envía horario ignorado (`DOC-24`). |
| `OP-02` (README) | **A medias** | Matriz lee `horarios` de BD y edita excepciones (`HorariosEspecialesPanel`), pero `horarios` semanales de sucursal y profesional tienen 0 UI conectada (`DOC-13`). |
| `OP-03` (README) | **Abierto** | `/api/negocio/sucursales` no tiene `PATCH` ni UI de edición/desactivación (`DOC-14`). |
| `OP-04` (README) | **Abierto** | No existe `ModalEditarServicio` ni botón de edición de servicios en UI (`DOC-14`). |
| `FE-01` | **Abierto** | `proxy.ts:69-73` solo protege `/dashboard`, `/agendas`, `/onboarding`, `/sucursales`; omite `/personal`, `/configuracion`, `/pagos`, `/reportes` (`DOC-05`). |
| `FE-02` | **Abierto** | `use-cita-drawer-state.ts:27,46-58` lee `notas_cliente` y envía `{ notas }` a endpoint que lo rechaza (`DOC-04`). |
| `FE-03` | **Abierto** | Búsqueda (`HeaderSearchOverlay`), campana (`HeaderNotifications`) y `SidebarBranchSelector` siguen sin efecto real en consultas (`DOC-16`). |
| `FE-04` | **Abierto** | `ConfiguracionTabHorarios.tsx:44-50` sigue permitiendo activar cobro de anticipo en línea inexistente (`DOC-06`). |
| `FE-05` | **Abierto** | `lib/realtime/citas-channel.ts` y `presence-channel.ts` sin consumidores productivos (`DOC-23`). |
| `FE-06` | **Abierto** | `use-disponibilidad.ts` consulta día a día; `BookingStepFecha.tsx` no pasa `hasAvailability` (`DOC-21`). |
| `QA-01` | **Resuelto** | 445/445 tests pasan (`agendas.test.tsx:10-12` usa `getBusinessToday`). |
| `QA-02` | **Resuelto** | `LandingLanguageContext.tsx:26-40` usa `useSyncExternalStore`; `eslint` 0 errores. |
| `QA-03` | **A medias** | `tsc --noEmit` pasa con 0 errores, pero `bun --version` (`1.4.2`) no coincide con `1.3.14` de `package.json`/`ci.yml` (`DOC-29`). |
| `QA-04` | **Abierto** | `/legal/terminos` y `/legal/privacidad` siguen marcados como `Versión Preliminar v1.0` con 6 `<PendingField>` (`DOC-10`). |
| `QA-05` | **Abierto** | No existe `.env.example` (`DOC-25`). |
| `QA-06` | **Abierto** | `README.md` y otros docs contienen rutas, endpoints, estados de módulos y enlaces desactualizados o rotos (`DOC-22`). |

### 2.3 `docs/INVENTARIO_BACKEND.md` (backlog funcional `I-*`, `OP-*`, `PAY-*`, `SEC-*`, `INF-*`)
| ID | Estado | Evidencia en código actual | Hallazgo |
|---|---|---|---|
| `I-01` | **Abierto** | `logout/route.ts:26-30`, `callback/route.ts:20-27` no limpian cookie `agendur_business` | `DOC-11` |
| `I-02` | **Abierto** | `use-auth-me.ts:5-19` vs `app/api/auth/me/route.ts:106-129` (sin `createdAt`, `rol`) | `DOC-19` |
| `I-03` | **Abierto** | `eliminar-cuenta.ts:69-89` cancela Stripe antes de `signOut`/desactivación sin recuperación | `DOC-11` |
| `OP-01` | **Abierto** | `crear-profesional.ts:197-220` loggea fallo M:N y devuelve 201 con `cleanServiciosIds` | `DOC-12` |
| `OP-02` | **Abierto** | `actualizar-profesional.ts:199-214`, `asignar-servicios.ts:24-44` borran antes de insertar | `DOC-12` |
| `OP-03` | **Abierto** | `lib/schedules/special.ts:16-19` `toISOString()` sin validar fecha lanza `RangeError` (500) | `DOC-18` |
| `OP-04` | **Abierto** | `catalogo/route.ts:38-79` y `consultar-profesionales.ts:4-12` silencian errores como `[]` | `DOC-18` |
| `OP-05` | **Resuelto** | `citas-negocio.ts:116` ya valida `body && typeof body === "object"` (falta test explícito `null`) | — |
| `OP-06` | **Abierto** (local) / **`estado desconocido`** (concurrencia DB) | `sucursales/servicio.ts:76-115`, `crear-profesional.ts:104-179`, `actualizar-profesional.ts:162-206`, `agregar-personal.ts:80-119` | `DOC-18` |
| `OP-07` | **Abierto** | `agregar-personal.ts:132-139` no verifica error al borrar profesional en compensación | `DOC-12` |
| `PAY-01` | **Abierto** | `stripe-webhooks.ts:162-214` no valida filas afectadas en `updated`/`deleted`/`payment_failed` | `DOC-02` |
| `PAY-02` | **Abierto** | `stripe-webhooks.ts:49-73` idempotencia no atómica | `DOC-02` |
| `PAY-03` | **Abierto** | `stripe-webhooks.ts:104-139` fuerza `active` sin revisar `payment_status`/`sub.status` | `DOC-02` |
| `PAY-04` | **Abierto** | `stripe-webhooks.ts:28-37` omite firma faltante con 200 en cualquier entorno | `DOC-01` |
| `PAY-05` | **Abierto** | `payments/index.ts:74-90`, `portal/route.ts:17-32`, `suscripcion-negocio.ts:36-44` ocultan errores DB | `DOC-18` |
| `SEC-01` | **Abierto** | `turnstile.ts:25-26` y `TurnstileWidget.tsx:46-48` usan clave de prueba en cualquier `NODE_ENV` | `DOC-03` |
| `SEC-02` | **Abierto** | `rate-limit.ts:44-106` mezcla IP en clave negocio, pipeline Redis no atómico | `DOC-09` |
| `INF-01` | **Resuelto** | `ConfiguracionView.tsx` y `PersonalView.tsx` extraídos; `tsc --noEmit` en 0 | — |
| `INF-02` | **Abierto** (SQL) / **`estado desconocido`** (config bucket remoto) | Buckets sin `file_size_limit`/`allowed_mime_types` en migraciones; validación solo en `ImageUploadButton.tsx:9-15` | `DOC-15` |
| `INF-03` | **`estado desconocido`** | Protección de contraseñas filtradas requiere Dashboard Auth de Supabase | `DOC-15` |

### 2.4 `docs/diseño/Design-system.md` §13 (`Mejoras pendientes`)
- P0 contraste y P1 retrasos artificiales / pulido CSS nativo: **Completados** (`globals.css`, `use-delayed-skeleton.ts`, `ProcessingOverlay.tsx`).
- Pendientes aún abiertos en código: aislamiento de tema claro/papel en portal frente a `.dark`, recuperación ante envío incierto de reserva, alineación de skeletons (`agendas/loading.tsx`, `PortalSkeletons.tsx`), revisión móvil 320px/teclado, acento configurable en portal, dosificación de prueba social en landing (`DOC-21`, `DOC-20`).

---

## 3. Hallazgos detallados

### `DOC-01` — Webhook de Stripe acepta eventos sin verificar cuando falta `STRIPE_WEBHOOK_SECRET`
- **ID preliminar**: `DOC-01`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Si `STRIPE_WEBHOOK_SECRET` no está definido (incluyendo producción), `processStripeWebhookEvent` omite la verificación criptográfica y devuelve `{ received: true, handled: false }`, haciendo que `POST /api/webhooks/stripe` responda HTTP `200` y descarte eventos reales de facturación (`BE-01` / `PAY-04`).
- **Archivos involucrados**:
  - `docs/INVENTARIO_BACKEND.md:596` (`PAY-04`)
  - `README.md:40` (`BE-01`)
  - `apps/web/lib/payments/stripe-webhooks.ts:28-37`
  - `apps/web/app/api/webhooks/stripe/route.ts:24-30`
- **Evidencia de verificación**: Lectura directa de `stripe-webhooks.ts:28-37`: no existe comprobación de `NODE_ENV` ni lanzamiento de error 5xx de configuración.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-02` — Idempotencia no atómica, activación sin verificar pago y silenciamiento de 0 filas en webhooks Stripe
- **ID preliminar**: `DOC-02`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Persisten tres fallos abiertos en el procesamiento de webhooks de Stripe: (1) `PAY-02`/`BE-02`: `SELECT` previo y `INSERT` posterior al efecto permiten ejecución concurrente doble antes de colisionar en `stripe_webhook_events`; (2) `PAY-03`: `checkout.session.completed` marca `estado: "active"` sin validar `session.payment_status` ni `sub.status` y continúa aunque falle `stripe.subscriptions.retrieve`; (3) `PAY-01`: `customer.subscription.updated`, `deleted` e `invoice.payment_failed` no validan filas afectadas y registran el evento como `handled: true` aunque no exista fila local.
- **Archivos involucrados**:
  - `docs/INVENTARIO_BACKEND.md:593-595` (`PAY-01`, `PAY-02`, `PAY-03`)
  - `README.md:41` (`BE-02`)
  - `apps/web/lib/payments/stripe-webhooks.ts:49-73,91-151,162-214`
- **Evidencia de verificación**: Lectura directa de `stripe-webhooks.ts:49-214`.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-03` — Turnstile usa claves dummy de prueba en producción si faltan variables de entorno
- **ID preliminar**: `DOC-03`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Tanto el verificador servidor (`verifyTurnstileToken`) como el widget cliente (`TurnstileWidget`) hacen fallback incondicional a `TURNSTILE_TEST_SECRET_KEY` / `TURNSTILE_TEST_SITE_KEY` sin restringirlo a desarrollo/test (`SEC-01`). En producción sin variables configuradas, la protección anti-bots acepta siempre tokens de prueba.
- **Archivos involucrados**:
  - `README.md:401`
  - `docs/INVENTARIO_BACKEND.md:597` (`SEC-01`)
  - `apps/web/lib/security/turnstile.ts:17-27`
  - `apps/web/components/security/TurnstileWidget.tsx:46-48`
- **Evidencia de verificación**: Lectura de `turnstile.ts:25-26` y `TurnstileWidget.tsx:46-48`; no existe guardia por `NODE_ENV`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-04` — Guardado de notas internas en `CitaDetailDrawer` roto de extremo a extremo
- **ID preliminar**: `DOC-04`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: La columna `citas.notas_internas` ya existe en esquema (`DS-06`), pero `useCitaDrawerState` inicializa el campo desde `cita.notas_cliente` y al guardar envía `{ citaId, notas }` a `PATCH /api/negocio/citas`. El backend (`actualizarEstadoCitaNegocio`) ignora `notas`, exige `nuevoEstado` y rechaza la petición con HTTP `400 INVALID_ESTADO` (`BE-03`/`FE-02`).
- **Archivos involucrados**:
  - `README.md:32,42,63` (`DS-06`, `BE-03`, `FE-02`)
  - `supabase/migrations/00000000000000_remote_baseline.sql:275`
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:27,46-58`
  - `apps/web/lib/hooks/use-negocio-citas.ts:36-53`
  - `apps/web/lib/backend/reservas/citas-negocio.ts:112-136`
  - `apps/web/components/negocio/modales/CitaDetailTicketSection.tsx:89-118`
- **Evidencia de verificación**: Lectura de ambos extremos: `use-cita-drawer-state.ts:50` envía `{ citaId, notas }`; `citas-negocio.ts:117-136` exige `nuevoEstado` dentro de `ESTADOS_PATCH_PERMITIDOS`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-05` — `proxy.ts` omite protección de redirección para `/personal`, `/configuracion`, `/pagos` y `/reportes`
- **ID preliminar**: `DOC-05`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El proxy de sesión protege por redirección únicamente `/dashboard`, `/agendas`, `/onboarding` y `/sucursales` (`FE-01`), dejando accesibles sin redirección previa `/personal`, `/configuracion`, `/pagos` y `/reportes`. Aunque las APIs validan sesión, usuarios anónimos descargan y renderizan el shell de esas pantallas.
- **Archivos involucrados**:
  - `README.md:62,483,496` (`FE-01`)
  - `docs/INVENTARIO_BACKEND.md:419,500`
  - `apps/web/proxy.ts:69-73`
- **Evidencia de verificación**: Lectura directa de `proxy.ts:69-73`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-06` — Módulos `/pagos` y `/reportes` habilitados en navegación con datos mock y sin conexión a suscripciones; configuración promete anticipos en línea
- **ID preliminar**: `DOC-06`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Contrario al `README.md` (que indica que «Pagos y facturación» y «Reportes» están deshabilitados como «Pronto»), `shell-navigation.ts` y `MobileNavigation` los muestran activos con badge `"Nuevo"`. `/pagos` renderiza `TRANSACCIONES_MOCK`, KPIs estáticos (`$48,250.00 MXN`) y un badge `"Stripe Connect Activo"` inexistente; `/reportes` muestra KPIs hardcoded (`78.4%`, `142`, `$420.00 MXN`) y gráficas estáticas sin siquiera banner de simulación y con filtros (`rangoRapido`, `sucursalSeleccionada`) desconectados. Además, `DashboardSubscriptionCard` enlaza `"Mejorar plan o gestionar"` a `/pagos` en lugar de flujo de suscripción (`POST /api/negocio/suscripcion` carece de UI), y `ConfiguracionTabHorarios` sigue permitiendo activar `"Exigir anticipo obligatorio en el portal público"` (`FE-04`) aunque no hay cobro de citas.
- **Archivos involucrados**:
  - `README.md:65,129,268,497,501` (`FE-04`)
  - `apps/web/lib/utils/shell-navigation.ts:54-66`
  - `apps/web/components/negocio/shell/MobileNavigation.tsx:48-58`
  - `apps/web/app/(negocio)/pagos/page.tsx`, `lib/utils/pagos-mock.ts`, `lib/hooks/use-pagos-filters.ts`, `components/negocio/pagos/PagosKpiGrid.tsx:10-77`, `PagosHeaderBanner.tsx:34-56`
  - `apps/web/app/(negocio)/reportes/page.tsx`, `lib/utils/reportes-data.ts`, `lib/hooks/use-reportes-filters.ts`, `components/negocio/reportes/ReportesKpiGrid.tsx:8-75`
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:81`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:44-50`
- **Evidencia de verificación**: Lectura de componentes, hooks y grep de callers de `/api/negocio/suscripcion` (solo `GET` en `use-negocio-queries.ts:25` y `POST .../portal` en `use-configuracion-portal.ts:29`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### `DOC-07` — Alta manual de citas sin selector de profesional, con horarios fijos, sin política de cancelación y fallback inválido
- **ID preliminar**: `DOC-07`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: `ModalNuevaCitaManual` sigue consumiendo el endpoint público `POST /api/cliente/reservas`, muestra un catálogo fijo de `FRANJAS_HORARIAS` en lugar de disponibilidad real, no permite elegir profesional, envía `aceptaPrivacidad: true` sin `aceptaPoliticaCancelacion` (provocando `400 CANCELLATION_CONSENT_REQUIRED` en negocios con política) y `resolveProfesionalId` conserva el fallback a `negocioId` o `"00000000-0000-0000-0000-000000000000"` (`BE-04`, `README:280`).
- **Archivos involucrados**:
  - `README.md:43,280,498` (`BE-04`)
  - `docs/INVENTARIO_BACKEND.md:430`
  - `apps/web/lib/hooks/use-cita-manual-form.ts:68-78`
  - `apps/web/lib/utils/cita-manual-helpers.ts:3-8,32-59`
  - `apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx:115-135`
- **Evidencia de verificación**: Lectura directa de los tres módulos frontend.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-08` — Botón falso `"Continuar con Google"` en Login y campos de Configuración que no persisten
- **ID preliminar**: `DOC-08`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: (1) `login/page.tsx` renderiza un botón `"Continuar con Google"` sin manejador `onClick` ni flujo OAuth, contraviniendo `Design-system.md` §6 (*"No mostrar proveedores que no funcionan"*). (2) En `use-configuracion-form.ts`, `anticipacionMinima`, `anticipacionMaxima`, `plantillaWhatsApp` y `plantillaSMS` son estado local que no se envía ni guarda en `PUT /api/negocio/configuracion`, por lo que se pierden al recargar. (3) `ConfiguracionTabUsuarios` tiene `"Invitar usuario"` deshabilitado, muestra una fila ficticia `"Gerente de Operaciones / gerencia@negocio.com"` cuando no hay profesionales y no consume `/api/negocio/personal`.
- **Archivos involucrados**:
  - `docs/diseño/Design-system.md:279`
  - `apps/web/app/(auth)/login/page.tsx:42-53`
  - `apps/web/lib/hooks/use-configuracion-form.ts:33-43,68-80`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:113-147`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabRecordatorios.tsx:22-138`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx:30-36,103-121`
- **Evidencia de verificación**: Lectura de los componentes y comparación con `lib/backend/configuracion/configuracion.ts:69-160`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-09` — Rate limiting vulnerable a spoofing de cabeceras, sin atomicidad en Redis y ausente en catálogo/disponibilidad
- **ID preliminar**: `DOC-09`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: `getClientIp` confía incondicionalmente en `cf-connecting-ip`, `x-real-ip` y `x-forwarded-for`; `checkRateLimit` mezcla la IP en la clave de negocio (`negocio:checkout:${negocio.id}`), ejecuta `ZCARD` + `ZADD` de forma no atómica (insertando incluso cuando se supera el límite) y cae a memoria local por proceso. Además, `/api/cliente/catalogo` y `/api/cliente/disponibilidad` siguen sin rate limit (`BE-05`, `SEC-02`).
- **Archivos involucrados**:
  - `README.md:44` (`BE-05`)
  - `docs/INVENTARIO_BACKEND.md:600` (`SEC-02`)
  - `apps/web/lib/security/rate-limit.ts:44-106`
  - `apps/web/app/api/cliente/catalogo/route.ts:10-106`
  - `apps/web/app/api/cliente/disponibilidad/route.ts:10-54`
- **Evidencia de verificación**: Lectura directa de `rate-limit.ts` y de ambas rutas públicas.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-10` — Documentos legales en borrador (`Versión Preliminar v1.0`), con 6 campos pendientes y URLs por defecto rotas en backend
- **ID preliminar**: `DOC-10`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Las páginas legales están publicadas en `/legal/terminos` y `/legal/privacidad` con `robots: { index: false, follow: false }`, cabecera `Versión Preliminar v1.0 · Septiembre 2026` y 6 bloques `<PendingField>` (razón social, RFC, domicilio fiscal, política CFDI/reembolsos, SLA, fuero y plazo de bloqueo/supresión). Además, `validar-registro.ts` (y el `README.md`) usan como fallback `/terminos` y `/privacidad`, rutas que no existen en Next.js (`QA-04`), y los textos legales describen WhatsApp, cobro de anticipos y Realtime como activos cuando no lo están.
- **Archivos involucrados**:
  - `README.md:76,292,371-372,399,503` (`QA-04`)
  - `apps/web/app/(landing)/legal/terminos/page.tsx:10`, `privacidad/page.tsx:15`
  - `apps/web/components/landing/LegalDraftShell.tsx:23,111-116`
  - `apps/web/components/landing/LegalTermsServiceAndPlans.tsx:21,47,75-86`
  - `apps/web/components/landing/LegalTermsConductAndLaw.tsx:91,115`
  - `apps/web/components/landing/LegalPrivacyIntroAndRoles.tsx:56`
  - `apps/web/components/landing/LegalPrivacyArcoAndSecurity.tsx:64`
  - `apps/web/lib/backend/auth/validar-registro.ts:142-145`
- **Evidencia de verificación**: Lectura de páginas/componentes legales y búsqueda de rutas en `apps/web/app/`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-11` — Selección `agendur_business` persiste tras `logout`/`callback` y eliminación de cuenta sin recuperación ante fallo parcial
- **ID preliminar**: `DOC-11`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: `POST /api/auth/logout` solo borra cookies `sb-*`, `*auth*` o `*token*` y `GET /api/auth/callback` no limpia `agendur_business`, lo que puede bloquear con HTTP `403 BUSINESS_ACCESS_DENIED` al siguiente usuario que inicie sesión vía PKCE (`I-01`). Por su parte, `eliminarCuentaPropietario` cancela suscripciones Stripe en bucle antes de `signOut` y la RPC de baja, sin estrategia de recuperación si falla una segunda cancelación o el paso posterior (`I-03`).
- **Archivos involucrados**:
  - `docs/INVENTARIO_BACKEND.md:376-393` (`I-01`, `I-03`)
  - `apps/web/app/api/auth/logout/route.ts:25-41`
  - `apps/web/app/api/auth/callback/route.ts:20-27`
  - `apps/web/lib/backend/auth/eliminar-cuenta.ts:69-89`
- **Evidencia de verificación**: Lectura directa de los 3 archivos.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-12` — Fallos de integridad y compensación en alta/edición/baja de profesionales y personal
- **ID preliminar**: `DOC-12`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Cuatro defectos confirmados en operaciones de personal: (1) `usePersonalMutations.handleEliminarColaborador` traga excepciones en el `catch` y muestra `"Colaborador eliminado"` aunque falle `DELETE /api/negocio/profesionales`; (2) `crearProfesional` loggea el error de `profesional_servicios.insert` pero devuelve `201` reportando todos los `cleanServiciosIds` (`OP-01`); (3) `actualizarProfesional` + `asignarServiciosProfesional` borra las asignaciones previas antes de insertar las nuevas sin transacción (`OP-02`); (4) `agregarPersonal` borra el profesional en compensación sin revisar el error del `delete` (`OP-07`).
- **Archivos involucrados**:
  - `docs/INVENTARIO_BACKEND.md:404-410` (`OP-01`, `OP-02`, `OP-07`)
  - `apps/web/lib/hooks/use-personal-mutations.ts:63-78`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:197-220`
  - `apps/web/lib/backend/profesionales/actualizar-profesional.ts:199-214`
  - `apps/web/lib/backend/profesionales/asignar-servicios.ts:24-44`
  - `apps/web/lib/backend/personal/agregar-personal.ts:132-139`
- **Evidencia de verificación**: Lectura directa de todos los archivos involucrados; ESLint incluso advierte `use-personal-mutations.ts:72` (`'err' is defined but never used`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-13` — Endpoints de horarios semanales y de directorio `/api/negocio/personal` sin ningún consumidor frontend
- **ID preliminar**: `DOC-13`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Aunque existen y tienen pruebas unitarias, `GET/PUT /api/negocio/sucursales/horarios`, `GET/PUT /api/negocio/profesionales/horarios` y `GET/POST/PATCH /api/negocio/personal` tienen **0 consumidores en frontend**. La pantalla `/personal` solo muestra horarios en modo lectura (`PersonalHorarioRow`) y únicamente permite editar excepciones puntuales por fecha (`HorariosEspecialesPanel`), dejando incompleta la parte semanal de `OP-02` (README) y la gestión de colaboradores (`manager`/`receptionist`).
- **Archivos involucrados**:
  - `README.md:52` (`OP-02`)
  - `docs/INVENTARIO_BACKEND.md:317,320-321`
  - `apps/web/app/api/negocio/sucursales/horarios/route.ts`
  - `apps/web/app/api/negocio/profesionales/horarios/route.ts`
  - `apps/web/app/api/negocio/personal/route.ts`
  - `apps/web/components/negocio/personal/PersonalHorarios.tsx`, `PersonalHorarioRow.tsx`
- **Evidencia de verificación**: `grep` sobre `apps/web/app`, `components` y `lib` arrojó 0 referencias fuera de rutas y pruebas.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### `DOC-14` — CRUD incompleto de Sucursales (sin edición/desactivación) y Servicios (sin edición en UI)
- **ID preliminar**: `DOC-14`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: (1) `/api/negocio/sucursales` solo implementa `GET`, `POST` y `DELETE` físico; falta `PATCH` para editar datos o archivar lógicamente (`activa=false`) (`OP-03` README). (2) `/api/negocio/servicios` sí implementa `PATCH` de todos los campos, pero la UI (`SucursalesServiceRow.tsx`) solo ofrece `Pausar`/`Activar` y `Eliminar` físico; no existe modal ni acción de edición (`OP-04` README).
- **Archivos involucrados**:
  - `README.md:53-54` (`OP-03`, `OP-04`)
  - `apps/web/app/api/negocio/sucursales/route.ts:6-58`
  - `apps/web/components/negocio/sucursales/SucursalesBranchRow.tsx:78-103`
  - `apps/web/components/negocio/sucursales/SucursalesServiceRow.tsx:63-91`
  - `apps/web/components/negocio/sucursales/SucursalesModals.tsx:16-38`
- **Evidencia de verificación**: Lectura de archivos y listado completo de `components/negocio/modales/` (sin modal de edición de servicio ni sucursal).
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-15` — Estado remoto de Supabase, protección de contraseñas filtradas (`INF-03`) y límites de buckets Storage (`INF-02`)
- **ID preliminar**: `DOC-15`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En migraciones locales, los buckets públicos `logos-negocios` y `avatars-profesionales` carecen de `file_size_limit` y `allowed_mime_types` en SQL (la validación vive solo en el cliente `ImageUploadButton.tsx:9-15`, `INF-02`). Asimismo, `README.md:13` y `BACKEND_SUPABASE.md:485-486` documentan como pendiente manual habilitar *Leaked Password Protection* en el Dashboard de Supabase (`INF-03`). La verificación efectiva actual en el proyecto remoto `Citas` (`dolpnpuycjfppflcqexe`) de las 25 migraciones, RLS, advisors y límites reales de Storage es **`estado desconocido`** en esta auditoría solo-lectura local.
- **Archivos involucrados**:
  - `README.md:13,27-31,502` (`DS-01`..`DS-05`)
  - `docs/BACKEND_SUPABASE.md:481-488`
  - `docs/INVENTARIO_BACKEND.md:570-585,598,601` (`INF-02`, `INF-03`)
  - `apps/web/components/negocio/ImageUploadButton.tsx:9-15`
  - `supabase/migrations/00000000000000_remote_baseline.sql`
- **Evidencia de verificación**: Confirmado en código/SQL local; remoto no consultado por restricción de alcance solo lectura.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `estado desconocido`

---

### `DOC-16` — Controles simulados en el shell (`Header` y `Sidebar`): búsqueda, campana y selector global de sucursal
- **ID preliminar**: `DOC-16`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Persiste abierto `FE-03`: (1) `Header` incluye buscador `⌘K`/`Ctrl K` (`HeaderSearchOverlay`) que solo actualiza `searchQuery` local sin buscar citas, clientes ni servicios; (2) `HeaderNotifications` muestra punto naranja `--flame` y al abrir dice estáticamente `"Todo al día"` sin fuente de datos; (3) `SidebarBranchSelector` persiste `agendur_selected_sucursal_id` en `localStorage` y dispara el evento `agendur:branch-change`, pero ninguna pantalla, hook ni consulta del panel consume esa selección.
- **Archivos involucrados**:
  - `README.md:64` (`FE-03`)
  - `apps/web/components/negocio/shell/Header.tsx:90-131`
  - `apps/web/components/negocio/shell/HeaderSearchOverlay.tsx:13-57`
  - `apps/web/components/negocio/shell/HeaderNotifications.tsx:11-52`
  - `apps/web/lib/hooks/use-shell-header.ts:18-63`
  - `apps/web/components/negocio/shell/SidebarBranchSelector.tsx:20-145`
  - `apps/web/lib/hooks/use-shell-branch.ts:11-70`
- **Evidencia de verificación**: `grep` en `apps/web` confirma que `agendur_selected_sucursal_id` y `agendur:branch-change` solo existen en `use-shell-branch.ts`, `use-shell-actions.ts` y `LegalPrivacyProcessorsAndCookies.tsx`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-17` — Stub de WhatsApp, promesas engañosas de notificaciones/estado en reservas y vista mensual `"Próximamente"`
- **ID preliminar**: `DOC-17`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: `enviarNotificacionWhatsApp` (`BE-06`) sigue siendo un `console.log` que devuelve `{ enviado: true }`. A pesar de ello, la UI promete envíos reales en: `BookingStepDatos.tsx:95,109` (recordatorio por teléfono y comprobante por correo), `BookingConfirmation.tsx:59,121` (`"¡Listo! Tu cita está confirmada."` aunque nace `pendiente_pago`, más `"Te enviaremos un recordatorio por WhatsApp"` y botón `"Cancelar cita"` sin endpoint de cancelación con token según `Design-system.md` §7.7), `use-cita-drawer-state.ts:68` (diálogo de cancelación promete notificación WhatsApp), y `ConfiguracionTabSuscripcion.tsx:19-29`. Además, en `/agendas`, la pestaña `Mes` muestra `<PendingBadge label="Próximamente" />` (`AgendaViewTabs.tsx:30-38`).
- **Archivos involucrados**:
  - `README.md:45,128,268,500` (`BE-06`)
  - `docs/diseño/Design-system.md:360,388-392,454`
  - `apps/web/lib/backend/notificaciones/whatsapp-service.ts:11-21`
  - `apps/web/components/cliente/BookingStepDatos.tsx:95,109`
  - `apps/web/components/cliente/BookingConfirmation.tsx:58-60,101-122`
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:67-70`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx:13-30`
  - `apps/web/components/negocio/agendas/AgendaViewTabs.tsx:30-38`
- **Evidencia de verificación**: Lectura directa de todos los archivos citados.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-18` — Bugs de validación y manejo de errores abiertos del backlog backend (`OP-03`, `OP-04`, `OP-06`, `PAY-05`)
- **ID preliminar**: `DOC-18`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Permanecen abiertos cuatro puntos técnicos de `INVENTARIO_BACKEND.md`: (1) `OP-03`: `special.ts:16-19` aplica `.toISOString()` sobre `new Date(...)` inválido (ej. `2026-99-99`), lanzando `RangeError` → HTTP `500` en lugar de usar `isCalendarDate`; (2) `OP-04`: `catalogo/route.ts` y `getNegocioSucursalesIds` silencian errores de Supabase devolviendo `[]` con HTTP `200`; (3) `OP-06`: límites de plan (`sucursales` / `profesionales`) se verifican antes del `INSERT`/`UPDATE` sin bloqueo/constraint SQL contra condiciones de carrera; (4) `PAY-05`: `getSubscriptionUsage`, `portal/route.ts` y `obtenerNegocioParaSuscripcion` ignoran errores de BD devolviendo `0`, `400` o `404`.
- **Archivos involucrados**:
  - `docs/INVENTARIO_BACKEND.md:406-410,599` (`OP-03`, `OP-04`, `OP-06`, `PAY-05`)
  - `apps/web/lib/schedules/special.ts:16-19`
  - `apps/web/app/api/cliente/catalogo/route.ts:38-79`
  - `apps/web/lib/backend/profesionales/consultar-profesionales.ts:4-12`
  - `apps/web/lib/backend/sucursales/servicio.ts:76-115`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:104-179`
  - `apps/web/lib/backend/personal/agregar-personal.ts:80-119`
  - `apps/web/lib/payments/index.ts:74-90`, `suscripcion-negocio.ts:36-44`, `app/api/negocio/suscripcion/portal/route.ts:17-32`
- **Evidencia de verificación**: Lectura directa de todos los módulos listados; concurrencia real de `OP-06` en Postgres remoto queda en `estado desconocido`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-19` — Desfase de tipos `AuthMeResponse` (`I-02`) y heurística frágil de cliente nuevo
- **ID preliminar**: `DOC-19`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: `use-auth-me.ts` (`I-02`) tipa `user.createdAt` y `PerfilUsuario` con `rol`, campos que `GET /api/auth/me` no devuelve, mientras omite `profesionalIds` y `sucursalIds` que el endpoint sí entrega; `apiFetch` hace cast genérico sin validación runtime. Adicionalmente, `resolveCitaDetailView` determina `isClienteNuevo` buscando palabras clave (`"primera vez"`, `"primer"`, `"nuevo"`) en `notas_cliente` en lugar de usar historial real de citas.
- **Archivos involucrados**:
  - `docs/INVENTARIO_BACKEND.md:382-386` (`I-02`)
  - `apps/web/lib/hooks/use-auth-me.ts:5-19`
  - `apps/web/app/api/auth/me/route.ts:106-129`
  - `apps/web/lib/types/index.ts:8-36`
  - `apps/web/lib/utils/cita-drawer-helpers.ts:64-67`
- **Evidencia de verificación**: Lectura directa de las definiciones de tipos y rutas.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-20` — Landing con prueba social ficticia, precios muertos contradictorios, enlaces rotos y ausencia de `#main-content`
- **ID preliminar**: `DOC-20`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: (1) `SocialProofMarquee` sigue presentando métricas sin respaldo (`+500 negocios`, `-30% de inasistencias`, `12,000+ citas`), logos ficticios y testimonios con cajas `"Foto pendiente"`, incumpliendo `Design-system.md` §6/§13. (2) `landing-i18n.ts` conserva un bloque muerto `pricing` (`$29/$59/$119`) y `testimonials` distintos a los realmente mostrados por `PricingSection.tsx` (`$199/$399 MXN`) y `SocialProofMarquee.tsx`. (3) `Navbar` renderiza un *skip link* a `#main-content`, pero `app/(landing)/page.tsx` no define `id="main-content"` en `<main>`, y sus anclas `#como-funciona`/`#precios` fallan al navegar desde `/beneficios`. (4) `Footer` coloca `/beneficios` dentro de la columna `Legal`, deja `Seguridad` como texto plano sin enlace y apunta todos los enlaces de Producto/Industrias/Empresa a las mismas 3 anclas.
- **Archivos involucrados**:
  - `docs/diseño/Design-system.md:281,545`
  - `apps/web/components/landing/SocialProofMarquee.tsx:6-84`
  - `apps/web/components/landing/PricingSection.tsx:7-83`
  - `apps/web/lib/landing-i18n.ts:138-246`
  - `apps/web/components/landing/Navbar.tsx:13-19,36`
  - `apps/web/app/(landing)/page.tsx:20`
  - `apps/web/components/landing/Footer.tsx:8-24,75-101`
- **Evidencia de verificación**: Lectura directa de todos los archivos de landing listados.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-21` — Pendientes del `Design-system.md` §13 y `FE-06` en Portal de Reservas y Skeletons
- **ID preliminar**: `DOC-21`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Siguen pendientes en el portal público y carga: (1) `BookingPortal.tsx:75` usa `text-text-primary` y `BookingStepFecha.tsx:44` usa `bg-surface` sobre fondo fijo `--paper`, rompiendo legibilidad cuando `.dark` está activo en `<html>`; (2) `useDisponibilidad` consulta día por día y `BookingStepFecha` no pasa `hasAvailability` a `BookingCalendar` (`FE-06`); (3) `BookingPortal.tsx:105` fija `accentColor="var(--grape)"` sin conectar a configuración de acento; (4) `PortalSkeletons` mezcla calendario y servicios simultáneamente y `agendas/loading.tsx` muestra semana fija (`LUN 15`–`DOM 21`) en lugar de alinearse con la vista activa.
- **Archivos involucrados**:
  - `README.md:67` (`FE-06`)
  - `docs/diseño/Design-system.md:319,369,404-415,539-545`
  - `apps/web/components/cliente/BookingPortal.tsx:39-44,75,105`
  - `apps/web/components/cliente/BookingStepFecha.tsx:44-49`
  - `apps/web/lib/hooks/use-disponibilidad.ts:11-34`
  - `apps/web/components/cliente/PortalSkeletons.tsx:16-103`
  - `apps/web/app/(negocio)/agendas/loading.tsx:3-7`
- **Evidencia de verificación**: Lectura directa de los archivos citados; auditoría visual 320px/teclado en navegador real queda en `estado desconocido`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `DOC-22` — Documentación obsoleta o con referencias rotas (`README.md`, `INVENTARIO_BACKEND.md`, `SECURITY.MD`, `CErtificados_recomendacion.md`)
- **ID preliminar**: `DOC-22`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Múltiples discrepancias entre la documentación y el repositorio actual:
  - `README.md:11,225,516` referencia `docs/planes/PLAN.md`, `docs/planes/PLAN_SOLUCIONES_BACKEND.md`, `docs/planes/SUPABASE_OLEADA3_CIERRE.md` y la carpeta `tasks/`, que **no existen** (en `docs/planes/` solo existe `GUIA_REFACTOR_FRONTEND.md`).
  - `README.md:292,306-315` omite páginas (`/pagos`, `/reportes`, `/beneficios`, `/cards`), lista rutas legales inexistentes (`/terminos`, `/privacidad` en lugar de `/legal/*`) y omite endpoints reales (`POST /api/auth/business`, `DELETE /api/auth/account`, `GET/POST/PATCH /api/negocio/personal` y `DELETE` en sucursales/servicios/profesionales).
  - `README.md:383-388` documenta únicamente `STRIPE_PRICE_EMPRENDEDOR/PYME/ENTERPRISE_*`, omitiendo `STRIPE_PRICE_STARTER/PRO/BUSINESS_*` prioritarios en `plans.ts`.
  - `INVENTARIO_BACKEND.md:318` lista `ModalEditarServicio` como consumidor de `/api/negocio/servicios`, archivo que no existe.
  - `SECURITY.MD` contiene 3 líneas truncadas con erratas (`"Arquitectra"`, `"proyecto de supabase activo e itas"`, `"remediaccoin"`).
  - `docs/CErtificados_recomendacion.md` tiene typo en el nombre y es un decálogo TLS genérico sin relación documentada con la infraestructura del proyecto.
  - `app/api/auth/callback/route.ts:7` comenta que el enlace de confirmación se envía `"por Resend"`, contradiciendo `README.md:403`.
- **Archivos involucrados**:
  - `README.md:11,225,292,306-315,371-372,383-388,403,516`
  - `SECURITY.MD:1-3`
  - `docs/CErtificados_recomendacion.md:1-14`
  - `docs/INVENTARIO_BACKEND.md:318`
  - `apps/web/lib/payments/plans.ts:14-52`
  - `apps/web/app/api/auth/callback/route.ts:7`
- **Evidencia de verificación**: Listado de archivos con `find` y lectura de cada documento.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-23` — Código huérfano en producción (`lib/realtime/*`, `getSucursalesByNegocio`) y Sentry cliente sin verificar
- **ID preliminar**: `DOC-23`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Persisten módulos sin consumidores de producción (`FE-05`, `BE-06`): `initCitasRealtimeChannel`, `initSlotPresenceChannel` y `getSucursalesByNegocio`. Además, `sentry.client.config.ts` existe en la raíz de `apps/web/`, pero `next.config.ts` no envuelve la configuración con `withSentryConfig` ni existe `instrumentation-client.ts` que lo importe, por lo que la captura de errores cliente no está acreditada.
- **Archivos involucrados**:
  - `README.md:45,66,127,489,499` (`BE-06`, `FE-05`)
  - `docs/INVENTARIO_BACKEND.md:505,507`
  - `apps/web/lib/realtime/citas-channel.ts`, `presence-channel.ts`, `index.ts`
  - `apps/web/lib/backend/sucursales/servicio.ts:13-63`
  - `apps/web/sentry.client.config.ts:1-8`, `apps/web/next.config.ts:1-33`, `apps/web/instrumentation.ts:1-14`
- **Evidencia de verificación**: `grep` de callers en `apps/web` y lectura de `next.config.ts` e `instrumentation.ts`. Telemetría efectiva en navegador queda en `estado desconocido`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-24` — Modal de alta de colaborador captura un horario que el backend ignora por herencia de sede
- **ID preliminar**: `DOC-24`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: `ModalNuevoColaborador` muestra `ColaboradorModalHorarioField` para elegir días y horario de entrada/salida, y `useModalColaboradorCreate` envía `horarios` a `POST /api/negocio/profesionales` y actualiza el estado local con esos valores. Sin embargo, el backend valida el campo legado pero lo ignora y devuelve los horarios heredados de la sucursal (`fn_inicializar_horario_profesional`), provocando incoherencia entre lo que el usuario capturó y lo que persiste al recargar.
- **Archivos involucrados**:
  - `docs/BACKEND_SUPABASE.md:145-149,262`
  - `apps/web/components/negocio/modales/ModalNuevoColaborador.tsx:72-76`
  - `apps/web/components/negocio/modales/ColaboradorModalHorarioField.tsx:19-104`
  - `apps/web/lib/hooks/use-modal-colaborador-create.ts:55-65`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:34-39,165-221`
- **Evidencia de verificación**: Lectura directa del modal, hook y servicio backend.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-25` — Ausencia de `.env.example` y falta de guía de variables vigentes
- **ID preliminar**: `DOC-25`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: El repositorio sigue sin archivo `.env.example` ni en la raíz ni en `apps/web/` (`QA-05`), dificultando la configuración inicial y dejando sin fuente canónica la convivencia entre variables legadas (`STRIPE_PRICE_EMPRENDEDOR_*`) y nuevas (`STRIPE_PRICE_STARTER_*`).
- **Archivos involucrados**:
  - `README.md:77,362-397,504` (`QA-05`)
  - `.gitignore:45-46`
  - `apps/web/lib/payments/plans.ts:14-52`
- **Evidencia de verificación**: `ls -la` en raíz y `apps/web` confirma ausencia de `.env.example`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-26` — Incumplimiento puntual de `REGLAS_FRONTEND.md` por uso directo de `fetch()` en 5 llamadas de hooks
- **ID preliminar**: `DOC-26`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Aunque todos los archivos frontend ya cumplen estrictamente los límites de líneas de `REGLAS_FRONTEND.md` y `GUIA_REFACTOR_FRONTEND.md`, cinco llamadas en hooks utilizan `fetch()` directo en lugar de la fachada `apiFetch` recomendada en `REGLAS_FRONTEND.md:52`, omitiendo el manejo unificado de `ApiClientError`.
- **Archivos involucrados**:
  - `docs/reglas/REGLAS_FRONTEND.md:52,115`
  - `apps/web/lib/hooks/use-login-form.ts:30`
  - `apps/web/lib/hooks/use-sucursales-mutations.ts:14`
  - `apps/web/lib/hooks/use-configuracion-portal.ts:29`
  - `apps/web/lib/hooks/use-shell-actions.ts:17,40`
- **Evidencia de verificación**: Búsqueda `grep` de `\bfetch\(` en `apps/web/app`, `components` y `lib/hooks`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-27` — Residuos de desarrollo: carpeta con typo `(beneificios)`, ruta pública `/cards` y comentarios `//DJ say:` pendientes de `BUGS.MD`
- **ID preliminar**: `DOC-27`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Pese a que `docs/BUGS.MD:27` declara eliminados los comentarios informales `//DJ say:` en `beneficios/`, `components/beneficios/index.ts:1-3` los conserva. Asimismo, el grupo de rutas `apps/web/app/(beneificios)/` tiene un error tipográfico en su nombre, expone la ruta pública de pruebas `/cards` y tanto `beneficios/page.tsx:1` como `cards/page.tsx:1` conservan comentarios de borrador (`// archivo de cards como referencia base de dj, mañana le continuo`).
- **Archivos involucrados**:
  - `docs/BUGS.MD:25-27` (Bug 6)
  - `docs/reglas/REGLAS_FRONTEND.md:136`
  - `apps/web/components/beneficios/index.ts:1-3`
  - `apps/web/app/(beneificios)/beneficios/page.tsx:1`
  - `apps/web/app/(beneificios)/cards/page.tsx:1`
- **Evidencia de verificación**: Lectura directa de los tres archivos y listado de directorios en `apps/web/app/`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-28` — Deuda de tamaño excepcional en `lib/backend/sucursales/servicio.ts` y pruebas `eslint-disable` en mocks
- **ID preliminar**: `DOC-28`
- **Categoría sugerida**: `D. OPINIÓN`
- **Descripción**: `lib/backend/sucursales/servicio.ts` tiene 253 líneas (3 por encima del objetivo de 250 de `REGLAS_BACKEND.md`, ya justificado como excepción por `getSucursalesByNegocio`). Al retirar el export muerto `getSucursalesByNegocio` (`BE-06`), el módulo quedaría por debajo de 205 líneas. De forma complementaria, 4 suites de tests y `components/ui/icon-cloud.tsx` mantienen `eslint-disable`, y `eslint` reporta 5 warnings menores sin resolver.
- **Archivos involucrados**:
  - `docs/reglas/REGLAS_BACKEND.md:25-38`
  - `apps/web/lib/backend/sucursales/servicio.ts:13-63`
  - `apps/web/tests/auth.test.ts:1`, `profesionales-api.test.ts:1`, `personal-api.test.ts:1`, `shell-navigation.test.tsx:1`
  - `apps/web/components/ui/icon-cloud.tsx:56,147`
- **Evidencia de verificación**: Salida de `wc -l`, `grep` de `eslint-disable` y ejecución de `eslint .`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `DOC-29` — Diferencia de versión de Bun (`1.4.2` local vs `1.3.14` declarada) y `apps/web/CLAUDE.md` dependiente de `AGENTS.md` autogenerado
- **ID preliminar**: `DOC-29`
- **Categoría sugerida**: `D. OPINIÓN`
- **Descripción**: El entorno ejecuta `bun 1.4.2` mientras `package.json`, `.github/workflows/ci.yml` y `README.md` fijan `bun@1.3.14` (`QA-03`). Por otra parte, `apps/web/CLAUDE.md` únicamente contiene `@AGENTS.md`, y `apps/web/AGENTS.md` contiene solo la regla genérica autogenerada por Next.js 16 (sin enlazar `docs/reglas/` ni `docs/BACKEND_SUPABASE.md`, aunque no contradice el código).
- **Archivos involucrados**:
  - `README.md:75,137,323,477` (`QA-03`)
  - `package.json:18`
  - `.github/workflows/ci.yml:15`
  - `apps/web/CLAUDE.md:1`
  - `apps/web/AGENTS.md:1-9`
- **Evidencia de verificación**: Lectura de los manifiestos/reglas y ejecución de `bun --version` (`1.4.2`).
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
