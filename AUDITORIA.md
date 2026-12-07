# Auditoría Consolidada — Agendur

- **Fecha de consolidación:** 2026-11-20
- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur` (commit base observado en reportes: `13d6e59` en rama `main`)
- **Plazo máximo de entrega objetivo:** 15 días
- **Fuentes consolidadas (solo lectura):**
  - `auditoria/arquitectura_estructura.md` (`ARQ-01`–`ARQ-10`)
  - `auditoria/frontend_ui_rutas.md` (`FE-01`–`FE-28`)
  - `auditoria/backend_api_supabase.md` (`BE-01`–`BE-16`)
  - `auditoria/pruebas_build_calidad.md` (`QA-01`–`QA-11`)
  - `auditoria/seguridad_config_dependencias.md` (`SEC-01`–`SEC-19`)
  - `auditoria/pendientes_documentacion.md` (`DOC-01`–`DOC-29`)

---

## 1. Resumen Ejecutivo y Conteo por Categoría

Se revisaron **113 hallazgos preliminares** entre los 6 reportes de auditoría y se consolidaron en **73 hallazgos únicos** tras eliminar **40 duplicados/solapamientos** (conservando la trazabilidad completa de IDs originales entre corchetes `[...]`). Todo ítem dependiente de infraestructura remota, secretos de despliegue o navegador real no ejecutado en el entorno local conserva explícitamente la etiqueta **`estado desconocido`**.

| Categoría | Total consolidado | Crítica | Alta | Media | Baja | Enfoque para entrega a 15 días |
|---|---:|---:|---:|---:|---:|---|
| **A. INCOMPLETO** (`INC-*`) | **18** | 3 | 11 | 4 | 0 | Flujos a medias, módulos mock activos, endpoints desconectados, stubs y brechas de cobertura |
| **B. URGENTE** (`URG-*`) | **33** | 7 | 19 | 7 | 0 | Vulnerabilidades, fail-open, falsos éxitos, bloqueos operativos/build y fallos críticos |
| **C. MEJORABLE** (`MEJ-*`) | **17** | 0 | 1 | 15 | 1 | Deuda técnica, duplicación, reglas de estilo/arquitectura, cabeceras, UX menor y docs |
| **D. OPINIÓN** (`OPI-*`) | **5** | 0 | 3 | 1 | 1 | Decisiones estratégicas de alcance, priorización y validación staging (solo discusión) |
| **Total** | **73** | **10** | **34** | **27** | **2** | **113 preliminares → 73 consolidados (40 duplicados/solapamientos fusionados)** |

---

## 2. Estado Base de Verificaciones Locales y Remotas

> [!NOTE]
> **Actualización tras Plan C (`Ronda 1`):** Tras cerrar Plan B (`15 APROBADA / 0 RECHAZADA`, `511 pass` en [revision_plan_b_ronda2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_b_ronda2.md)) y Plan A (`13 APROBADA / 0 RECHAZADA`, `597 pass` en [revision_plan_a_ronda2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_a_ronda2.md)), se completó el Plan C (`C. MEJORABLE` + `3` residuales de Plan A) sobre el checkpoint `5e73256` (`backup-pre-plan-c-mejorable`), con dictamen **`7 APROBADA / 0 RECHAZADA`** en [revision_plan_c_ronda1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_c_ronda1.md). La tabla conserva la línea base inicial y muestra el estado verificado tras Plan C (`Ronda 1`); toda ejecución viva en navegador/staging, red (`bun audit` online), Stripe, Turnstile, Upstash Redis, Sentry, Auth SMTP y el SQL pendiente (`FOR UPDATE` en 2 RPCs) permanecen en **`estado desconocido`**.

| Verificación | Comandos ejecutados | Línea base inicial (pre-Plan B) | Estado verificado tras Plan C (`Ronda 1`) | Confianza / Estado actual |
|---|---|---|---|---|
| **TypeScript (`tsc`)** | `bun run typecheck` (`next typegen && tsc --noEmit`) | `exit 0` (`tsc --noEmit` sin script `typecheck` en `package.json`) | `exit 0` (`next typegen && tsc --noEmit`, `0` errores) | `alta` |
| **Linter (`eslint`)** | `bun run lint` (`turbo run lint --filter=web` -> `eslint --max-warnings=0`) | `exit 0` — **0 errores, 5 warnings** | `exit 0` — **`0` errors, `0` warnings** (`--max-warnings=0` activo) | `alta` |
| **Suite unitaria (`bun test`)** | `cd apps/web && bun test` (3 corridas consecutivas sin caché) y `bun run test` | `exit 0` — **445 pass, 0 fail, 2,190 `expect()` en 47 archivos** | `exit 0` — **`620 pass, 0 fail`, `3,656 expect()` en `51` archivos** en **3 corridas consecutivas sin caché** (`7.53s`, `6.53s`, `5.45s`; `0` flakiness; mocks locales y `NODE_ENV=test`) | `alta` (mocks locales) |
| **Tests (aislamiento `mock.module`)** | `bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` y `tests/errors.test.tsx tests/realtime.test.ts` | `exit 1` — **19 pass, 2 fail** (`Sentry.captureMessage is not a function`) | `exit 0` — **`21/21`** (`94 expect()`) y **`20/20`** (`102 expect()`), sin contaminación global | `alta` |
| **Build de producción (`next build`)** | `bun run build` (`turbo run build --filter=web` -> `next build`) | `exit 1` — **6 errors** de `next/font/google` offline (`fonts.googleapis.com`) | `exit 0` **offline** — `Next.js 16.3.4 (Turbopack)`, **`42/42` rutas** (`Proxy (Middleware)` activo) | `alta` |
| **Lockfile offline (`bun install`)** | `bun install --frozen-lockfile --dry-run` | No ejecutado | `exit 0` (`19.00ms`, `bun.lock` sincronizado offline tras mover `shadcn` a `devDependencies`) | `alta` |
| **Grafo de imports (`Tarjan SCC`) y frontera** | Análisis estático sobre `apps/web/{app,components,lib}` | `SCC (42)` + `SCC (2)` en `BookingPortal.tsx` | **`0` ciclos (`0` SCC)** en **`426` archivos** `.ts`/`.tsx` y **`0` fugas cliente/servidor** en `297` raíces cliente/hook/componente | `alta` |
| **Integridad diff (`git diff --check`)** | `git diff --check` | No ejecutado | `exit 0` (salida vacía, sin errores de formato/conflictos) | `alta` |
| **E2E Playwright (navegador real)** | Revisión estática de `apps/web/e2e/*.pw.ts`; `which google-chrome chromium playwright` / `~/.cache/ms-playwright` | Fallos estáticos bloqueantes en `booking.pw.ts`; sin navegador (`NO_SYSTEM_CHROME`) | Specs reparados estáticamente en Plan B (`T14`), pero **sin navegador real ni ejecución viva** (`NO_SYSTEM_CHROME`, `NO_MS_PLAYWRIGHT_CACHE`; FOUC/visual `MEJ-15`, teclado `MEJ-13` y `CSP` `MEJ-11` en navegador sin validar) | **`estado desconocido`** (ejecución viva) / `alta` (estático) |
| **Remoto (SQL / Staging / Proveedores / Red)** | `supabase_mcp` en `dolpnpuycjfppflcqexe` ([verificacion_supabase_remoto.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/verificacion_supabase_remoto.md)), config local Sentry (`T10`), CI SCA (`T11`) y `next.config.ts`/`origin.ts` | No ejecutado por modo solo lectura sin `.env*` ni red | **Verificado en BD remota (`dolpnpuycjfppflcqexe` en Plan B):** 25 migraciones + `URG-01`/`URG-10`/`URG-16`/`URG-27`/`URG-28` y `get_advisors` (`0` alertas nuevas). **Pendiente / sin red (`estado desconocido`):** SQL `FOR UPDATE` en las **2 RPCs** de `20261120120000` (`replace_special_schedule`, `replace_professional_schedule`), `wave3_role_matrix_rollback.sql`, `verify-wave3-remote.ts`, validación staging (`MEJ-10`, `MEJ-11`), envío vivo **Sentry**, entrega real **Auth SMTP**, **Stripe/Turnstile/Upstash Redis** en vivo y **`bun audit --audit-level=high`** online | `alta` (SQL parcial aplicado) / **`estado desconocido`** (2 RPCs `FOR UPDATE`, staging/navegador, Sentry, Auth SMTP, Stripe/Turnstile/Redis, red/`bun audit`) |

**Métricas estructurales verificadas en código local:**
- Límites de líneas (`REGLAS_FRONTEND.md` §1 y `REGLAS_BACKEND.md` §1):
  - En línea base inicial (`13d6e59`): **0** `page.tsx`/`layout.tsx`/`loading.tsx` > 100 líneas; **0** componentes `.tsx` no-UI > 150 líneas; **0** archivos `lib/hooks/` o `lib/utils/` > 100 líneas; **0** rutas `app/api/**/route.ts` > 150 líneas (máx. `horarios-especiales/route.ts` con 130); **1** módulo backend > 250 líneas (`lib/backend/sucursales/servicio.ts`, 253 líneas, excepción documentada).
  - Tras Plan B (`Ronda 2`) y Plan A (`Ronda 2`): **`0` violaciones de `wc -l`** (`servicio.ts` en `248 <= 250`, `citas-negocio.ts` en `245 <= 250`, detalle en `auditoria/revision_plan_b_ronda1.md` y `auditoria/revision_plan_a_ronda2.md`).
  - Tras Plan C (`Ronda 1`): **`0` violaciones de `wc -l`** frente a `REGLAS_FRONTEND.md` §1 y `REGLAS_BACKEND.md` §1 (`lib/backend/sucursales/servicio.ts` baja a **`230 <= 250`** tras retirar `getSucursalesByNegocio`; `citas-negocio.ts` **`246 <= 250`**; `origin.ts` **`60 <= 60`**; `dashboard/page.tsx` **`91 <= 100`**, `agendas/page.tsx` **`99 <= 100`**, `layout.tsx` **`39 <= 100`**, `PersonalView.tsx` **`107 <= 150`**; detalle completo en [revision_plan_c_ronda1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_c_ronda1.md)).
- Marcadores y frontera en código (`apps/`, `supabase/`):
  - En línea base inicial: **0** `TODO`/`FIXME`/`HACK`/`XXX` y `@ts-ignore`/`@ts-expect-error`, **10** `eslint-disable`, **1** `console.log` en producción (`whatsapp-service.ts:14`) y **3** en `verify-wave3-remote.ts`.
  - Tras Plan A (`Ronda 2`): **`0`** `console.log` en `apps/web/lib/`, **`0`** UUIDs nulos `"00000000-0000-0000-0000-000000000000"` en `apps/web/lib/`, **`0`** `<PendingField>` o `"Por completar:"` en `components/landing/Legal*.tsx`, **`0`** imports de `supabase/admin` o `supabase/server` en `components/` o `lib/hooks/`, y **`0`** usos añadidos de `@ts-ignore`, `: any` o `as any`.
  - Tras Plan C (`Ronda 1`): **`0`** ocurrencias de `[401, 500]` o `[200, 500]` en `apps/web/tests/`, **`0`** ocurrencias de `PrelineScript`/`ThemeSwitch`/`preline/variants` en `apps/web/`, **`0`** ocurrencias de `"Foto pendiente"`/`FloatingNavbarWithCta` en código/i18n, **`0`** definiciones de `normalizeSupabaseUrl` fuera de `lib/supabase/client.ts`, **`0`** enlaces rotos en `README.md`, `SECURITY.MD`, `docs/INVENTARIO_BACKEND.md`, `AGENTS.md`, `CLAUDE.md` y `apps/web/AGENTS.md`, y **`0` fugas cliente/servidor** en `297` raíces cliente/hook/componente.

---

## 3. Los 5 Hallazgos Más Importantes para la Entrega en 15 Días

| # | ID | Título | Categoría | Severidad | Esfuerzo | Archivo principal |
|---:|---|---|---|---|---|---|
| 1 | **`URG-01`** | Webhooks Stripe fail-open sin `STRIPE_WEBHOOK_SECRET`, carrera de idempotencia y activación sin validar pago | `B. URGENTE` | `Crítica` | `medio` | `apps/web/lib/payments/stripe-webhooks.ts` |
| 2 | **`URG-03`** | Plan `business` a `$0 MXN` en fallback de Checkout y bloqueo inmediato en `paused` por pasarela manual | `B. URGENTE` | `Crítica` | `medio` | `apps/web/lib/payments/plans.ts` |
| 3 | **`URG-04`** | `proxy.ts` omite 4 rutas privadas (`/personal`, `/configuracion`, `/pagos`, `/reportes`) y falla fail-open sin env vars | `B. URGENTE` | `Crítica` | `bajo` | `apps/web/proxy.ts` |
| 4 | **`INC-03`** | Horarios semanales sin UI bloquean alta de profesionales en sucursales nuevas (`BRANCH_SCHEDULE_REQUIRED`) | `A. INCOMPLETO` | `Crítica` | `alto` | `supabase/migrations/20261001210242_branch_weekly_schedule.sql` |
| 5 | **`URG-06`** | Reserva pública con `"Cualquier profesional disponible"` falla con `409` si el primer profesional está ocupado | `B. URGENTE` | `Crítica` | `medio` | `apps/web/lib/hooks/use-booking-form.ts` |

---

## A. INCOMPLETO

### `INC-01` — Módulo `/pagos` 100% simulado con datos mock y acciones deshabilitadas activo en navegación `[FE-03, ARQ-02, BE-12, DOC-06, QA-10]`
- **ID**: `INC-01`
- **Descripción**: La ruta `/pagos` está habilitada en el menú lateral (`badge: "Nuevo"`), en `MobileNavigation` y enlazada desde `DashboardSubscriptionCard` y `DashboardIngresosChart` (`"Ver Pagos y Facturación"`), contradiciendo al `README.md` que la marca como deshabilitada (`"Pronto"`). Toda la vista renderiza datos ficticios de septiembre 2026 (`TRANSACCIONES_MOCK`), KPIs hardcodeados (`$48,250.00 MXN`, `$14,800.00 MXN`, `$5,600.00 MXN`), un indicador falso `"Stripe Connect Activo"` y botones `disabled` (`Exportar transacciones`, `Imprimir recibo`), sin conexión a base de datos ni Stripe. Publicarlo así en 15 días expone cifras falsas como módulo activo.
- **Archivos involucrados**:
  - `apps/web/lib/utils/shell-navigation.ts:54-59`
  - `apps/web/components/negocio/shell/MobileNavigation.tsx:48-58`
  - `apps/web/app/(negocio)/pagos/page.tsx:13-64`
  - `apps/web/lib/hooks/use-pagos-filters.ts:1-48`
  - `apps/web/lib/utils/pagos-mock.ts:1-74`
  - `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx:20-56`
  - `apps/web/components/negocio/pagos/PagosKpiGrid.tsx:10-77`
  - `apps/web/components/negocio/pagos/PagosReceiptModal.tsx:96-100`
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:81`
  - `apps/web/tests/pagos.test.tsx:23-83`, `apps/web/tests/extended-views.test.tsx:235-370`
- **Evidencia de cómo se verificó**: Lectura directa de `use-pagos-filters.ts:11-12` (`TRANSACCIONES_MOCK.filter(...)`), `pagos/page.tsx:32` (`<PagosKpiGrid />` sin props), `PagosHeaderBanner.tsx:54` (`"Stripe Connect Activo"` fijo) y `tests/pagos.test.tsx` (que únicamente verifica textos y cifras mock como `"Datos Simulados"`, `"$48,250.00 MXN"` y `"#TX-9481"`).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`
- **Estado**: `Resuelto bajo recorte MVP (OPI-01) en código local (Plan A T1/T2 + Plan C T5 — Ronda 1): deshabilitado en navegación ("Pronto"), enlaces de Dashboard redirigidos/retirados, banner de vista previa simulada y copy residual "en tiempo real." retirado en PagosHeaderBanner.tsx:15 ("registradas."); Stripe Connect real pospuesto post-MVP`

---

### `INC-02` — Módulo `/reportes` 100% estático con datos mock y filtros desconectados activo en navegación `[FE-04, ARQ-02, BE-12, DOC-06, QA-10]`
- **ID**: `INC-02`
- **Descripción**: La ruta `/reportes` está activa en `SidebarNav` (`badge: "Nuevo"`) y `MobileNavigation`, pero sus KPIs (`78.4%`, `142`, `$420.00 MXN`) y sus 3 gráficas (`OCUPACION_SUCURSALES_DATA`, `SERVICIOS_POPULARES_DATA`, `INASISTENCIAS_DATA`) son constantes estáticas en `reportes-data.ts` sin banner de simulación. `useReportesFilters` pasa `rangoRapido` y `sucursalSeleccionada` solo a `ReportesHeaderFilters`, sin enviarlos a `ReportesKpiGrid` ni a las gráficas; el botón `Exportar reporte` está `disabled`.
- **Archivos involucrados**:
  - `apps/web/lib/utils/shell-navigation.ts:60-66`
  - `apps/web/components/negocio/shell/MobileNavigation.tsx:48-58`
  - `apps/web/app/(negocio)/reportes/page.tsx:12-41`
  - `apps/web/lib/hooks/use-reportes-filters.ts:1-18`
  - `apps/web/lib/utils/reportes-data.ts:1-35`
  - `apps/web/components/negocio/reportes/ReportesKpiGrid.tsx:8-75`
  - `apps/web/components/negocio/reportes/ReportesOcupacionChart.tsx:15-82`
  - `apps/web/components/negocio/reportes/ReportesServiciosChart.tsx:12-88`
  - `apps/web/components/negocio/reportes/ReportesInasistenciasChart.tsx:14-89`
  - `apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx:39-52`
  - `apps/web/tests/reportes.test.tsx`, `apps/web/tests/extended-views.test.tsx:235-370`
- **Evidencia de cómo se verificó**: Lectura directa de `reportes/page.tsx:31-38` (ninguno de los 4 componentes hijos recibe props ni ejecuta fetch/queries) y de `tests/reportes.test.tsx` / `extended-views.test.tsx` (pruebas validan únicamente cifras estáticas).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`
- **Estado**: `Resuelto bajo recorte MVP (OPI-01) en código local (Plan A T1/T2 — Ronda 2): deshabilitado en navegación ("Pronto") con banner visible de vista previa simulada (analítica dinámica real pospuesta post-MVP)`

---

### `INC-03` — Flujo de horarios semanales desconectado de la UI bloquea alta de profesionales en sucursales nuevas (`BRANCH_SCHEDULE_REQUIRED`) `[BE-02, ARQ-02, FE-17, DOC-13, DOC-24]`
- **ID**: `INC-03`
- **Descripción**: El trigger `fn_inicializar_horario_profesional()` lanza `RAISE EXCEPTION 'BRANCH_SCHEDULE_REQUIRED'` al insertar en `profesionales` si `horarios_sucursal` no tiene filas laborables para la sucursal. Sin embargo, ni `useOnboardingForm` ni `useModalSucursalForm` crean filas en `horarios_sucursal`, y los endpoints `GET/PUT /api/negocio/sucursales/horarios` y `GET/PUT /api/negocio/profesionales/horarios` tienen **cero consumidores** en frontend. Además, `PersonalHorarios` es solo lectura, `ModalEditarColaborador` omite el horario semanal y `ModalNuevoColaborador` captura `horarios` que `crearProfesional` valida pero ignora (devolviendo el horario heredado de sucursal o `409 BRANCH_SCHEDULE_REQUIRED`). En consecuencia, ningún negocio nuevo puede dar de alta especialistas desde el panel sin intervención manual en base de datos.
- **Archivos involucrados**:
  - `supabase/migrations/20261001210242_branch_weekly_schedule.sql:36-132`
  - `apps/web/app/api/negocio/sucursales/horarios/route.ts:1-93`
  - `apps/web/app/api/negocio/profesionales/horarios/route.ts:1-108`
  - `apps/web/lib/backend/profesionales/crear-profesional.ts:34-39,165-221`
  - `apps/web/lib/backend/sucursales/servicio.ts:69-127`
  - `apps/web/lib/hooks/{use-onboarding-form,use-modal-sucursal-form,use-modal-colaborador-create}.ts`
  - `apps/web/components/negocio/modales/{ModalNuevoColaborador,ColaboradorModalHorarioField,ModalEditarColaborador}.tsx`
  - `apps/web/components/negocio/personal/{PersonalHorarios,PersonalHorarioRow}.tsx`
- **Evidencia de cómo se verificó**: Lectura del trigger SQL (`20261001210242:114-121`), hooks de onboarding/sucursal/colaborador y `crear-profesional.ts`; `grep -rnE "/api/negocio/sucursales/horarios|/api/negocio/profesionales/horarios" apps/web` devolvió 0 importadores/llamadores en `app/`, `components/` y `lib/hooks/` (solo `tests/` y `scripts/verify-wave3-remote.ts`).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan B T6 backend + Plan A T6/T8 UI + Plan C T5 — Ronda 1): edición semanal conectada en PersonalHorarios, ModalEditarColaborador y ModalNuevaSucursal, con onEditHorario conectado en PersonalView.tsx:99 y "Ver horarios" en PersonalColaboradorActions.tsx; validación viva en navegador real en estado desconocido`

---

### `INC-04` — Anticipo obligatorio configurable en `/configuracion` sin flujo de cobro en el portal de reservas `[FE-18, BE-12, DOC-06]`
- **ID**: `INC-04`
- **Descripción**: En `ConfiguracionTabHorarios.tsx`, el dueño puede activar `"Exigir anticipo obligatorio en el portal público"` (`5%` a `100%`), prometiendo cobro en línea mediante pasarela bancaria. No obstante, `BookingPortal`, `BookingSummaryTicket`, `BookingStepDatos` y `useBookingForm` no calculan ni muestran anticipo ni integran pasarela de pago, y `create_booking_transactional` siempre inserta `estado = 'pendiente_pago'` y `monto_anticipo_pagado = 0` aunque `porcentaje_anticipo_default > 0`. Tampoco existe endpoint para cobrar ni reembolsar anticipos.
- **Archivos involucrados**:
  - `apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:44-97`
  - `apps/web/components/cliente/{BookingPortal,BookingSummaryTicket,BookingStepDatos}.tsx`
  - `apps/web/lib/hooks/use-booking-form.ts:57-75`
  - `supabase/migrations/20260930200132_drop_citas_legacy_columns.sql:456-457`
- **Evidencia de cómo se verificó**: Lectura directa de `ConfiguracionTabHorarios.tsx:44-97`, `use-booking-form.ts` (solo invoca `POST /api/cliente/reservas`) y `create_booking_transactional` (`20260930200132:456-457`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`
- **Estado**: `Resuelto bajo recorte MVP (OPI-01) en código local (Plan A T7 — Ronda 2): controles de anticipo obligatorio deshabilitados con badge "Próximamente" en ConfiguracionTabHorarios (cobro real de anticipos pospuesto post-MVP)`

---

### `INC-05` — Flujo de contratación y upgrade de suscripciones (`POST /api/negocio/suscripcion`) sin UI conectada `[BE-12, DOC-06]`
- **ID**: `INC-05`
- **Descripción**: Existen `POST /api/negocio/suscripcion` (upgrade vía Stripe Checkout o solicitud manual) y `ManualGatewayAdapter.activarPlanManual`, pero carecen de interfaz en el panel. `ConfiguracionTabSuscripcion` únicamente llama a `POST /api/negocio/suscripcion/portal`, el cual responde `400` para negocios en trial sin `customer_external_id`, y `DashboardSubscriptionCard` redirige `"Mejorar plan o gestionar"` a la pantalla simulada `/pagos`.
- **Archivos involucrados**:
  - `apps/web/app/api/negocio/suscripcion/route.ts`
  - `apps/web/app/api/negocio/suscripcion/portal/route.ts`
  - `apps/web/lib/payments/manual-adapter.ts:101-149`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx:70-80`
  - `apps/web/lib/hooks/use-configuracion-portal.ts:29`
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:81`
- **Evidencia de cómo se verificó**: `grep` de callers de `/api/negocio/suscripcion` en `apps/web` (solo `GET` en `use-negocio-queries.ts:25` y `POST .../portal` en `use-configuracion-portal.ts:29`) y lectura de `ConfiguracionTabSuscripcion.tsx` y `DashboardSubscriptionCard.tsx:81`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan A T1/T7 — Ronda 2): UI de planes y upgrade conectada a POST /api/negocio/suscripcion y botón Stripe Portal condicional a customer_external_id (flujo Stripe Checkout/Portal en vivo en estado desconocido)`

---

### `INC-06` — Gestión de personal administrativo y roles (`/api/negocio/personal`) sin consumidores frontend `[FE-17, ARQ-02, BE-12, DOC-13, DOC-08]`
- **ID**: `INC-06`
- **Descripción**: El módulo backend `/api/negocio/personal` (492 líneas entre `route.ts` y `lib/backend/personal/*` para listar, agregar y actualizar `manager`/`receptionist`/`profesional`) está completamente desconectado del frontend: `PersonalView` solo consume `/api/negocio/profesionales` + `/api/cliente/catalogo`, y `ConfiguracionTabUsuarios` mantiene deshabilitado el botón `"Invitar usuario"`. No existe flujo en UI para invitar o gestionar gerentes ni recepcionistas.
- **Archivos involucrados**:
  - `apps/web/app/api/negocio/personal/route.ts:1-78`
  - `apps/web/lib/backend/personal/{directorio,agregar-personal,actualizar-personal}.ts`
  - `apps/web/app/(negocio)/personal/PersonalView.tsx`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx:30-36`
- **Evidencia de cómo se verificó**: `grep -rn "/api/negocio/personal" apps/web` devolvió cero callers en `app/`, `components/` y `lib/hooks/` (solo en `tests/` y `scripts/verify-wave3-remote.ts`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan A T7 — Ronda 2): conectado GET/POST/PATCH /api/negocio/personal en ConfiguracionForm y ConfiguracionTabUsuarios con RBAC staff:read/staff:write (ejecución viva en navegador real en estado desconocido)`

---

### `INC-07` — Alta manual de citas sin selector de profesional, con franjas fijas, fallback UUID inválido y dependiente de endpoint público `[FE-12, SEC-19, DOC-07, BE-07]`
- **ID**: `INC-07`
- **Descripción**: `ModalNuevaCitaManual` no ofrece selector de profesional ni consulta disponibilidad real (`FRANJAS_HORARIAS` fijas `08:00`–`19:30`), usa `getTodayIsoDate()` en UTC, y `resolveProfesionalId` cae silenciosamente al primer profesional del catálogo, `auth?.negocio?.id` o `"00000000-0000-0000-0000-000000000000"`. Además, `useCitaManualForm` envía las citas al endpoint público `POST /api/cliente/reservas` (al no existir `POST /api/negocio/citas`), marcando `aceptaPrivacidad: true` sin consentimiento real, omitiendo `aceptaPoliticaCancelacion` (provocando `400 CANCELLATION_CONSENT_REQUIRED` si el negocio configuró política), dejándolas en `pendiente_pago` y exponiendo al equipo al rate limit público por IP (`20` cada `10` min).
- **Archivos involucrados**:
  - `apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx:72-99`
  - `apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx:115-135`
  - `apps/web/lib/hooks/use-cita-manual-form.ts:42,61-78`
  - `apps/web/lib/utils/cita-manual-helpers.ts:3-12,32-59`
  - `apps/web/lib/hooks/use-reserva.ts:20-35`
  - `apps/web/app/api/cliente/reservas/route.ts:11-25`
  - `apps/web/app/api/negocio/citas/route.ts:38-77`
- **Evidencia de cómo se verificó**: Lectura directa de `cita-manual-helpers.ts:38-57` (comentario `ponytail` y fallback UUID nulo), `use-cita-manual-form.ts:68-78` y `app/api/negocio/citas/route.ts` (solo `GET` y `PATCH`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan A T9 — Ronda 2): implementado POST /api/negocio/citas autenticado, selector de profesional elegible, disponibilidad real y eliminado UUID nulo (ejecución viva en navegador real en estado desconocido)`

---

### `INC-08` — Controles simulados o desconectados en Shell (`Header` y `Sidebar`): buscador `⌘K`, campana y selector de sucursal `[FE-13, FE-14, DOC-16]`
- **ID**: `INC-08`
- **Descripción**: Tres controles visibles del panel no ejecutan acción real: (1) `HeaderSearchOverlay` (`Ctrl+K`/`⌘K`) captura `searchQuery` en estado local pero no filtra citas/clientes/servicios ni responde a `Enter`; (2) `HeaderNotifications` inicia siempre con `hasUnreadNotifications = true` (punto naranja visible) aunque solo despliega el mensaje fijo `"Todo al día"`; (3) `SidebarBranchSelector` persiste `agendur_selected_sucursal_id` en `localStorage` y emite `agendur:branch-change`, pero ninguna vista o hook del panel lee esa selección para filtrar datos.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-shell-header.ts:18-63`
  - `apps/web/components/negocio/shell/{Header.tsx:90-131,HeaderSearchOverlay.tsx:13-57,HeaderNotifications.tsx:11-52}`
  - `apps/web/lib/hooks/use-shell-branch.ts:11-70`
  - `apps/web/components/negocio/shell/{SidebarBranchSelector.tsx:20-145,SidebarBranchDropdown.tsx:16-130}`
- **Evidencia de cómo se verificó**: Lectura directa de `use-shell-header.ts:18-23` y resultado `grep -rn "agendur_selected_sucursal_id\|branch-change"` en `apps/web` (solo aparece en `use-shell-branch.ts`, `use-shell-actions.ts` y `LegalPrivacyProcessorsAndCookies.tsx`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto bajo recorte MVP (OPI-01) y filtrado global en código local (Plan A T2 + Plan C T5 — Ronda 1): campana sin punto falso, búsqueda rápida ⌘K conectada y selector de sucursal ("Todas las sedes" / agendur:branch-change) conectado mediante useSelectedBranchId() en Dashboard (dashboard/page.tsx) y Agendas (use-agenda-ui.ts); validación viva en navegador real en estado desconocido`

---

### `INC-09` — Botón `"Continuar con Google"`, `"¿Olvidaste tu contraseña?"` sin acción y falta de validación inline en `/login` `[FE-07, DOC-08]`
- **ID**: `INC-09`
- **Descripción**: En `/login`, el botón `"Continuar con Google"` no tiene `onClick` ni flujo OAuth (contraviniendo `Design-system.md` §6), y `"¿Olvidaste tu contraseña?"` es un `<span>` estático con `cursor-pointer` sin enlace ni flujo de recuperación (`resetPasswordForEmail`). Además, `useLoginForm` no pasa `emailError`/`passwordError` a `LoginFormFields` y solo muestra toasts temporales.
- **Archivos involucrados**:
  - `apps/web/app/(auth)/login/page.tsx:42-53`
  - `apps/web/components/auth/LoginFormFields.tsx:54-56`
  - `apps/web/lib/hooks/use-login-form.ts:7-63`
  - `docs/diseño/Design-system.md:279`
- **Evidencia de cómo se verificó**: Lectura directa de `login/page.tsx:42-45` (`<button type="button" ...>` sin handler) y `LoginFormFields.tsx:54-56`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio` (`bajo` para ocultar Google y validar inline; `medio` para implementar recuperación y OAuth)
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local / recorte MVP OPI-01 (Plan A T3 — Ronda 2; entrega SMTP/Auth en estado desconocido): botón Google deshabilitado ("Próximamente"), validación inline y resetPasswordForEmail en /login`

---

### `INC-10` — Stub de WhatsApp (`console.log`), promesas engañosas de notificaciones y cancelación inoperante en portal cliente `[FE-16, DOC-17, BE-12]`
- **ID**: `INC-10`
- **Descripción**: `enviarNotificacionWhatsApp` en `whatsapp-service.ts` únicamente ejecuta `console.log` y retorna `{ enviado: true }`. Pese a ello, la UI promete envíos reales al cancelar citas (`useCitaDrawerState.ts:68`, `ConfirmDialog.tsx:78`), al pedir teléfono (`BookingStepDatos.tsx:95`) y en la confirmación (`BookingConfirmation.tsx:59,121` promete `"¡Listo! Tu cita está confirmada."` aunque nace `pendiente_pago`, más recordatorio por WhatsApp). Además, el botón `"Cancelar cita"` de `BookingConfirmation` no cancela en servidor ni usa `negocio.politica_cancelacion`: solo muestra texto fijo pidiendo llamar con `"24 hrs"` de antelación.
- **Archivos involucrados**:
  - `apps/web/lib/backend/notificaciones/whatsapp-service.ts:11-21`
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:67-70`
  - `apps/web/components/ui/ConfirmDialog.tsx:75-78`
  - `apps/web/components/cliente/{BookingStepDatos.tsx:95,109, BookingConfirmation.tsx:58-60,101-122}`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx:13-30`
- **Evidencia de cómo se verificó**: Lectura directa de `whatsapp-service.ts:11-20`, `BookingConfirmation.tsx:111-116` y los archivos de cliente/drawer citados.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio` (ajustar copy y cancelación real) / `alto` (integración WhatsApp real)
- **Confianza**: `alta`
- **Estado**: `Resuelto bajo recorte MVP (OPI-01) en código local (Plan A T4 — Ronda 2): eliminado console.log y falso enviado:true en WhatsApp, copy honesto de estado y muestra politica_cancelacion real en portal (integración WhatsApp y autocancelación en línea pospuestas post-MVP)`

---

### `INC-11` — Documentos legales en borrador (`Versión Preliminar v1.0`), 6 campos `<PendingField>` y URLs fallback rotas en backend `[DOC-10, FE-21]`
- **ID**: `INC-11`
- **Descripción**: `/legal/terminos` y `/legal/privacidad` están publicados con `robots: { index: false, follow: false }`, cabecera `Versión Preliminar v1.0 · Septiembre 2026` y 6 bloques `<PendingField>` (`"Por completar:"` razón social, RFC, domicilio fiscal, política CFDI/reembolsos, SLA, fuero y plazo de supresión), además de describir WhatsApp, anticipos y Realtime como activos. Asimismo, `validar-registro.ts` (y `README.md`) usan como fallback `/terminos` y `/privacidad`, rutas inexistentes en Next.js.
- **Archivos involucrados**:
  - `apps/web/app/(landing)/legal/{terminos/page.tsx:10,privacidad/page.tsx:15}`
  - `apps/web/components/landing/{LegalDraftShell.tsx:9-23,111-116, LegalTermsServiceAndPlans.tsx:21,47,75-86, LegalTermsConductAndLaw.tsx:91-94,115-117, LegalPrivacyIntroAndRoles.tsx:56-60, LegalPrivacyArcoAndSecurity.tsx:64-66}`
  - `apps/web/lib/backend/auth/validar-registro.ts:142-145`
- **Evidencia de cómo se verificó**: Lectura directa de los componentes legales, `validar-registro.ts:142-145` y árbol de rutas en `apps/web/app/`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan A T5 — Ronda 2): fallbacks /legal/terminos y /legal/privacidad, indexación habilitada, 0 <PendingField> y copy alineado con funciones activas (revisión final de razón social/RFC fiscal sujeta a confirmación comercial antes de producción)`

---

### `INC-12` — Telemetría cliente de Sentry desconectada, muestreo al 100%, sin `beforeSend` PII y sin `withSentryConfig` `[ARQ-05, BE-13, SEC-14, DOC-23]`
- **ID**: `INC-12`
- **Descripción**: `apps/web/sentry.client.config.ts` define `Sentry.init(...)`, pero ningún archivo lo importa (`0` referencias), no existe `instrumentation-client.ts`, `next.config.ts` no envuelve la app con `withSentryConfig` y `sentry.client.config.ts:4` lee `process.env.SENTRY_DSN` (no expuesto al navegador), dejando desconectada la captura cliente invocada en `error.tsx`, `global-error.tsx` y `lib/query/client.ts`. Además, las configuraciones `client`, `server` y `edge` fijan `tracesSampleRate: 1.0`, omiten `environment`/`enabled` y no implementan `beforeSend` ni `beforeBreadcrumb` para scrubbing de tokens/cookies/PII.
- **Archivos involucrados**:
  - `apps/web/sentry.client.config.ts:1-8`
  - `apps/web/sentry.server.config.ts:1-7`, `apps/web/sentry.edge.config.ts:1-7`
  - `apps/web/instrumentation.ts:1-14`
  - `apps/web/next.config.ts:1-33`
  - `apps/web/app/{error.tsx:43,global-error.tsx:60}`, `apps/web/lib/query/client.ts:28-48`
- **Evidencia de cómo se verificó**: Análisis de grafo de imports confirmó 0 importadores de `sentry.client.config.ts` y lectura completa de las 3 configs Sentry, `instrumentation.ts` y `next.config.ts`. Envío real en vivo contra proyecto Sentry remoto permanece en **`estado desconocido`**.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (código/configuración local) / **`estado desconocido`** (telemetría en vivo)
- **Estado**: `Resuelto en código local (Plan A T10 — Ronda 2; telemetría Sentry en vivo en estado desconocido): instrumentation-client.ts, scrubbing PII y muestreo 0.1 en producción; sin withSentryConfig en next.config.ts para preservar build offline sin source maps`

---

### `INC-13` — Brechas críticas de cobertura unitaria en route handlers (`app/api/**/route.ts`) `[QA-04]`
- **ID**: `INC-13`
- **Descripción**: De los 23 archivos `route.ts` en `apps/web/app/api/`: (1) carecen por completo de test de handler `POST /api/auth/business` y `GET/PUT/DELETE /api/negocio/horarios-especiales`; (2) `GET/POST /api/negocio/suscripcion` y `POST /api/negocio/suscripcion/portal` solo prueban `401` (sin casos `200`/`400` ni `ManualGatewayAdapter` o `returnUrl`); (3) `POST /api/auth/login`, `GET /api/cliente/catalogo`, `GET /api/cliente/disponibilidad`, `POST /api/webhooks/stripe`, `GET /api/negocio/configuracion` y `GET/POST /api/negocio/sucursales` solo validan errores sin happy path `200`; (4) `citas-api.test.ts` mockea siempre `role: "owner"`, omitiendo scoping de `receptionist` y `403` de `professional`.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/{business,login}/route.ts`
  - `apps/web/app/api/negocio/{horarios-especiales,suscripcion,suscripcion/portal,configuracion,sucursales,citas}/route.ts`
  - `apps/web/app/api/cliente/{catalogo,disponibilidad}/route.ts`
  - `apps/web/app/api/webhooks/stripe/route.ts`
  - `apps/web/lib/payments/manual-adapter.ts`
  - `apps/web/tests/{payments,auth,citas-api,horarios-especiales,disponibilidad}.test.ts`
- **Evidencia de cómo se verificó**: Ejecución de `find apps/web/app/api -name 'route.ts' | sort` (23 archivos) y `grep -rn "app/api/" apps/web/tests/` (28 imports en 12 archivos) + lectura de los archivos de test citados.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en alcance Plan A (Plan A T8/T9/T12 — Ronda 2): cubiertos con mocks locales POST /api/auth/business, horarios-especiales, suscripcion + portal, POST /api/negocio/citas + RBAC receptionist/professional y PATCH sucursales (pendientes solo happy paths 200 directos en handler POST /api/auth/login y GET /api/negocio/configuracion)`

---

### `INC-14` — `33` de `40` hooks sin cobertura unitaria y suite UI limitada a `renderToStaticMarkup` sin DOM interactivo `[QA-06]`
- **ID**: `INC-14`
- **Descripción**: `33` de los `40` hooks en `lib/hooks/` (incluyendo `use-booking-wizard`, `use-booking-form`, `use-register-form`, `use-login-form`, `use-onboarding-form`, `use-configuracion-form`, `use-cita-manual-form`, `use-horarios-especiales-state`, `use-personal-mutations`, `use-sucursales-mutations`, `use-shell-actions`) no tienen tests unitarios directos. Además, `24` de `47` archivos de test usan `renderToStaticMarkup` y no hay `@testing-library/react`, `jsdom` ni `happy-dom` en `package.json`, dejando sin probar handlers (`onClick`/`onChange`/`onSubmit`) ni `catch` en cliente (como ocurrió en `URG-05`).
- **Archivos involucrados**:
  - `apps/web/lib/hooks/*.ts` (`33` hooks sin tests)
  - `apps/web/package.json`
  - `apps/web/tests/*.tsx` (`19` archivos `.tsx`) y `5` `.ts` con `renderToStaticMarkup`
- **Evidencia de cómo se verificó**: `ls -1 apps/web/lib/hooks/ | grep -v '^index\.ts$' | wc -l` (`40`) frente a `grep -rn "lib/hooks" apps/web/tests/` (solo 7 hooks importados); `grep -rl "renderToStaticMarkup" apps/web/tests/ | sort` (24 archivos).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`
- **Estado**: `Resuelto en alcance prioritario Plan A / OPI-04 (Plan A T13 — Ronda 2): cubiertos directamente con createRoot+act los 7 hooks críticos (y hooks de shell/configuración/sucursales); hooks secundarios restantes y migración masiva desde renderToStaticMarkup pospuestos post-lanzamiento (OPI-04)`

---

### `INC-15` — CRUD incompleto de Sucursales (sin edición/baja lógica) y Servicios (sin UI de edición) `[DOC-14, FE-17]`
- **ID**: `INC-15`
- **Descripción**: `/api/negocio/sucursales` solo implementa `GET`, `POST` y `DELETE` físico; falta `PATCH` y UI en `SucursalesBranchRow` para editar sucursales o desactivarlas (`activa = false`). Por su parte, `/api/negocio/servicios` sí soporta `PATCH` de todos los campos, pero `SucursalesServiceRow` solo ofrece `Pausar`/`Activar` y `Eliminar` físico sin modal ni botón de edición (`ModalEditarServicio` no existe).
- **Archivos involucrados**:
  - `apps/web/app/api/negocio/sucursales/route.ts:6-58`
  - `apps/web/components/negocio/sucursales/{SucursalesBranchRow.tsx:78-103, SucursalesServiceRow.tsx:63-91, SucursalesModals.tsx:16-38}`
- **Evidencia de cómo se verificó**: Lectura directa de las rutas, filas y directorio `components/negocio/modales/` confirmando ausencia de modales/acciones de edición para sucursales y servicios.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan A T8 — Ronda 2): PATCH /api/negocio/sucursales con baja/reactivación lógica y modales de edición de sucursales y servicios en /sucursales (ejecución viva en navegador real en estado desconocido)`

---

### `INC-16` — Canales Realtime huérfanos sin publicación SQL pese a copy `"en tiempo real"` y ausencia de directorio/API de Clientes `[BE-12, FE-27, ARQ-07, DOC-23]`
- **ID**: `INC-16`
- **Descripción**: `lib/realtime/{citas-channel.ts,presence-channel.ts,index.ts}` (`161` líneas) no tiene consumidores productivos (solo `tests/realtime.test.ts`), y ninguna migración local añade `citas` a `publication supabase_realtime`; sin embargo, `DashboardCitas.tsx:30` anuncia `"en tiempo real"`. Adicionalmente, no existe API ni ruta dedicada `/clientes` para directorio de clientes (solo ficha resumida en `CitaDetailClienteSection.tsx`).
- **Archivos involucrados**:
  - `apps/web/lib/realtime/{index,citas-channel,presence-channel}.ts`
  - `apps/web/components/negocio/dashboard/DashboardCitas.tsx:30`
  - `apps/web/components/negocio/modales/CitaDetailClienteSection.tsx`
- **Evidencia de cómo se verificó**: `grep -rn "realtime\|citas-channel\|presence-channel"` en `app/`, `components/` y `lib/hooks/` devolvió 0 coincidencias; inspección de migraciones en `supabase/migrations/` y árbol de rutas `apps/web/app/(negocio)/`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto bajo recorte MVP (OPI-01) en código local (Plan A T1 — Ronda 2): retirado copy "en tiempo real" en DashboardCitas y DashboardCitasEmpty; directorio /clientes y publicación SQL supabase_realtime quedan fuera de alcance MVP`

---

### `INC-17` — Ausencia de `.env.example` documentado y configuración local Auth permisiva en `supabase/config.toml` `[SEC-15, DOC-25, ARQ-05]`
- **ID**: `INC-17`
- **Descripción**: No existe archivo `.env.example` en la raíz ni en `apps/web/` (pese a estar permitido en `.gitignore`), dificultando la configuración canónica entre variables legadas (`STRIPE_PRICE_EMPRENDEDOR_*`) y nuevas (`STRIPE_PRICE_STARTER_*`). En `supabase/config.toml` (entorno local) figuran `minimum_password_length = 6`, `enable_confirmations = false`, `[auth.captcha]` deshabilitado y `[auth.mfa.totp]` deshabilitado. El estado de los secretos reales en despliegue y de Auth remoto permanece en **`estado desconocido`**.
- **Archivos involucrados**:
  - `.gitignore:43-46`
  - `supabase/config.toml:154-234,295-311`
  - `apps/web/lib/payments/plans.ts:14-52`
- **Evidencia de cómo se verificó**: Búsqueda `find ... -name ".env*"` y `ls -la` sin resultados en raíz ni `apps/web/`; lectura directa de `supabase/config.toml` y `plans.ts`. Secretos en producción y configuración Auth remota en **`estado desconocido`**.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (local) / **`estado desconocido`** (remoto)
- **Estado**: `Resuelto en config local (Plan A T11 — Ronda 2; secretos reales en despliegue y Auth Dashboard remoto en estado desconocido): creado .env.example en raíz y minimum_password_length = 8 en supabase/config.toml`

---

### `INC-18` — Sin escaneo automatizado de vulnerabilidades (CVEs/SCA) en CI ni auditoría online de dependencias `[SEC-18]`
- **ID**: `INC-18`
- **Descripción**: `.github/workflows/ci.yml` solo ejecuta `lint`, `test` y `build` sin paso de auditoría de dependencias ni análisis SCA. Las versiones bloqueadas en `bun.lock` (`next@16.3.4`, `react@19.2.8`, `@sentry/nextjs@10.73.0`, `@supabase/supabase-js@2.116.0`, `@supabase/ssr@0.12.6`, `stripe@22.6.1`) no pudieron contrastarse con `bun audit` ni bases de advisories por restricción de red local.
- **Archivos involucrados**:
  - `.github/workflows/ci.yml:1-19`
  - `package.json`, `apps/web/package.json`, `bun.lock`
- **Evidencia de cómo se verificó**: Lectura completa de `.github/workflows/ci.yml:1-19` y lectura de versiones resueltas en `bun.lock`; `bun audit` no ejecutado offline.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `estado desconocido`
- **Estado**: `Resuelto en configuración CI local (Plan A T11 — Ronda 2; ejecución bun audit online en estado desconocido): añadido "bun audit --audit-level=high" en .github/workflows/ci.yml sin ejecución local por entorno offline`

---

## B. URGENTE

### `URG-01` — Webhooks de Stripe fail-open sin `STRIPE_WEBHOOK_SECRET`, idempotencia no atómica y activación sin verificar pago `[BE-01, SEC-02, DOC-01, DOC-02]`
- **ID**: `URG-01`
- **Descripción**: `processStripeWebhookEvent` presenta cuatro fallos graves para facturación real en 15 días: (1) si falta `STRIPE_WEBHOOK_SECRET` (incluso en producción), omite la firma devolviendo `{ received: true, event: "unverified", handled: false }` y `POST /api/webhooks/stripe` responde HTTP `200 OK`; (2) realiza `SELECT` en `stripe_webhook_events`, muta `suscripciones` y hace `INSERT` al final, permitiendo doble ejecución ante entregas concurrentes; (3) `checkout.session.completed` marca `estado: "active"` sin validar `session.payment_status` ni `sub.status` y continúa aunque falle `stripe.subscriptions.retrieve`; (4) `customer.subscription.updated`, `deleted` e `invoice.payment_failed` no usan `.select("id")` ni verifican filas afectadas (silenciando eventos desordenados como `handled: true`), falta handler para `invoice.paid`/`invoice.payment_succeeded` y eventos sin `negocioId`/`subId` retornan `handled: true`.
- **Archivos involucrados**:
  - `apps/web/lib/payments/stripe-webhooks.ts:28-37,49-75,91-151,162-226`
  - `apps/web/app/api/webhooks/stripe/route.ts:10-30`
  - `supabase/migrations/20260926214841_wave1_create_stripe_webhook_events.sql:11-22`
- **Evidencia de cómo se verificó**: Lectura directa de `stripe-webhooks.ts:28-226` y `webhooks/stripe/route.ts:10-30` (ausencia de guardia `NODE_ENV`, deduplicación `SELECT` -> efecto -> `INSERT` y mutaciones sin comprobar `rows`).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código/SQL (validación remota/runtime en estado desconocido)`

---

### `URG-02` — Fallback fail-open de Cloudflare Turnstile a clave de prueba en cualquier entorno y ruptura cliente/servidor `[BE-09, SEC-01, DOC-03]`
- **ID**: `URG-02`
- **Descripción**: `verifyTurnstileToken` usa `process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY || TURNSTILE_TEST_SECRET_KEY` (`"1x0000000000000000000000000000000AA"`) sin restringir a `test`/`development`, y `TurnstileWidget` hace fallback a `TURNSTILE_TEST_SITE_KEY`. Si falta la variable en producción, `POST /api/auth/register` acepta cualquier token no vacío sin validación anti-bot real. Además, el `fetch` a `siteverify` no define `AbortSignal.timeout` ni valida `data.hostname`/`data.action`, y `TurnstileWidget.tsx` (`"use client"`) importa del mismo módulo servidor que contiene la clave secreta de pruebas.
- **Archivos involucrados**:
  - `apps/web/lib/security/turnstile.ts:17-27,44-73`
  - `apps/web/components/security/TurnstileWidget.tsx:4,46-48`
  - `apps/web/app/api/auth/register/route.ts:47-65`
- **Evidencia de cómo se verificó**: Lectura directa de `turnstile.ts:25-26` y `TurnstileWidget.tsx:4,46-48`. Presencia efectiva de `CLOUDFLARE_TURNSTILE_SECRET_KEY` en despliegue remoto permanece en **`estado desconocido`**.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (código local) / **`estado desconocido`** (variable en producción)
- **Estado**: `Resuelto en código/SQL (validación remota/runtime en estado desconocido)`

---

### `URG-03` — Plan `business` a `$0 MXN` en fallback Checkout, bloqueo inmediato a `paused` vía pasarela manual, bypass `free` y errores DB ocultos `[BE-10, SEC-03, DOC-18]`
- **ID**: `URG-03`
- **Descripción**: `PLANES_CONFIG.business` define `limite_sucursales: 999`, `limite_profesionales: 999`, `precio_mensual_mxn: 0` y `precio_anual_mxn: 0`; si faltan `STRIPE_PRICE_BUSINESS_*`, `buildSubscriptionCheckoutLineItem` genera checkout recurrente de `unit_amount: 0`. Adicionalmente, `ManualGatewayAdapter.registrarSolicitudPago` sobrescribe con `upsert` cualquier suscripción vigente (`active` o `trialing`) a `estado: "paused"` (bloqueando citas hasta activación manual sin UI), `isSubscriptionActive` permite bypass incondicional si `plan_nombre === "free"`, y `getSubscriptionUsage`/`portal/route.ts`/`obtenerNegocioParaSuscripcion` ocultan errores DB devolviendo `0`, `400` o `404` (`PAY-05`).
- **Archivos involucrados**:
  - `apps/web/lib/payments/plans.ts:37-52`
  - `apps/web/lib/payments/stripe-client.ts:104-132`
  - `apps/web/lib/payments/guards.ts:20-47`
  - `apps/web/lib/payments/manual-adapter.ts:46-94`
  - `apps/web/lib/payments/index.ts:74-90`
  - `apps/web/lib/payments/suscripcion-negocio.ts:36-44,103-121`
  - `apps/web/app/api/negocio/suscripcion/portal/route.ts:17-32`
- **Evidencia de cómo se verificó**: Lectura directa de `plans.ts:38-52`, `stripe-client.ts:113-131`, `manual-adapter.ts:60-85`, `guards.ts:20-47`, `payments/index.ts:74-90` y `portal/route.ts:17-32`.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-04` — `proxy.ts` omite protección de 4 rutas privadas, falla fail-open sin variables Supabase y `(negocio)/layout.tsx` carece de guard servidor `[ARQ-03, FE-01, SEC-05, DOC-05, BE-15]`
- **ID**: `URG-04`
- **Descripción**: `apps/web/proxy.ts:69-74` solo exige sesión en `/dashboard`, `/agendas`, `/onboarding` y `/sucursales`, omitiendo `/personal`, `/configuracion`, `/pagos` y `/reportes`. Como `app/(negocio)/layout.tsx` es `"use client"` sin redirección ante `401`, usuarios anónimos descargan el shell HTML/JS completo y visualizan los datos simulados de `/pagos` y `/reportes`. Además, `proxy.ts:28` condiciona la validación a `if (supabaseUrl && supabaseKey)` sin `else` de denegación (fail-open si faltan env vars fuera de `test`).
- **Archivos involucrados**:
  - `apps/web/proxy.ts:28-105`
  - `apps/web/app/(negocio)/layout.tsx:1-80`
  - `apps/web/app/(negocio)/{personal/PersonalView.tsx,configuracion/ConfiguracionView.tsx,pagos/page.tsx,reportes/page.tsx}`
- **Evidencia de cómo se verificó**: Lectura directa de `proxy.ts:28,69-102` y contraste con los 8 segmentos bajo `apps/web/app/(negocio)/`.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-05` — Eliminación de colaborador en `/personal` oculta errores del servidor y reporta éxito falso `[FE-02, DOC-12, QA-06, QA-09]`
- **ID**: `URG-05`
- **Descripción**: En `use-personal-mutations.ts`, `handleEliminarColaborador` captura cualquier fallo de `deleteProfesional.mutateAsync(colab.id)` en un `catch (err: unknown)` que ignora `err` (marcado como warning por ESLint), elimina igualmente al colaborador del estado local y muestra `notify.success("Colaborador eliminado", ...)`. Si el backend rechaza con `403`, `409` o `500`, el usuario cree que la baja fue exitosa hasta recargar la página.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-personal-mutations.ts:63-78`
- **Evidencia de cómo se verificó**: Lectura directa de `use-personal-mutations.ts:63-78` y salida de ESLint: `use-personal-mutations.ts:72:14 warning 'err' is defined but never used`.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-06` — Reserva pública con `"Cualquier profesional disponible"` falla con `409` si el primer profesional está ocupado `[FE-05]`
- **ID**: `URG-06`
- **Descripción**: En `/reserva/[negocioSlug]`, el selector inicia en `""` (`"Cualquier profesional disponible"`). `useDisponibilidad` muestra los horarios libres de cualquier especialista elegible, pero al confirmar `useBookingForm` resuelve `profIdFinal = profesionalActivo?.id || profesionalesDisponibles[0]?.id`. Si el primer profesional del arreglo no labora o ya tiene cita en esa franja (aunque otro sí esté libre), `POST /api/cliente/reservas` rechaza la reserva con conflicto `409`.
- **Archivos involucrados**:
  - `apps/web/components/cliente/BookingStepHora.tsx:60-74`
  - `apps/web/components/cliente/BookingPortal.tsx:34-42,57-60`
  - `apps/web/lib/hooks/use-booking-form.ts:51-61`
- **Evidencia de cómo se verificó**: Lectura directa de `use-booking-form.ts:51,61` (`const profIdFinal = profesionalActivo?.id || profesionalesDisponibles[0]?.id;`).
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-07` — Suite E2E Playwright sin scripts/CI, configuraciones divergentes y `booking.pw.ts` roto estáticamente `[QA-02, FE-28, ARQ-06]`
- **ID**: `URG-07`
- **Descripción**: `@playwright/test` (`^1.63.0`) carece de script en `package.json` y de job en `.github/workflows/ci.yml`, y coexisten dos configuraciones incompatibles (`playwright.config.ts` en `:3107` con `webServer` y `e2e/playwright-existing.config.ts` en `:3000` sin `webServer`), ambas atadas a `channel: "chrome"`. Además, `e2e/booking.pw.ts` está roto frente al código actual: (1) navega a `/onboarding` (línea `80`) sin sesión real en cookies tras mockear `/api/auth/register`, por lo que `proxy.ts` redirige a `/login`; (2) manipula los inputs `sr-only` de `BookingHiddenInputs` sin avanzar con `"Continuar"`, dejando `#paso-datos` oculto (`display: none`) y bloqueando `"Nombre"`; (3) selecciona `Servicio` antes que `Fecha`, cuando `useBookingWizard.handleSelectFecha` resetea `servicioId`.
- **Archivos involucrados**:
  - `apps/web/e2e/{booking.pw.ts:25-115, booking-branches.pw.ts, playwright-existing.config.ts}`
  - `apps/web/playwright.config.ts`, `apps/web/package.json`, `.github/workflows/ci.yml`
  - `apps/web/proxy.ts:69-101`
  - `apps/web/components/cliente/{BookingPortal,BookingHiddenInputs,BookingStepDatos:55}.tsx`
  - `apps/web/lib/hooks/use-booking-wizard.ts:31,59-65`
- **Evidencia de cómo se verificó**: Inspección estática de todos los archivos citados; `which google-chrome chromium chromium-browser` -> `NO_SYSTEM_CHROME`; `ls ~/.cache/ms-playwright` -> `NO_MS_PLAYWRIGHT_CACHE`; `grep -rn "e2e\|playwright" package.json apps/web/package.json .github/` solo halló `"@playwright/test": "^1.63.0"`. Ejecución en navegador real queda en **`estado desconocido`**.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta` (incompatibilidades estáticas) / **`estado desconocido`** (ejecución real en navegador)
- **Estado**: `Resuelto en código/SQL (validación remota/runtime en estado desconocido)`

---

### `URG-08` — Cookies de sesión `httpOnly: true` bloquean `createBrowserClient` (subida de Storage, Realtime y detección en `not-found.tsx`) `[BE-03, SEC-07, FE-15]`
- **ID**: `URG-08`
- **Descripción**: `proxy.ts` y `lib/supabase/server.ts` fuerzan `httpOnly: true` en todas las cookies `sb-*`. Sin embargo, `createBrowserClient` (`lib/supabase/client.ts`) lee exclusivamente `document.cookie` para obtener el JWT. Como consecuencia en sesiones reales vía `/api/auth/login` o `/api/auth/callback`: (1) `ImageUploadButton.tsx` (subida de logos y avatares a `logos-negocios`/`avatars-profesionales`) envía peticiones como `anon` y falla RLS de Storage (`20260930015410`); (2) `lib/realtime/citas-channel.ts` opera como `anon`; (3) `app/not-found.tsx` llama `createClient().auth.getSession()`, obteniendo siempre `null` y ocultando el botón `"Ir a mi panel"`.
- **Archivos involucrados**:
  - `apps/web/lib/supabase/{server.ts:62-69, client.ts:14-26}`
  - `apps/web/proxy.ts:48-55`
  - `apps/web/app/not-found.tsx:14-54`
  - `apps/web/components/negocio/ImageUploadButton.tsx:45-52`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabNegocio.tsx:63-65`
  - `apps/web/components/negocio/modales/ColaboradorModalEditExtras.tsx:38-44`
  - `apps/web/lib/realtime/citas-channel.ts:24-40`
  - `supabase/migrations/20260930015410_wave3_role_storage_policies.sql:59-139`
  - `apps/web/node_modules/@supabase/ssr/dist/module/cookies.js:76-84,162-165,193-206`
- **Evidencia de cómo se verificó**: Lectura directa de `cookies.js` (`parse(document.cookie)`), contraste con `httpOnly: true` en `server.ts:64`/`proxy.ts:50`, lectura de `not-found.tsx:20-26` y observación de que `verify-wave3-remote.ts:268-275` solo probó subida usando `signInWithPassword` en memoria de Node, no cookies de navegador.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código/SQL (validación remota/runtime en estado desconocido)`

---

### `URG-09` — Alta, edición y asignación de servicios de profesionales/personal sin atomicidad ni compensación verificada `[BE-04, DOC-12]`
- **ID**: `URG-09`
- **Descripción**: Las operaciones de profesionales y personal no son transaccionales (`OP-01`, `OP-02`, `OP-07`): (1) `crearProfesional` si falla `profesional_servicios.insert` solo hace `console.error` y devuelve `201` reportando `serviciosIds` no guardados; (2) `actualizarProfesional` actualiza `profesionales` antes de `asignarServiciosProfesional`, la cual ejecuta `DELETE` de todas las relaciones antes de insertar las nuevas (un error en `INSERT` deja al profesional sin servicios y responde `500`), e ignora silenciosamente IDs de servicios ajenos/inexistentes; (3) `actualizarProfesional` no traduce `23503` ni `23505` a `409` (arroja `500`); (4) `agregarPersonal` ignora el error del `delete` compensatorio si falla `profesional_servicios.insert`.
- **Archivos involucrados**:
  - `apps/web/lib/backend/profesionales/{crear-profesional.ts:150-163,191-221, actualizar-profesional.ts:107-152,200-221, asignar-servicios.ts:8-55}`
  - `apps/web/lib/backend/personal/{agregar-personal.ts:125-140, actualizar-personal.ts:132-134}`
- **Evidencia de cómo se verificó**: Lectura directa de todas las funciones y líneas citadas en `profesionales/*` y `personal/*`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-10` — Notas internas rotas de extremo a extremo, `PATCH /api/negocio/citas` sin máquina de estados ni `23P01`, `GET` con fechas `500` y drawer desactualizado `[BE-05, FE-19, DOC-04]`
- **ID**: `URG-10`
- **Descripción**: (1) `CitaDetailTicketSection` y `useCitaDrawerState` inicializan notas desde `cita.notas_cliente` (en vez de `notas_internas`) y envían `{ citaId, notas }` sin `nuevoEstado`; `actualizarEstadoCitaNegocio` ignora `notas` y responde `400 INVALID_ESTADO` (además `20260930015324:147` omite `GRANT UPDATE (notas_internas)`). (2) `PATCH` carece de máquina de estados (permite pasar `cancelada`/`completada` a `confirmada`) y no traduce `23P01` (exclusión GiST) a `409`, devolviendo `500`. (3) `GET` solo valida fecha con regex permitiendo fechas imposibles (`2026-02-31` -> `500`). (4) `CitaDetailDrawer` conserva la instantánea `ui.selectedCita` tras mutar estado (mostrando estado/botones obsoletos), sigue mostrando `"Confirmar cita"` en citas terminadas, omite el botón `"No asistió"`, y `useAgendaUi` inicializa `selectedDate` antes de recibir `negocio.zona_horaria`.
- **Archivos involucrados**:
  - `apps/web/lib/backend/reservas/citas-negocio.ts:73-84,112-171`
  - `apps/web/lib/hooks/{use-negocio-citas.ts:32-58, use-cita-drawer-state.ts:17-28,44-58, use-agenda-ui.ts:7-11}`
  - `apps/web/app/(negocio)/agendas/page.tsx:81-89`
  - `apps/web/components/negocio/modales/{CitaDetailTicketSection.tsx:89-118, CitaDetailDrawer.tsx:96-127}`
  - `supabase/migrations/20260930015324_wave3_role_rls_grants.sql:147`
  - `supabase/migrations/20260927174725_wave2_citas_v2_integrity_snapshots.sql:295-299`
- **Evidencia de cómo se verificó**: Lectura directa de hooks, drawer, `citas-negocio.ts` y migraciones SQL citadas.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto y verificado en código y SQL remoto (dolpnpuycjfppflcqexe)`

---

### `URG-11` — `/configuracion` descarta silenciosamente 4 campos editables al guardar y mezcla plantillas/pestañas `[FE-08, DOC-08]`
- **ID**: `URG-11`
- **Descripción**: En `/configuracion`, `"Políticas y Reservas"` edita `anticipacionMinima` y `anticipacionMaxima`, y `"Plantillas de recordatorios"` edita un mensaje por `tipoPlantilla`. Sin embargo: (1) `useConfiguracionForm.handleSave` omite `anticipacionMinima`, `anticipacionMaxima`, `plantillaWhatsApp` y `plantillaSMS` del payload `PUT /api/negocio/configuracion` (que tampoco existen en BD) y muestra `"Configuración guardada"` mientras los descarta; (2) las 3 opciones de `tipoPlantilla` comparten un único estado de texto; (3) el botón `"Guardar cambios"` se muestra y ejecuta el `PUT` también en `"Usuarios y roles"` y `"Plan y facturación"`.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-configuracion-form.ts:33-44,68-81`
  - `apps/web/components/negocio/configuracion/{ConfiguracionTabHorarios.tsx:100-147, ConfiguracionTabRecordatorios.tsx:22-138, ConfiguracionForm.tsx:101-106}`
  - `apps/web/lib/backend/configuracion/configuracion.ts:69-160`
- **Evidencia de cómo se verificó**: Lectura directa del payload en `use-configuracion-form.ts:68-80` frente a `configuracion.ts:69-160` y los tabs de configuración.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-12` — Dashboard fabrica KPIs ficticios sin citas (`78%`, `2.4%`, `+12.5%`), mezcla ingresos históricos y usa hora del navegador `[FE-09]`
- **ID**: `URG-12`
- **Descripción**: Cuando un negocio tiene `0` citas, el dashboard reporta `Tasa de ocupación = 78% ("Ocupación óptima")`, `Tasa de inasistencias = 2.4%` y `tendenciaIngresos = "+12.5%"`. Con citas reales, `getDashboardOccupancy` fuerza un piso de `55%` y techo `96%`, `getDashboardAbsences` devuelve `"2.4%"` cuando hay `0` canceladas, y `"Ingresos del mes"` cae al total histórico si el mes actual suma `$0` habiendo meses previos. Además, las series usan `new Date()` del navegador en lugar de `negocio.zona_horaria`.
- **Archivos involucrados**:
  - `apps/web/lib/utils/dashboard-metrics.ts:30,42,47-71`
  - `apps/web/lib/utils/dashboard-series.ts:3-51`
  - `apps/web/app/(negocio)/dashboard/page.tsx:45-54`
- **Evidencia de cómo se verificó**: Lectura directa de `dashboard-metrics.ts:47-69` (`if (citas.length === 0) return 78; ... Math.min(Math.max(..., 55), 96)`) y `dashboard-series.ts`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-13` — Dashboard renderiza UUIDs crudos de sucursal y servicio en la tabla y tarjetas de citas `[FE-10]`
- **ID**: `URG-13`
- **Descripción**: `DashboardCitasViews`, `DashboardCitaRow` y `DashboardCitaCard` no reciben los mapas de nombres de `sucursales` y `servicios` desde `dashboard/page.tsx` y muestran directamente `cita.sucursal_id` y `cita.servicio_id` (UUIDs de PostgreSQL), rompiendo la legibilidad de la vista principal en escritorio y móvil.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/dashboard/page.tsx:90-94`
  - `apps/web/components/negocio/dashboard/{DashboardCitasViews.tsx:10-43, DashboardCitaRow.tsx:40,46, DashboardCitaCard.tsx:47,57}`
- **Evidencia de cómo se verificó**: Lectura directa de `DashboardCitaRow.tsx:40,46` (`{cita.sucursal_id ?? cita.sucursalId ?? "—"}` y `{cita.servicio_id ?? cita.servicioId ?? "—"}`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-14` — Validación de teléfono incompatible con el placeholder `+52 55 1234 5678` y el backend `[FE-11]`
- **ID**: `URG-14`
- **Descripción**: En `BookingStepDatos.tsx`, el campo teléfono muestra `placeholder="+52 55 1234 5678"` (con espacios) junto a `pattern="\+?[1-9][0-9]{7,14}"` (sin espacios) y sin normalizar antes de enviar. Cualquier cliente que siga el formato del placeholder es rechazado por HTML5 o recibe HTTP `400` de `POST /api/cliente/reservas`. En `ModalCitaManualClientFields.tsx` falta validación cliente y falla igualmente con `400` si recepción ingresa espacios o guiones.
- **Archivos involucrados**:
  - `apps/web/components/cliente/BookingStepDatos.tsx:88-93`
  - `apps/web/lib/hooks/use-booking-form.ts:66`
  - `apps/web/components/negocio/modales/ModalCitaManualClientFields.tsx:81-91`
  - `apps/web/lib/hooks/use-cita-manual-form.ts:76`
  - `apps/web/app/api/cliente/reservas/route.ts:62`
- **Evidencia de cómo se verificó**: Lectura directa de `BookingStepDatos.tsx:89-93` y `cliente/reservas/route.ts:62` (`/^\+?[1-9]\d{7,14}$/`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-15` — Fuga de modo oscuro (`.dark`) sobre el portal público claro y contraste insuficiente (`2.73:1`) en tickets `[FE-06, DOC-21]`
- **ID**: `URG-15`
- **Descripción**: `ThemeProvider` añade `.dark` sobre `<html>` (cambiando `--surface` a `#1f1926`, `--surface-alt` a `#241d2c` y `--text-primary` a `#f1ece2`), mientras `/reserva/[negocioSlug]` fija fondo claro (`--paper` `#F3EEDF` o `#FFFFFF`). En `BookingMobileBar` (`bg-[#FFFFFF]` + `text-text-primary`), el texto queda `#f1ece2` sobre blanco `#FFFFFF` si antes se activó el modo oscuro; lo mismo ocurre en `BookingConfirmationTicket`, `BookingStepFecha` (`bg-surface`) y `BookingPortal` (`text-text-primary`). Además, `BookingSummaryTicket` y `BookingConfirmationTicket` usan `text-[#A39C8C]` sobre `#FFFFFF` (contraste `2.73:1` documentado en `Design-system.md` §3.4).
- **Archivos involucrados**:
  - `apps/web/components/cliente/{BookingPortal.tsx:75, BookingMobileBar.tsx:29-38, BookingStepFecha.tsx:44-49, BookingConfirmationTicket.tsx:28-44,51-95, BookingSummaryTicket.tsx:25-120, PortalSkeletons.tsx:19}`
  - `docs/diseño/Design-system.md:319,539-545`
- **Evidencia de cómo se verificó**: Lectura directa de clases Tailwind y variables CSS en `BookingMobileBar.tsx:29-33`, `BookingConfirmationTicket.tsx:38-40` y `BookingPortal.tsx:75`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-16` — Acceso `authenticated` directo a PostgREST permite omitir límites de suscripción y validaciones backend `[SEC-04]`
- **ID**: `URG-16`
- **Descripción**: Aunque `anon` está cerrado, `authenticated` conserva `GRANT INSERT` y `UPDATE` directos sobre `negocios`, `sucursales`, `profesionales`, `colaboradores`, `servicios`, `citas`, `clientes`, `horarios_*` y `excepciones_horario_*`. Un usuario autenticado puede obtener su JWT vía `/auth/v1/token` usando `NEXT_PUBLIC_SUPABASE_ANON_KEY` y llamar directo a PostgREST para saltarse `assertActiveSubscription`, cuotas de `limite_sucursales`/`limite_profesionales` (incluyendo reactivación de `activa`/`activo`), creación de suscripción inicial y validaciones backend.
- **Archivos involucrados**:
  - `supabase/migrations/20260930015324_wave3_role_rls_grants.sql:123-158,166-170,186-232,323-330`
  - `supabase/migrations/20260926214630_wave1_close_anonymous_data_api.sql:32-49`
- **Evidencia de cómo se verificó**: Inspección de los `GRANT INSERT`/`UPDATE` y políticas RLS en `20260930015324` frente a los Route Handlers que operan con `createAdminClient()` (salvo `PUT /api/auth/profile`). Estado aplicado efectivo en Postgres remoto en **`estado desconocido`**.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta` (definición en migraciones locales y verificado en vivo en `dolpnpuycjfppflcqexe`)
- **Estado**: `Resuelto y verificado en código y SQL remoto (dolpnpuycjfppflcqexe)`

---

### `URG-17` — Bypass de rate limiting por spoofing IP, pipeline Redis no atómico, memoria local y rutas públicas sin límite `[SEC-06, DOC-09, BE-13]`
- **ID**: `URG-17`
- **Descripción**: `getClientIp` confía sin política de proxy confiable en `cf-connecting-ip`, `x-real-ip` y `x-forwarded-for`, permitiendo evadir límites rotando cabeceras. `checkRateLimit` concatena siempre `:${ip}` incluso en claves de negocio (`negocio:checkout:${negocio.id}`), el pipeline Upstash ejecuta `ZCARD` y `ZADD` de forma no atómica (insertando incluso tras exceder el límite), si falta Redis o falla la llamada cae silenciosamente a `memoryStore` por proceso, y `/api/cliente/catalogo` y `/api/cliente/disponibilidad` carecen de rate limit.
- **Archivos involucrados**:
  - `apps/web/lib/security/rate-limit.ts:26-138`
  - `apps/web/lib/payments/suscripcion-negocio.ts:124-149`
  - `apps/web/app/api/auth/{login/route.ts:13-40, register/route.ts:10-37, account/route.ts:16-29}`
  - `apps/web/app/api/cliente/{reservas/route.ts:13-25, catalogo/route.ts:10-106, disponibilidad/route.ts:10-54}`
  - `apps/web/tests/security.test.ts:446-476`
- **Evidencia de cómo se verificó**: Lectura directa de `rate-limit.ts:44-106`, confirmación en `security.test.ts:446-476` y lectura de `catalogo/route.ts` y `disponibilidad/route.ts`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código/SQL (validación remota/runtime en estado desconocido)`

---

### `URG-18` — Inconsistencia RBAC de `manager` en `/api/negocio/profesionales` y falta de validación en `avatar_url`, `email` y `serviciosIds` `[SEC-08]`
- **ID**: `URG-18`
- **Descripción**: `ROLE_CAPABILITIES` reserva `staff:write` solo para `owner`, bloqueando a `manager` en `/api/negocio/personal`; sin embargo, `POST`, `PATCH` y `DELETE /api/negocio/profesionales` exigen `"branches:write"` (concedido a `manager`), permitiendo que un gerente cree, reactive o elimine profesionales. Adicionalmente, `crearProfesional` y `actualizarProfesional` solo aplican `.trim()` a `avatar_url` (sin validar esquema `https://`/`/` ni longitud, a diferencia de `configuracion.ts:102-110`), omiten validar formato de `email` y pasan `serviciosIds` sin validar formato UUID.
- **Archivos involucrados**:
  - `apps/web/lib/auth/negocio-access.ts:43-51`
  - `apps/web/app/api/negocio/profesionales/route.ts:36-93`
  - `apps/web/lib/backend/profesionales/{crear-profesional.ts:34,145-189, actualizar-profesional.ts:107-141,214, asignar-servicios.ts:8-20}`
  - `apps/web/components/negocio/modales/ColaboradorModalEditExtras.tsx:25-31`
- **Evidencia de cómo se verificó**: Comparación directa de `negocio-access.ts:43-51` con `profesionales/route.ts:38,55,72` y lectura de `crear-profesional.ts:160-163` / `actualizar-profesional.ts:131-141`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-19` — Horarios especiales lanza `RangeError` (`500`) con fechas imposibles, `GET` silencia inválidas y RPCs sin `FOR UPDATE` `[BE-06, DOC-18]`
- **ID**: `URG-19`
- **Descripción**: `validDate` (`lib/schedules/special.ts:16-19`) invoca `new Date(...).toISOString()` sin validar `!Number.isNaN(Date.parse(...))`; fechas como `2026-99-99` disparan `RangeError` (`500` en lugar de `400`, `OP-03`). En `GET /api/negocio/horarios-especiales`, una fecha inválida (`fecha=abc` o `2026-02-31`) se transforma en `null` devolviendo todas las excepciones sin `400`. Además, las RPCs `replace_special_schedule` y `replace_professional_schedule` ejecutan `DELETE` + `INSERT` sin bloqueo `FOR UPDATE` (a diferencia de `replace_branch_schedule`), permitiendo errores `23P01`/`23505` bajo concurrencia.
- **Archivos involucrados**:
  - `apps/web/lib/schedules/special.ts:16-19`
  - `apps/web/app/api/negocio/horarios-especiales/route.ts:43-60,93,116`
  - `apps/web/lib/utils/business-date.ts:18-24`
  - `supabase/migrations/{20260930185245_replace_special_schedule.sql:19-115, 20261001033357_replace_professional_schedule.sql:19-80}`
- **Evidencia de cómo se verificó**: Lectura directa de `special.ts:16-19`, `horarios-especiales/route.ts:52` y las dos migraciones SQL citadas.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código/SQL (validación remota/runtime en estado desconocido)`

---

### `URG-20` — Disponibilidad pública ofrece slots de profesionales sin M:N (imposibles de reservar) y silencia errores DB/UUID como `[]` `[BE-07, DOC-18]`
- **ID**: `URG-20`
- **Descripción**: Cuando `obtenerDisponibilidad` no recibe `profesionalId` y `profesional_servicios` está vacío, retorna todos los profesionales activos de la sucursal; sin embargo, `crearReservaCita` y `create_booking_transactional` rechazan reservar sin relación en `profesional_servicios` (`400 INVALID_BOOKING_SELECTION`). Asimismo, `disponibilidad/route.ts` no valida UUID y `disponibilidad.ts`, `cliente/catalogo/route.ts` y `getNegocioSucursalesIds` silencian `.error` (incluyendo `22P02` o fallos DB) devolviendo `[]` (`OP-04`), y `disponibilidad.ts:77-85` no filtra `servicios` por `negocio_id`.
- **Archivos involucrados**:
  - `apps/web/lib/backend/reservas/{disponibilidad.ts:30-39,77-85,95-135, crear-reserva.ts:97-102,146-155}`
  - `apps/web/app/api/cliente/{disponibilidad/route.ts:10-54, catalogo/route.ts:38-80}`
  - `apps/web/lib/backend/profesionales/consultar-profesionales.ts:4-12`
  - `supabase/migrations/20260930200132_drop_citas_legacy_columns.sql:395-400`
- **Evidencia de cómo se verificó**: Lectura directa de los módulos de reservas/catálogo y contraste con `20260930200132:395-400`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-21` — Cookie `agendur_business` sobrevive a `logout` y callback PKCE, causando `403 BUSINESS_ACCESS_DENIED` `[BE-08, DOC-11]`
- **ID**: `URG-21`
- **Descripción**: `POST /api/auth/logout` solo borra cookies `sb-*` o con `auth`/`token` en su nombre, y `GET /api/auth/callback` no limpia `agendur_business` (a diferencia de `login/route.ts:78`). Si otro usuario (o otra cuenta en el mismo navegador) inicia sesión vía PKCE, `resolveNegocioAccess` lee la cookie heredada y lanza `403 BUSINESS_ACCESS_DENIED` sin fallback (`I-01`), rompiendo `/api/auth/me` y todo el panel.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/{logout/route.ts:22-45, callback/route.ts:20-27}`
  - `apps/web/lib/auth/negocio-access.ts:169-173`
- **Evidencia de cómo se verificó**: Lectura directa de `logout/route.ts:26-30`, `callback/route.ts:22-27` y `negocio-access.ts:171-172`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-22` — Ruta borrador `/cards` y grupo con errata `(beneificios)` expuestos públicamente con comentarios de desarrollo `[ARQ-01, FE-21, DOC-27]`
- **ID**: `URG-22`
- **Descripción**: Existen las rutas públicas `/beneficios` y `/cards` dentro de una carpeta con errata `app/(beneificios)/`, conservando comentarios borrador (`// archivo de cards como referencia base de dj, mañana le continuo`) y `//DJ say:` en `components/beneficios/index.ts:1-3` (que `docs/BUGS.MD` declaraba resueltos), usando además un dominio `components/beneficios/` no listado en `REGLAS_FRONTEND.md`. Dejar `/cards` accesible en producción expone pantallas de referencia inacabadas.
- **Archivos involucrados**:
  - `apps/web/app/(beneificios)/{layout.tsx:1-9, beneficios/page.tsx:1-27, cards/layout.tsx:1-8, cards/page.tsx:1-28}`
  - `apps/web/components/beneficios/index.ts:1-3`
  - `docs/reglas/REGLAS_FRONTEND.md:97,136`, `docs/BUGS.MD:25-27`
- **Evidencia de cómo se verificó**: Lectura directa de los archivos en `app/(beneificios)/` y `components/beneficios/index.ts`; `grep -rnE "beneificios|beneficios|/cards"` confirmó que `/cards` no tiene enlaces internos.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-23` — Ciclos masivos de dependencias (SCC de 42 archivos) e inversión de capas en frontend `[ARQ-04]`
- **ID**: `URG-23`
- **Descripción**: Existe un ciclo fuertemente conexo (SCC) de **42 archivos** entre `lib/hooks/`, `lib/utils/`, `components/negocio/` y `app/(negocio)/personal/`: (1) **12 archivos** de capas inferiores importan `UnifiedColaborador` hacia arriba desde `@/app/(negocio)/personal/page` (violando `REGLAS_FRONTEND.md:76`); (2) **13 hooks** importan desde su propio barrel `@/lib/hooks` y **4 módulos** de `lib/` importan `components/` (`use-confirm-dialog.ts`, `use-personal-actions.ts`, `use-register-brand.ts`, `personal-role.ts`). Adicionalmente hay un ciclo directo entre `BookingPortal.tsx:13` y `components/cliente/index.ts`, y `lib/utils/{dashboard-details,personal-colaboradores}.ts` importan `lib/hooks/`. Esto conlleva riesgo de ciclos de inicialización en bundler/HMR ante cualquier refactorización en los próximos 15 días.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/personal/{page.tsx:3, PersonalView.tsx:12-19}`
  - `apps/web/lib/utils/{personal-colaboradores.ts:1-2, dashboard-details.ts:1, personal-role.ts:1}`
  - `apps/web/lib/hooks/{use-personal-actions,use-personal-mutations,use-modal-colaborador-edit,use-confirm-dialog,use-register-brand,use-cita-drawer-state,use-cita-manual-form,use-configuracion-form,use-horarios-especiales-state,use-modal-colaborador-create,use-modal-servicio-form,use-modal-sucursal-form,use-onboarding-form,use-reportes-filters,use-shell-actions,use-sucursales-mutations}.ts`
  - `apps/web/components/cliente/{BookingPortal.tsx:13, index.ts:1}`
- **Evidencia de cómo se verificó**: Análisis Tarjan SCC sobre el grafo estático de imports en `apps/web/{app,components,lib,types}` y lectura directa de las líneas de import señaladas.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-24` — `next build` (Turbopack) bloqueado offline por `next/font/google`, dejando fases finales de build sin verificar `[QA-01]`
- **ID**: `URG-24`
- **Descripción**: `app/layout.tsx` y `app/global-error.tsx` importan `Bricolage_Grotesque`, `Inter` y `Space_Mono` desde `next/font/google`, requiriendo acceso de red a `https://fonts.googleapis.com` en tiempo de compilación. En runners aislados o entornos sin acceso externo, `next build` aborta con 6 errores antes de completar la verificación de tipos de Next.js, bundling final y prerenderizado estático (que permanecen en **`estado desconocido`**).
- **Archivos involucrados**:
  - `apps/web/app/layout.tsx:2,9-23`
  - `apps/web/app/global-error.tsx:6,11-25`
  - `apps/web/package.json`
- **Evidencia de cómo se verificó**: Ejecución de `bun run build` -> `exit 1` (`Time: 2m1.651s`): `Turbopack build encountered 6 warnings` + `Error: Turbopack build failed with 6 errors: Failed to fetch Bricolage Grotesque / Inter / Space Mono from Google Fonts`. Fases posteriores en **`estado desconocido`**.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta` (error offline) / **`estado desconocido`** (bundle/prerender)
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-25` — Contaminación global de `mock.module` en `bun:test` provoca fallos dependientes del orden de archivos `[QA-03]`
- **ID**: `URG-25`
- **Descripción**: `tests/processing-overlay.test.tsx` y `tests/errors.test.tsx` reemplazan `@sentry/nextjs` vía `mock.module` con `{ captureException: mock() }` omitiendo `captureMessage`. Si `tests/realtime.test.ts` corre después en una ejecución filtrada o reordenada, falla por `Sentry.captureMessage is undefined`. Asimismo, 7 archivos de test ejecutan `mock.module("next/navigation", ...)` con formas incompatibles.
- **Archivos involucrados**:
  - `apps/web/tests/{processing-overlay.test.tsx:6-8, errors.test.tsx:6-8, realtime.test.ts:24,121,320}`
  - `apps/web/tests/{dashboard-views.test.tsx:6, landing.test.ts:6, onboarding-ui.test.tsx:6, extended-views.test.tsx:7, query-infrastructure.test.ts:6, shell.test.ts:8, shell-navigation.test.tsx:9}`
- **Evidencia de cómo se verificó**: Comando `cd apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` -> `exit 1` (`19 pass, 2 fail, 88 expect()`): `TypeError: Sentry.captureMessage is not a function` en `citas-channel.ts:43:16` y `presence-channel.ts:77:16`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-26` — Estado de Supabase remoto, Auth/proveedores externos y suites de integración/SQL sin verificar (`estado desconocido`) `[BE-16, DOC-15, QA-08]`
- **ID**: `URG-26`
- **Descripción**: En modo local solo lectura sin credenciales ni `.env*`, es imposible acreditar: (1) si el proyecto Supabase remoto (`dolpnpuycjfppflcqexe`) tiene aplicadas las 25 migraciones locales, políticas RLS, grants, `publication supabase_realtime`, límites reales de Storage y *Leaked Password Protection* (`INF-03`); (2) funcionamiento real de Stripe live, Cloudflare Turnstile, Upstash Redis, SMTP/confirmación Auth y Sentry; (3) resultado de `supabase/tests/wave3_role_matrix_rollback.sql` (`732` líneas) y `apps/web/scripts/verify-wave3-remote.ts` (`418` líneas, con `project = "dolpnpuycjfppflcqexe"` acoplado), ausentes además de CI mientras los unit tests usan únicamente `MockQueryBuilder`.
- **Archivos involucrados**:
  - `supabase/config.toml:1-415`
  - `supabase/tests/wave3_role_matrix_rollback.sql:1-732`
  - `apps/web/scripts/verify-wave3-remote.ts:1-418`
  - `docs/BACKEND_SUPABASE.md:35-48,481-491`, `docs/INVENTARIO_BACKEND.md:570-585,598,601`
- **Evidencia de cómo se verificó**: Inspección estática de los archivos de prueba/configuración, `ls -la apps/web/.env* .env*` (sin `.env*`) y ausencia de acceso a base/proveedores remotos.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `estado desconocido`
- **Estado**: `Pendiente validación staging (script parametrizado; entorno remoto en estado desconocido)`

---

### `URG-27` — `DELETE` físico colisiona con claves foráneas (`23503 -> 500`) y validación TOCTOU en límites del plan `[BE-11, DOC-18]`
- **ID**: `URG-27`
- **Descripción**: `DELETE` de `/api/negocio/sucursales`, `servicios` y `profesionales` ejecuta borrado físico pese a que `20260927174725` añadió FKs compuestas en `citas` sin `CASCADE` y `20260930015253` añadió `ON DELETE RESTRICT` en `colaboradores`; ninguno captura `23503` para retornar `409` ni realiza baja lógica, arrojando `500` (y `eliminarSucursal` tampoco impide borrar la única sede o sede matriz sin citas). Además, las 5 rutas de alta/reactivación validan `limite_sucursales`/`limite_profesionales` leyendo `count` y escribiendo luego sin lock ni trigger SQL (`OP-06`).
- **Archivos involucrados**:
  - `apps/web/lib/backend/sucursales/servicio.ts:76-115,242-250`
  - `apps/web/lib/backend/profesionales/{crear-profesional.ts:104-124, actualizar-profesional.ts:162-192, eliminar-profesional.ts:42-49}`
  - `apps/web/lib/backend/personal/{agregar-personal.ts:76-87, actualizar-personal.ts:103-111}`
  - `apps/web/lib/backend/servicios/catalogo.ts:134-142`
  - `supabase/migrations/{20260927174725_wave2_citas_v2_integrity_snapshots.sql:175-184, 20260930015253_wave3_membership_lifecycle_model.sql:142-144}`
- **Evidencia de cómo se verificó**: Lectura directa de los handlers de borrado/alta y migraciones SQL citadas. Concurrencia real `OP-06` en Postgres remoto queda en **`estado desconocido`**.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta` (código/SQL local y triggers `enforce_subscription_and_quota` verificados en vivo en `dolpnpuycjfppflcqexe`)
- **Estado**: `Resuelto y verificado en código y SQL remoto (dolpnpuycjfppflcqexe)`

---

### `URG-28` — Buckets públicos de Storage sin `file_size_limit` ni `allowed_mime_types` en SQL y listables por `anon` `[SEC-09, BE-13, DOC-15]`
- **ID**: `URG-28`
- **Descripción**: Los buckets `logos-negocios` y `avatars-profesionales` se crean con `public = true` sin `file_size_limit` ni `allowed_mime_types` en SQL ni `supabase/config.toml` (`INF-02`). La restricción a `5 MB` y `PNG/JPG/WebP` existe solo en el cliente (`ImageUploadButton.tsx:9-16`), permitiendo a un usuario autorizado subir `image/svg+xml` o `text/html` (XSS almacenado al abrir la URL) o archivos hasta `50MiB`. Asimismo, políticas `SELECT` públicas en `storage.objects` permiten listar rutas (`negocio_id`/`sucursal_id`).
- **Archivos involucrados**:
  - `supabase/migrations/{00000000000000_remote_baseline.sql:715-743, 20260930015410_wave3_role_storage_policies.sql:59-139}`
  - `supabase/config.toml:114-124`
  - `apps/web/components/negocio/ImageUploadButton.tsx:9-16`
- **Evidencia de cómo se verificó**: Lectura de `00000000000000_remote_baseline.sql:715-721` y `20260930015410`. Configuración manual efectiva en Dashboard remoto en **`estado desconocido`**.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (SQL/config local y `storage.buckets` verificados en vivo en `dolpnpuycjfppflcqexe`)
- **Estado**: `Resuelto y verificado en código y SQL remoto (dolpnpuycjfppflcqexe)`

---

### `URG-29` — Escaneo lineal de hasta 100,000 cuentas Auth (`listUsers`), N+1 `getUserById`, enumeración y vinculación sin consentimiento `[SEC-10, BE-14]`
- **ID**: `URG-29`
- **Descripción**: `findAuthUserByEmail` pagina secuencialmente `admin.auth.admin.listUsers({ page, perPage: 1000 })` hasta 100 páginas por cada `POST`/`PATCH /api/negocio/personal` (riesgo de latencia extrema y consumo de cuota Auth), y `consultarPersonal` realiza N+1 llamadas `getUserById`. Además, permite a cualquier dueño enumerar correos registrados en la plataforma (`409 USER_MUST_REGISTER` vs éxito) y vincular su `usuario_id` como `manager`/`receptionist`/`profesional` sin invitación ni aceptación del usuario destino (`registrar-cuenta.ts` también expone existencia del correo al registrarse).
- **Archivos involucrados**:
  - `apps/web/lib/backend/personal/{directorio.ts:16-34,114-120, agregar-personal.ts:34-61,107-120, actualizar-personal.ts:91-96}`
  - `apps/web/lib/backend/auth/registrar-cuenta.ts:55-91`
- **Evidencia de cómo se verificó**: Lectura directa de `directorio.ts:20-32` (`for (let page = 1; page <= 100; page += 1)` con comentario `ponytail: scans up to 100k accounts`) y `agregar-personal.ts:37-54`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-30` — Control de permisos RBAC inconsistente en UI y vistas de acceso denegado sin diseño `[FE-20]`
- **ID**: `URG-30`
- **Descripción**: (1) `PersonalView.tsx:73` y `ConfiguracionView.tsx:29` devuelven un `<p>` plano sin layout ni retorno/403 ante falta de permiso; (2) `SucursalesPage` omite validar `branches:write`/`services:write`, mostrando botones de mutación que arrojan `403`; (3) `SidebarNav` y `MobileNavigation` muestran todas las rutas a todos los roles; (4) `ConfiguracionForm` dispara `useSuscripcion()` y `useProfesionales()` sin `enabled` por capacidad (`billing:read`/`staff:read`), provocando `403` en red; (5) `PersonalHorarios` evalúa `branches:write` en vez de permiso propio del recurso.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/{personal/PersonalView.tsx:72-74,84, configuracion/ConfiguracionView.tsx:28-30, sucursales/page.tsx:49-83}`
  - `apps/web/components/negocio/configuracion/ConfiguracionForm.tsx:29-31`
  - `apps/web/components/negocio/shell/SidebarNav.tsx:19-68`
- **Evidencia de cómo se verificó**: Lectura directa de `ConfiguracionView.tsx:28-30` (`return <p>No tienes permiso...</p>;`), `PersonalView.tsx`, `SucursalesPage`, `ConfiguracionForm.tsx` y `SidebarNav.tsx`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-31` — Calendario público con zona horaria del navegador, foco perdido al cambiar mes, días sin cupo real y `.ics` sin `TZID` `[FE-22, DOC-21]`
- **ID**: `URG-31`
- **Descripción**: `BookingCalendar` calcula `today = new Date()` del navegador en vez de `negocio.zona_horaria`, generando desfases cerca de medianoche. Además: (1) `useDisponibilidad` consulta día a día y `BookingStepFecha` no pasa `hasAvailability` a `BookingCalendar` (`FE-06`), marcando los 90 días como disponibles aunque la sede cierre; (2) `BookingCalendarGrid.tsx:106` asigna `tabIndex={-1}` a todos los días de meses siguientes (inaccesibles por teclado); (3) `getNext3Days` en `BookingStepServicio` sugiere 3 días sin cupo real y salta a `hora`; (4) `downloadIcsFile` omite `TZID` en `DTSTART`/`DTEND`; (5) con `0` sucursales activas `BookingPortal` sigue mostrando el calendario.
- **Archivos involucrados**:
  - `apps/web/components/cliente/{BookingCalendar.tsx:28-38, BookingCalendarGrid.tsx:82,106, BookingStepFecha.tsx:44-49, BookingStepServicio.tsx:98-122, BookingPortal.tsx:23,32}`
  - `apps/web/lib/hooks/use-disponibilidad.ts:11-34`
  - `apps/web/lib/utils/{booking-date.ts:36-56, calendar-event.ts:73-74}`
- **Evidencia de cómo se verificó**: Lectura directa de `BookingCalendarGrid.tsx:106`, `calendar-event.ts:73-74`, `BookingStepFecha.tsx` y `BookingPortal.tsx`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-32` — Datos ficticios de respaldo en `ConfiguracionTabUsuarios`, badge `"Activo"` fijo en Suscripción y enums crudos en Dashboard `[FE-23, DOC-08, BE-12]`
- **ID**: `URG-32`
- **Descripción**: `ConfiguracionTabUsuarios` renderiza una fila inventada (`"Gerente de Operaciones / gerencia@negocio.com / Matriz Centro"`) cuando no hay profesionales (además de omitir usuarios de `colaboradores`). En `ConfiguracionTabSuscripcion`, el badge del plan está hardcodeado como `"Activo"` sin reflejar `trialing`, `past_due` o `canceled`. En `DashboardSubscriptionCard`, si `suscripcion` es `null` muestra `"Activo"` por defecto y en caso contrario renderiza el enum en inglés sin traducir.
- **Archivos involucrados**:
  - `apps/web/components/negocio/configuracion/{ConfiguracionTabUsuarios.tsx:103-121, ConfiguracionTabSuscripcion.tsx:61-63}`
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:41-43`
- **Evidencia de cómo se verificó**: Lectura directa de `ConfiguracionTabUsuarios.tsx:103-116`, `ConfiguracionTabSuscripcion.tsx:61-63` y `DashboardSubscriptionCard.tsx:41-43`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

### `URG-33` — Faltan script `typecheck` y paso `tsc --noEmit` en CI, CI omite E2E/SQL y versión de Bun desalineada (`1.4.2` vs `1.3.14`) `[QA-07, ARQ-05, DOC-29]`
- **ID**: `URG-33`
- **Descripción**: No existe script `typecheck` en `package.json`/`apps/web/package.json` ni paso dedicado `next typegen && tsc --noEmit` en `.github/workflows/ci.yml` (actualmente depende de `next build`, bloqueado offline en `URG-24`); `tsconfig.json` depende de archivos autogenerados `.next/types/**/*.ts` y `.next/dev/types/**/*.ts`. Adicionalmente, CI omite E2E Playwright y pruebas SQL de Supabase, y `package.json`/`ci.yml` fijan `bun@1.3.14` mientras `@types/bun` es `^1.4.2` y el entorno local ejecuta `bun 1.4.2` (sin binario `node` instalado).
- **Archivos involucrados**:
  - `.github/workflows/ci.yml:15-19`
  - `package.json:18`, `apps/web/package.json:5-11`, `turbo.json`, `apps/web/tsconfig.json`, `apps/web/next-env.d.ts`
- **Evidencia de cómo se verificó**: Lectura de los manifiestos/workflow citados y comando `bun --version && node --version` -> `1.4.2` y `bash: node: orden no encontrada`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto localmente (Plan B — Ronda 2)`

---

## C. MEJORABLE

### `MEJ-01` — Tests desactivan controles con `NODE_ENV !== "test"` y aceptan HTTP `500` en `auth.test.ts` `[QA-05]`
- **ID**: `MEJ-01`
- **Descripción**: El rate limiting (`register`, `login`, `account`, `cliente/reservas`, `suscripcion-negocio.ts`) y la verificación Turnstile (`auth/register`, `register-validation.ts`) se saltan cuando `NODE_ENV === "test"`, dejando sin pruebas de integración respuestas `429` y llamadas a `siteverify`. Además, en `tests/auth.test.ts`, `GET /api/auth/me:363` acepta `[401, 500]` y `POST /api/auth/logout:373` acepta `[200, 500]` (ocultando regresiones `500`), y `callback`/`proxy` dependen de fallos de red contra la URL ficticia `https://test.supabase.co`.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/{register/route.ts:10,47, login/route.ts:13, account/route.ts:16}`
  - `apps/web/app/api/cliente/reservas/route.ts:13`
  - `apps/web/lib/payments/suscripcion-negocio.ts:124`, `apps/web/lib/utils/register-validation.ts:72`
  - `apps/web/tests/auth.test.ts:359-401,487-512`
- **Evidencia de cómo se verificó**: `grep -rn 'NODE_ENV.*test...'` (`13` ocurrencias); lectura de `auth.test.ts`; ejecución `NODE_ENV=test` verificando `ME_STATUS: 401`, `LOGOUT_STATUS: 200`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código y tests locales (Plan C T1/T3 — Ronda 1): banderas shouldEnforceRateLimit()/shouldEnforceTurnstile(), 0 tolerancias [401,500]/[200,500] en tests/, callback mockeado sin red a test.supabase.co y pruebas 429/Turnstile 400/503 en auth.test.ts, cliente/reservas y suscripcion-negocio (Redis/Turnstile reales en vivo en estado desconocido)`

---

### `MEJ-02` — Dependencias de desarrollo/UI pesadas en producción (`shadcn`, `preline`, `blobatar`) e inconsistencias en manifiestos `[ARQ-06, SEC-17]`
- **ID**: `MEJ-02`
- **Descripción**: (1) `apps/web/package.json:30` incluye `"shadcn": "^4.21.0"` en `dependencies` (producción), arrastrando `ts-morph`, `@babel/core`, `@modelcontextprotocol/sdk`, `execa`, `recast`, `zod` y una segunda copia `cn@0.2.6`. (2) `preline` (`^5.0.0`) se importa globalmente en `globals.css:2,4` y en cada cambio de ruta (`PrelineScript.tsx`, `layout.tsx:48`), arrastrando `apexcharts`, `datatables.net`, `dropzone`, `nouislider` y `vanilla-calendar-pro` pese a **0 usos** de `data-hs-` y solo `hs-dark-mode` en el componente muerto `ThemeSwitch.tsx`. (3) `blobatar` figura junto a `@blobatar/react` cuando solo se usa el paquete `@blobatar/react`. (4) Raíz `package.json` conserva `"name": "my-app"` e incluye `"sharp"` y `"unrs-resolver"` simultáneamente en `ignoreScripts` y `trustedDependencies`; `components.json:20` apunta a `"@/hooks"` (inexistente); coexisten `lib/utils.ts` y `lib/utils/`.
- **Archivos involucrados**:
  - `package.json:1-27`, `bun.lock:121,687,733,1371,1467,1781`
  - `apps/web/package.json:1-48`, `apps/web/components.json:15-21`
  - `apps/web/app/{globals.css:2,4, layout.tsx:48}`, `apps/web/components/theme/PrelineScript.tsx:1-19`, `apps/web/lib/utils.ts:1`
- **Evidencia de cómo se verificó**: Lectura directa de `package.json`, `apps/web/package.json`, `components.json`, `bun.lock` y `grep -rn "data-hs-\|hs-"` en `app/` y `components/`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código y manifiestos locales (Plan C T4 — Ronda 1): retirado preline (globals.css, layout.tsx) y archivos PrelineScript.tsx/ThemeSwitch.tsx, shadcn movido a devDependencies, package.json raíz renombrado a "agendur" sin ignoreScripts duplicado, components.json corregido a "@/lib/hooks" y bun.lock sincronizado (bun install --frozen-lockfile --dry-run exit 0)`

---

### `MEJ-03` — Código muerto y exportaciones huérfanas en UI, hooks, tema y backend `[ARQ-07, DOC-23]`
- **ID**: `MEJ-03`
- **Descripción**: Existen múltiples módulos y exports sin consumidores en producción que aumentan la superficie de mantenimiento: `components/ui/ProcessingOverlay.tsx` (`427` líneas) y `lib/hooks/use-delayed-skeleton.ts` (`50` líneas, solo referenciados en tests tras commit `2e16d8d`); `components/theme/ThemeSwitch.tsx` (`40` líneas, `0` referencias); `components/ui/{animated-list,blur-fade,marquee,number-ticker}.tsx` (`326` líneas combinadas sin exportar en `components/ui/index.ts` ni uso); `getSucursalesByNegocio` (`lib/backend/sucursales/servicio.ts:13-63`); `FloatingNavbarWithCta` (`Navbar.tsx:107`); `getGoogleCalendarUrl` (`calendar-event.ts`); `formatDateSpanish`/`getBadgeConfig` (`cita-drawer-helpers.ts`).
- **Archivos involucrados**:
  - `apps/web/components/ui/{ProcessingOverlay.tsx:1-427, animated-list.tsx, blur-fade.tsx, marquee.tsx, number-ticker.tsx}`
  - `apps/web/lib/hooks/use-delayed-skeleton.ts:1-50`
  - `apps/web/components/theme/ThemeSwitch.tsx:1-40`
  - `apps/web/lib/backend/sucursales/servicio.ts:13-63`, `apps/web/components/landing/Navbar.tsx:107`
  - `apps/web/lib/utils/{calendar-event,cita-drawer-helpers}.ts`
- **Evidencia de cómo se verificó**: Análisis de referencias entrantes sobre `apps/web/{app,components,lib,types}` confirmado con `grep -rn` y `wc -l`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto en alcance Plan C (Plan C T3/T4/T6 — Ronda 1): eliminados los 6 archivos 100% huérfanos (PrelineScript.tsx, ThemeSwitch.tsx, animated-list.tsx, blur-fade.tsx, marquee.tsx, number-ticker.tsx), retirados getSucursalesByNegocio (servicio.ts baja a 230 <= 250 líneas), FloatingNavbarWithCta y exports huérfanos formatDateSpanish/getBadgeConfig (conservados ProcessingOverlay.tsx, use-delayed-skeleton.ts y getGoogleCalendarUrl por cobertura activa y REGLAS_FRONTEND.md)`

---

### `MEJ-04` — Duplicación de utilidades transversales, primitivas UI reescritas y `fetch()` directo fuera de `api-client.ts` `[ARQ-08, DOC-26]`
- **ID**: `MEJ-04`
- **Descripción**: Desviaciones de la regla de dos y `REGLAS_FRONTEND.md:43-52,115`: (1) `normalizeSupabaseUrl` duplicada **4 veces** (`proxy.ts`, `server.ts`, `client.ts`, `admin.ts`), política `setAll` duplicada entre `proxy.ts` y `server.ts`, `getInitials` duplicada (`dashboard-appointment.ts`, `pagos-types.ts`), `emptySubscribe` duplicada (`shell-navigation.ts`, `dashboard/page.tsx`) y bucle confetti duplicado (`confetti.ts`); (2) **7** modales/drawers reimplementan `<div role="dialog">` y `Escape`/scroll-lock manualmente en vez de `components/ui/Modal.tsx`, **7** tablas usan `<table>` crudo en vez de `Table.tsx` y hay **108** `<button>` nativos fuera de `ui/`; (3) **6** llamadas `fetch()` directas fuera de `lib/query/api-client.ts` (`use-login-form.ts:30`, `use-sucursales-mutations.ts:14`, `use-configuracion-portal.ts:29`, `use-shell-actions.ts:17,40`, `register-api.ts:29`) omiten el manejo unificado de `ApiClientError`.
- **Archivos involucrados**:
  - `apps/web/proxy.ts:4-7,41-56`, `apps/web/lib/supabase/{server,client,admin}.ts`
  - `apps/web/lib/utils/{dashboard-appointment,pagos-types,shell-navigation,confetti,register-api}.ts`, `apps/web/app/(negocio)/dashboard/page.tsx:16`
  - `apps/web/components/negocio/modales/{ModalEditarColaborador,ModalNuevoColaborador,ModalNuevaSucursal,ModalNuevoServicio,ModalNuevaCitaManual,CitaDetailDrawer}.tsx`, `apps/web/components/negocio/personal/PersonalRolesModal.tsx:75-80`
  - `apps/web/lib/hooks/{use-login-form,use-sucursales-mutations,use-configuracion-portal,use-shell-actions,use-modal-colaborador-escape}.ts`
- **Evidencia de cómo se verificó**: Lectura directa de todos los archivos citados y `grep -rn` para `normalizeSupabaseUrl`, `emptySubscribe`, `getInitials`, `\bfetch\(`, `role="dialog"` y `<table`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Diferido post-lanzamiento según OPI-04 (Plan C T2/T5 resuelven parcialmente normalizeSupabaseUrl unificada en lib/supabase/client.ts y cierre por backdrop en PersonalRolesModal.tsx; migración masiva de 108 <button>, 7 tablas, 7 modales/drawers a ui/Modal y 6 fetch() directos pospuesta)`

---

### `MEJ-05` — Desviaciones estructurales respecto a `REGLAS_FRONTEND.md` (páginas `"use client"`, fetching en componentes, layout acoplado) `[ARQ-09]`
- **ID**: `MEJ-05`
- **Descripción**: (1) Aunque cumplen el límite de líneas, **8** `page.tsx` (`dashboard`, `agendas`, `sucursales`, `pagos`, `reportes`, `onboarding`, `login`, `register`) y `(negocio)/layout.tsx` llevan `"use client"` directo en lugar de delegar en `<Modulo>View.tsx`; (2) `ConfiguracionForm.tsx:29-32`, `Sidebar.tsx:38-39` y `BookingPortal.tsx:20,39` ejecutan queries dentro de `components/` (`REGLAS_FRONTEND.md:114-115`); (3) `app/(negocio)/layout.tsx:20-21` ejecuta `useSucursales()`, `useServicios()` y monta `ModalNuevaCitaManual` en todas las rutas del grupo, incluido `/onboarding`, `/pagos`, `/reportes` y `/configuracion`; (4) `ImageUploadButton.tsx` está fuera de subdominio/UI e importa directo `@/lib/supabase/client` (igual que `not-found.tsx:7`); `components/ui/index.ts` omite `icon-cloud.tsx`; y `lib/utils/` mezcla mocks, tipos, efectos HTTP y `*-helpers.ts`.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/{layout,dashboard/page,agendas/page,sucursales/page,pagos/page,reportes/page,onboarding/page}.tsx`
  - `apps/web/app/(auth)/{login/page,register/page}.tsx`, `apps/web/app/not-found.tsx:7`
  - `apps/web/components/negocio/{configuracion/ConfiguracionForm.tsx:29-32, shell/Sidebar.tsx:38-39, ImageUploadButton.tsx:1-90}`
  - `apps/web/components/cliente/BookingPortal.tsx:20,39`, `apps/web/components/ui/index.ts:1-9`
  - `apps/web/lib/utils/{pagos-mock,pagos-types,reportes-data,configuracion-constants,register-api,cita-drawer-helpers,cita-manual-helpers,configuracion-helpers}.ts`
  - `docs/reglas/REGLAS_FRONTEND.md:25,70-101,114-121`
- **Evidencia de cómo se verificó**: Lectura directa de los archivos listados y scripts de validación de barrels, `wc -l` y `"use client"` sobre `apps/web/`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Diferido post-lanzamiento según OPI-04 (todos los page.tsx y layout.tsx cumplen límite <= 100 líneas; extracción Server/Client en 8 page.tsx y reubicación de queries en Sidebar/ConfiguracionForm/BookingPortal pospuestas)`

---

### `MEJ-06` — Incumplimientos de `REGLAS_FRONTEND.md`: `focus:outline-hidden/none` sin `focus-visible:`, hex inline en TSX y múltiples componentes por archivo `[FE-25]`
- **ID**: `MEJ-06`
- **Descripción**: Se detectaron tres incumplimientos reiterados en componentes UI/negocio: (1) **46** ocurrencias de `focus:outline-hidden` / `focus:outline-none` sin clase `focus-visible:` explícita en la misma etiqueta (`§6`); (2) **154** clases Tailwind con hex hardcodeado (`bg-[#...]`, `text-[#...]`, `border-[#...]`) fuera de `globals.css` (`§6`), más `style={{ width, height }}` estático en sellos de `DashboardRecoveryBanner`, `DashboardOnboardingBanner` y `OnboardingTicketBanner`; (3) **6** archivos exportan más de un componente (`§1`).
- **Archivos involucrados**:
  - `apps/web/components/auth/{RegisterStepProfile,RegisterStepBusiness}.tsx`
  - `apps/web/components/negocio/configuracion/{ConfiguracionTabNegocio,ConfiguracionTabPoliticas,ConfiguracionTabRecordatorios,ConfiguracionSwitchToggle}.tsx`
  - `apps/web/components/negocio/modales/{ModalCitaManualScheduleFields,ModalCitaManualClientFields,ServicioModalFields,SucursalModalFields,ColaboradorModalBasicFields,ModalNuevoColaborador,ModalEditarColaborador}.tsx`
  - `apps/web/components/negocio/shell/{HeaderSearchOverlay,HeaderNotifications,SidebarHeader,SidebarFooter}.tsx`
  - `apps/web/components/negocio/{agendas/AgendaDateNavigation, onboarding/OnboardingIdentityBusinessFields, personal/PersonalControls, pagos/PagosFilterBar}.tsx`
  - Múltiples exports: `{LegalDraftShell, NavbarMobileDrawer, ColaboradorModalEditExtras, OnboardingTicketBanner, PortalStepSkeletons, ServerErrorVisual}.tsx`
- **Evidencia de cómo se verificó**: `grep` sobre `app/` y `components/` (excl. `ui/`): `46` líneas con `outline-none|outline-hidden` sin `focus-visible:`; `154` coincidencias de `bg-\[#|text-\[#|border-\[#`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Diferido post-lanzamiento según OPI-04 (regla global :focus-visible activa en globals.css:251-254; sustitución transversal de 154 hex inline, 46 outline-none/hidden explícitos y separación de 6 multi-exports pospuesta)`

---

### `MEJ-07` — Desviaciones de `REGLAS_BACKEND.md`, contratos de error heterogéneos y errores sintácticos en baseline SQL `[ARQ-10, BE-15, DOC-28]`
- **ID**: `MEJ-07`
- **Descripción**: (1) `lib/backend/sucursales/servicio.ts` suma `253` líneas (`> 250`, excepción documentada por `getSucursalesByNegocio`), y existen **26–28 funciones > 60 líneas** en el backend (máximas: `registrarCuenta` `218`, `crearProfesional` `215`, `actualizarProfesional` `215`, `crearReservaCita` `206`, `obtenerDisponibilidad` `188`, `eliminarCuentaPropietario` `161`, `aplicarEventoVerificado` `153`, `validarPayloadRegistro` `148`). (2) Persiste retorno de `apiError`/`NextResponse` dentro de módulos internos (`auth/{validar-registro,registrar-cuenta,eliminar-cuenta}.ts`, `citas-negocio.ts`, `suscripcion-negocio.ts`). (3) Contratos JSON de error heterogéneos (`login`, `register` y `validar-registro` devuelven `{ success: false }` sin `ok: false`; `suscripcion/portal` omite `success`). (4) `00000000000000_remote_baseline.sql` duplica `created_at`/`updated_at` en `negocios` y habilita RLS en `stripe_webhook_events` antes de que `20260926214841` cree la tabla.
- **Archivos involucrados**:
  - `apps/web/lib/backend/sucursales/servicio.ts:1-253`
  - `apps/web/lib/backend/auth/{validar-registro,registrar-cuenta,eliminar-cuenta}.ts`
  - `apps/web/lib/backend/reservas/{citas-negocio,crear-reserva,disponibilidad}.ts`, `apps/web/lib/backend/profesionales/*.ts`, `apps/web/lib/backend/personal/*.ts`, `apps/web/lib/backend/configuracion/configuracion.ts`
  - `apps/web/lib/payments/{suscripcion-negocio,stripe-webhooks,index}.ts`
  - `apps/web/app/api/auth/{me,login,register,account}/route.ts`, `apps/web/app/api/negocio/suscripcion/portal/route.ts`
  - `supabase/migrations/00000000000000_remote_baseline.sql:39-40,50-51,349`
  - `docs/reglas/REGLAS_BACKEND.md:23-38,95-109`
- **Evidencia de cómo se verificó**: Análisis AST/conteo automatizado de longitud de funciones, `grep -rnE "NextResponse|apiError"` y lectura de las rutas y SQL baseline citados.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Diferido post-lanzamiento según OPI-04 (lib/backend/sucursales/servicio.ts reducido a 230 <= 250 líneas en Plan C T3; partición de ~26-28 funciones backend > 60 líneas, homologación { ok, success } y baseline SQL inmutable pospuestos)`

---

### `MEJ-08` — Desfase de tipos `Negocio`/`AuthMeResponse` (`I-02`), `slug` vacío en registro, heurística frágil y compensación en baja de propietario (`I-03`) `[BE-14, DOC-19, DOC-11]`
- **ID**: `MEJ-08`
- **Descripción**: (1) `Negocio` (`lib/types/index.ts:19`) declara `owner_id: string` aunque `20260930015253:107` lo volvió nullable y omite `desactivado_at`; `AuthMeResponse` (`use-auth-me.ts`) declara `user.createdAt` y `PerfilUsuario.rol` (no devueltos por `GET /api/auth/me`) y omite `profesionalIds`/`sucursalIds` sí devueltos, además de invocar `me/route.ts` dos veces a `listNegocioAccess` (`:14` y `:120`). (2) `generateSlug` (`slug.ts:5-14`) retorna `""` para nombres sin caracteres ASCII alfanuméricos (ej. `"!!!"`). (3) `resolveCitaDetailView` detecta `isClienteNuevo` buscando palabras clave (`"primera vez"`, `"primer"`, `"nuevo"`) en `notas_cliente` en lugar de historial real. (4) `eliminarCuentaPropietario` cancela suscripciones Stripe en bucle antes de `signOut` y la RPC `delete_anonymized_owner` sin rollback externo ante fallo parcial, y rechaza cuentas no propietarias (`403 OWNER_REQUIRED`).
- **Archivos involucrados**:
  - `apps/web/lib/types/index.ts:8-36`, `apps/web/lib/hooks/use-auth-me.ts:5-19`, `apps/web/app/api/auth/me/route.ts:14,88-131`
  - `apps/web/lib/utils/{slug.ts:5-14, cita-drawer-helpers.ts:64-67}`
  - `apps/web/lib/backend/auth/{registrar-cuenta.ts:15-39, eliminar-cuenta.ts:37-48,69-171}`
- **Evidencia de cómo se verificó**: Lectura directa de tipos, endpoint `/api/auth/me`, `slug.ts`, `cita-drawer-helpers.ts` y `eliminar-cuenta.ts`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en alcance Plan C (Plan C T2 — Ronda 1): alineados Negocio (owner_id nullable, desactivado_at) y AuthMeResponse (createdAt opcional, profesionalIds, sucursalIds) en lib/types/index.ts con re-export en use-auth-me.ts, deduplicado listNegocioAccess en GET /api/auth/me y fallback "negocio" en generateSlug (heurística isClienteNuevo y compensación de baja de propietario sin cambios fuera de alcance Plan C)`

---

### `MEJ-09` — Validación manual sin Zod y errores de sintaxis UUID (`22P02`) tratados como `500` con envío a Sentry `[SEC-11]`
- **ID**: `MEJ-09`
- **Descripción**: No existe `zod` en `apps/web/package.json`. Varios endpoints envían parámetros sin validar formato UUID o longitud a PostgREST (`GET`/`PATCH /api/negocio/citas`, `asignarServiciosProfesional` con `serviciosIds`), de modo que errores `22P02` de PostgreSQL disparan HTTP `500` en `apiError` y ruido en Sentry. Adicionalmente, `suscripcion-negocio.ts` no acota `notas_admin`, `sucursales/servicio.ts` solo exige E.164 en la primera sucursal y `catalogo/route.ts` no limita longitud de `slug`.
- **Archivos involucrados**:
  - `apps/web/package.json:12-34`, `apps/web/lib/utils/api-error.ts:21-36`
  - `apps/web/lib/backend/reservas/citas-negocio.ts:89-105,117-168`, `apps/web/lib/backend/sucursales/servicio.ts:156-203,226-252`
  - `apps/web/lib/payments/suscripcion-negocio.ts:68-76,112`, `apps/web/app/api/cliente/catalogo/route.ts:13-28`
- **Evidencia de cómo se verificó**: Lectura directa de `api-error.ts:21-36`, `citas-negocio.ts:89-105,117` y `sucursales/servicio.ts:167,194`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Resuelto en alcance Plan C (Plan C T3 — Ronda 1): añadidos isValidUuid/isValidResourceId y mapeo automático PostgreSQL 22P02 -> HTTP 400 INVALID_UUID (capture: false) en api-error.ts, citas-negocio.ts, sucursales/servicio.ts y cliente/reservas/route.ts, teléfono E.164 obligatorio en todas las sucursales y límite notas_admin <= 1000 en suscripcion-negocio.ts (adopción transversal de zod fuera de alcance Plan C)`

---

### `MEJ-10` — Comprobación `Origin` frágil tras proxies inversos y falta de defensa CSRF explícita en rutas mutantes `[SEC-12]`
- **ID**: `MEJ-10`
- **Descripción**: `DELETE /api/auth/account` y `POST /api/auth/business` comparan `origin !== new URL(request.url).origin`, lo que puede fallar con `403` detrás de reverse proxies TLS donde `request.url` difiera del host público (riesgo compartido por `callbackUrl` en `register/route.ts:70` y `origin` en `suscripcion-negocio.ts:100`). En paralelo, `/api/auth/profile`, `/api/auth/logout` y `/api/negocio/*` carecen de validación adicional `Origin`/`Sec-Fetch-Site` sobre `SameSite=Lax`, y `callback/route.ts:15-18` debe bloquear `/\` además de `//` en `next`.
- **Archivos involucrados**:
  - `apps/web/app/api/auth/{account/route.ts:8-14, business/route.ts:7-9, register/route.ts:70, profile/route.ts:4-38, logout/route.ts:5-52, callback/route.ts:15-18}`
  - `apps/web/lib/payments/suscripcion-negocio.ts:100`
- **Evidencia de cómo se verificó**: Lectura directa de las rutas API citadas en `apps/web/app/api/`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (código local) / **`estado desconocido`** (reverse proxy TLS en staging)
- **Estado**: `Resuelto en código local (Plan C T1/T3 — Ronda 1; prueba tras reverse proxy TLS en staging en estado desconocido): creado lib/security/origin.ts (resolveRequestOrigin, isTrustedOrigin, assertTrustedOrigin) bajo política TRUST_PROXY_HEADERS/TRUST_CF_HEADERS y aplicado en account, business, profile, logout, register y suscripcion-negocio (callback mantiene protección anti-open-redirect y anti-host-spoof)`

---

### `MEJ-11` — Cabeceras de seguridad HTTP incompletas en `next.config.ts` `[SEC-13]`
- **ID**: `MEJ-11`
- **Descripción**: `next.config.ts` define `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` y `Strict-Transport-Security`, pero omite `Content-Security-Policy` (CSP), `Permissions-Policy` (cámara, micrófono, geolocalización) y `poweredByHeader: false` (exponiendo `X-Powered-By: Next.js`).
- **Archivos involucrados**:
  - `apps/web/next.config.ts:1-33`
- **Evidencia de cómo se verificó**: Lectura completa de `apps/web/next.config.ts:1-33`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta` (configuración local) / **`estado desconocido`** (validación en staging)
- **Estado**: `Resuelto en configuración local (Plan C T3 — Ronda 1; prueba en staging/navegador en estado desconocido): añadidos poweredByHeader: false, Permissions-Policy y Content-Security-Policy compatible en apps/web/next.config.ts`

---

### `MEJ-12` — `5` warnings activos de ESLint sin `--max-warnings=0`, `eslint-disable` y uso de `window.location.assign` `[QA-09, DOC-28]`
- **ID**: `MEJ-12`
- **Descripción**: `"lint": "eslint"` en `apps/web/package.json` no usa `--max-warnings=0` y mantiene **5 warnings** activos (destacando `use-personal-mutations.ts:72` ligado a `URG-05`, y `use-shell-actions.ts:47` con `window.location.assign("/dashboard")` en vez de router Next.js). Además existen `10` directivas `eslint-disable` (`4` en tests, `6` en UI: `icon-cloud.tsx`, `ConfiguracionTabNegocio.tsx`, `ColaboradorModalEditExtras.tsx`, `BookingMobileHeader.tsx`, `BookingSummarySidebar.tsx`).
- **Archivos involucrados**:
  - `apps/web/package.json`
  - `apps/web/components/ui/{Modal.tsx:36, icon-cloud.tsx:56,147}`
  - `apps/web/lib/hooks/{use-personal-mutations.ts:72, use-shell-actions.ts:47}`
  - `apps/web/tests/{dashboard-visual-alignment.test.tsx:15, profesionales-api.test.ts:105, auth.test.ts:1, personal-api.test.ts:1, shell-navigation.test.tsx:1}`
- **Evidencia de cómo se verificó**: Ejecución de `bun run lint` -> `exit 0` (`✖ 5 problems (0 errors, 5 warnings)`) y `grep` de `eslint-disable`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código y configuración local (Plan C T4 — Ronda 1): resueltos los 3 warnings restantes (Modal.tsx:36, use-shell-actions.ts con queryClient+router, dashboard-visual-alignment.test.tsx) y activado "lint": "eslint --max-warnings=0" (0 errors, 0 warnings)`

---

### `MEJ-13` — `<div onClick>` inaccesibles por teclado en Agendas y defectos menores en Modales/Copy `[FE-24]`
- **ID**: `MEJ-13`
- **Descripción**: (1) `AgendaCronogramaRow`, `AgendaWeekCita` y `AgendaMonthCell` usan `<div onClick>` sin `role="button"`, `tabIndex={0}` ni manejo de `Enter`/`Space`; (2) `ModalNuevoColaborador` permanece montado antes de cargar `sucursales`, fijando `useState(defaultSucursalId)` en `""`; (3) `use-booking-form.ts:77` tiene una errata visible (`"Elige otro, por favor. ya no está disponible."`); (4) `PersonalRolesModal` usa un backdrop propio sin cierre por clic exterior ni `ui/Modal`.
- **Archivos involucrados**:
  - `apps/web/components/negocio/agendas/{AgendaCronogramaRow.tsx:32-34, AgendaWeekCita.tsx:26-29, AgendaMonthCell.tsx:23-28}`
  - `apps/web/lib/hooks/{use-modal-colaborador-create.ts:23-24, use-booking-form.ts:77}`
  - `apps/web/components/negocio/personal/PersonalRolesModal.tsx:74-81`
- **Evidencia de cómo se verificó**: Lectura directa de los 6 archivos citados.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (código local) / **`estado desconocido`** (interacción en navegador real)
- **Estado**: `Resuelto en código local (Plan B + Plan C T5 — Ronda 1; navegación/interacción en navegador real en estado desconocido): role="button", tabIndex={0} y Enter/Space en AgendaCronogramaRow/AgendaWeekCita/AgendaMonthCell, sincronización de defaultSucursalId en use-modal-colaborador-create.ts y cierre por backdrop en PersonalRolesModal.tsx (errata en use-booking-form.ts resuelta en Plan B)`

---

### `MEJ-14` — Landing con cajas `"Foto pendiente"`, métricas sin respaldo (`+500`), bloque muerto contradictorio y `#main-content` huérfano `[DOC-20, FE-21, FE-26]`
- **ID**: `MEJ-14`
- **Descripción**: (1) `SocialProofMarquee` exhibe 3 cuadros `"Foto pendiente"` y métricas no verificadas (`+500 negocios`, `-30% de inasistencias`, `12,000+ citas`) proscritas en `Design-system.md` §6/§13. (2) `landing-i18n.ts` conserva un bloque muerto `pricing` (`$29/$59/$119`) y `testimonials` distintos a los mostrados en `PricingSection.tsx` (`$199/$399 MXN`) y `SocialProofMarquee`. (3) `Navbar` incluye skip link `#main-content`, pero `app/(landing)/page.tsx` omite `id="main-content"` en `<main>`, y sus anclas `#como-funciona`/`#precios` fallan al venir desde `/beneficios`. (4) `Footer` pone `/beneficios` en `Legal`, deja `"Seguridad"` como `<span>` y apunta todos los enlaces de Producto/Industrias/Empresa a 3 anclas repetidas.
- **Archivos involucrados**:
  - `apps/web/components/landing/{SocialProofMarquee.tsx:6-84, PricingSection.tsx:7-83, Navbar.tsx:13-19,36, Footer.tsx:8-24,59-101}`
  - `apps/web/lib/landing-i18n.ts:138-246,454-496`, `apps/web/app/(landing)/page.tsx:20`
  - `docs/diseño/Design-system.md:281,545`
- **Evidencia de cómo se verificó**: Lectura directa de los archivos de landing y `landing-i18n.ts`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan C T6 — Ronda 1): retirado "Foto pendiente" por encabezados risográficos (#AG-01..#AG-03), métricas verificables (24/7, Multi-sede, 0 empalmes), eliminado bloque muerto pricing/testimonials en landing-i18n.ts, agregado id="main-content" en app/(landing)/page.tsx y corregidos enlaces en Navbar/Footer (nota menor: beneficios/page.tsx:18 sin id="main-content")`

---

### `MEJ-15` — Riesgo de flash claro/oscuro (FOUC) en `ThemeProvider`, skeletons desalineados y acento fijo en Portal `[FE-27, DOC-21]`
- **ID**: `MEJ-15`
- **Descripción**: `ThemeProvider` lee `localStorage.getItem(THEME_KEY)` en `useSyncExternalStore` sin `try/catch` (lanzaría excepción si el storage está bloqueado) y sin script inline pre-hidratación en `app/layout.tsx`, pudiendo causar FOUC claro antes de aplicar `.dark`. Además, `PortalSkeletons` mezcla calendario y servicios a la vez, `agendas/loading.tsx` muestra una semana fija (`LUN 15`–`DOM 21`) y `BookingPortal.tsx:105` fija `accentColor="var(--grape)"` sin conectar a configuración del negocio.
- **Archivos involucrados**:
  - `apps/web/components/theme/ThemeProvider.tsx:28-50`, `apps/web/app/layout.tsx:36-52`
  - `apps/web/components/cliente/{PortalSkeletons.tsx:16-103, BookingPortal.tsx:105}`
  - `apps/web/app/(negocio)/agendas/loading.tsx:3-7`
- **Evidencia de cómo se verificó**: Lectura directa de los archivos citados. Comportamiento FOUC visual y revisión móvil 320px/teclado en navegador real permanecen en **`estado desconocido`**.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta` (código) / **`estado desconocido`** (comportamiento FOUC visual)
- **Estado**: `Resuelto en alcance Plan C en código local (Plan C T4 — Ronda 1; comportamiento FOUC/visual y 320px/teclado en navegador real en estado desconocido): try/catch en localStorage dentro de ThemeProvider.tsx y script inline anti-FOUC con try/catch en app/layout.tsx (pulido de PortalSkeletons, agendas/loading.tsx y accentColor dinámico fuera de alcance Plan C)`

---

### `MEJ-16` — Documentación obsoleta o con enlaces rotos (`README.md`, `SECURITY.MD`, `AGENTS.md`/`CLAUDE.md` y docs internos) `[DOC-22, SEC-16, ARQ-05, DOC-29]`
- **ID**: `MEJ-16`
- **Descripción**: Discrepancias relevantes entre documentación y código actual: (1) `README.md` referencia archivos inexistentes (`docs/planes/PLAN.md`, `PLAN_SOLUCIONES_BACKEND.md`, `SUPABASE_OLEADA3_CIERRE.md`, `tasks/`), omite rutas/endpoints reales (`/pagos`, `/reportes`, `/beneficios`, `/cards`, `POST /api/auth/business`, `DELETE /api/auth/account`, `/api/negocio/personal`, `DELETE` varios), lista rutas legales rotas (`/terminos`, `/privacidad`) y omite variables prioritarias `STRIPE_PRICE_STARTER/PRO/BUSINESS_*`; (2) `INVENTARIO_BACKEND.md:318` cita un `ModalEditarServicio` inexistente y `callback/route.ts:7` dice `"por Resend"` contradiciendo `README.md:403`; (3) `SECURITY.MD` contiene 3 líneas truncadas con erratas sin política de reporte; (4) `docs/CErtificados_recomendacion.md` es genérico con typo en el nombre; (5) faltan `CLAUDE.md`/`AGENTS.md` en la raíz del monorepo y `apps/web/AGENTS.md` es solo la plantilla genérica de Next.js sin enlazar `docs/reglas/*`.
- **Archivos involucrados**:
  - `README.md:11,225,292,306-315,371-388,403,516`, `SECURITY.MD:1-3`
  - `docs/INVENTARIO_BACKEND.md:318`, `docs/CErtificados_recomendacion.md:1-14`
  - `apps/web/app/api/auth/callback/route.ts:7`
  - `apps/web/AGENTS.md:1-9`, `apps/web/CLAUDE.md:1` (y ausencia en raíz)
- **Evidencia de cómo se verificó**: Listado de archivos con `find` y lectura directa de todos los documentos citados.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto en documentación local (Plan C T7 — Ronda 1): actualizados README.md, SECURITY.MD, docs/INVENTARIO_BACKEND.md, apps/web/AGENTS.md y creados AGENTS.md y CLAUDE.md en raíz con 0 enlaces rotos (nota menor: docs/BACKEND_SUPABASE.md:64 conserva mención histórica a getSucursalesByNegocio)`

---

### `MEJ-17` — Badges `"Pendiente"`/`"Próximamente"` obsoletos en Agendas y enlaces de navegación imprecisos `[FE-26, DOC-17]`
- **ID**: `MEJ-17`
- **Descripción**: (1) `AgendaFilters.tsx:53-57` muestra `<PendingBadge label="Pendiente" tooltip="Filtrado por profesional en desarrollo" />` aunque `useAgendaDerived.ts:21-23` sí implementa ese filtro; (2) `AgendaViewTabs.tsx:33-37` y `AgendaMonth.tsx:35-38` muestran `"Próximamente"` en una vista mensual ya operativa; (3) `DashboardWelcomeCard.tsx:65-68` enlaza `"Ver portal público"` a `"/"` si falta `negocioSlug` en lugar de deshabilitarlo; (4) `PersonalColaboradorActions.tsx:22` (`"Ver horarios"`) cambia de pestaña sin enfocar/filtrar al colaborador elegido.
- **Archivos involucrados**:
  - `apps/web/components/negocio/agendas/{AgendaFilters.tsx:53-57, AgendaViewTabs.tsx:30-38, AgendaMonth.tsx:35-38}`
  - `apps/web/lib/hooks/use-agenda-derived.ts:21-23`
  - `apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx:65-68`
  - `apps/web/components/negocio/personal/PersonalColaboradorActions.tsx:22`
- **Evidencia de cómo se verificó**: Lectura directa de `AgendaFilters.tsx:53-57`, `use-agenda-derived.ts:21-23` y demás componentes listados.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Resuelto en código local (Plan C T5 — Ronda 1): retirados <PendingBadge> obsoletos en AgendaFilters, AgendaViewTabs y AgendaMonth, botón "Ver portal público" deshabilitado sin href="/" en DashboardWelcomeCard y "Ver horarios" conectado a edición semanal en PersonalColaboradorActions`

---

## D. OPINIÓN

> [!NOTE]
> Las siguientes recomendaciones consolidan las opiniones técnicas y estratégicas de los 6 reportes para lograr una entrega viable en **máximo 15 días**. No implican ejecución automática; sirven como guía de decisión con el usuario.

### `OPI-01` — Recorte estratégico de alcance MVP (deshabilitar UI simulada vs implementarla en 15 días) `[ARQ-02, FE-03, FE-04, FE-13, FE-16, FE-18, BE-12, DOC-06, DOC-08, DOC-16, DOC-17]`
- **ID**: `OPI-01`
- **Descripción**: Con 15 días de horizonte y `33` hallazgos urgentes en flujos centrales (`URG-01`..`URG-33`), intentar construir desde cero en este plazo Stripe Connect real para `/pagos`, analítica dinámica para `/reportes`, cobro de anticipos en reservas, integración real de WhatsApp, notificaciones push/buscador global `⌘K`, Google OAuth y directorio `/clientes` eleva drásticamente el riesgo de fracaso. La recomendación honesta es **deshabilitar/ocultar en navegación y UI los módulos simulados o inacabados** (`/pagos` y `/reportes` marcados como `"Pronto"`, ocultar botón Google, switch de anticipo en línea, tab de usuarios fantasma, promesas de WhatsApp real/Realtime en copy, campana y buscador simulados) y redirigir `"Mejorar plan o gestionar"` del Dashboard al flujo real de suscripción conectado a `POST /api/negocio/suscripcion` (`INC-05`).
- **Archivos involucrados**:
  - `apps/web/lib/utils/shell-navigation.ts:54-66`
  - `apps/web/components/negocio/shell/{MobileNavigation,HeaderSearchOverlay,HeaderNotifications,SidebarBranchSelector}.tsx`
  - `apps/web/components/negocio/configuracion/{ConfiguracionTabHorarios,ConfiguracionTabSuscripcion,ConfiguracionTabUsuarios}.tsx`
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx`
  - `apps/web/app/(auth)/login/page.tsx`, `apps/web/components/cliente/{BookingStepDatos,BookingConfirmation}.tsx`
- **Evidencia de cómo se verificó**: Contraste entre la cantidad de módulos backed por mocks/stubs (`pagos-mock.ts`, `reportes-data.ts`, `whatsapp-service.ts`, `HeaderSearchOverlay`) y la carga crítica de correcciones verificadas en los 6 reportes.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo` (recortar/ocultar UI simulada) frente a `alto` (implementación completa)
- **Confianza**: `alta`
- **Estado**: `Pendiente`

---

### `OPI-02` — Hoja de ruta en 3 oleadas para los 15 días (Seguridad/Facturación → Flujos Core → QA Integrado) `[BE-01, BE-02, BE-03, FE-02, FE-05, SEC-01, SEC-02, SEC-03, SEC-07]`
- **ID**: `OPI-02`
- **Descripción**: Para llegar a producción en 15 días sin bloqueos operativos, conviene ejecutar estrictamente en este orden:
  1. **Días 1–3 (Seguridad, dinero y build/CI):** cerrar fail-open en webhooks Stripe (`URG-01`) y Turnstile (`URG-02`), corregir plan `business` `$0` y pasarela manual (`URG-03`), blindar las 4 rutas omitidas en `proxy.ts` (`URG-04`), corregir `catch` en `use-personal-mutations.ts` (`URG-05`), migrar fuentes a `next/font/local` (`URG-24`), limpiar contaminación `mock.module` (`URG-25`) y añadir `typecheck` en CI (`URG-33`).
  2. **Días 4–9 (Flujos operativos end-to-end):** desbloquear `BRANCH_SCHEDULE_REQUIRED` creando horario inicial al dar de alta sede/onboarding y conectar edición de horarios semanales (`INC-03`), resolver `"Cualquier profesional disponible"` (`URG-06`), notas internas y ciclo de citas (`URG-10`), guardado de `/configuracion` (`URG-11`), KPIs reales y nombres de sede/servicio en Dashboard (`URG-12`, `URG-13`), teléfono E.164 (`URG-14`), subida de archivos vía Route Handler con cookies `HttpOnly` (`URG-08`) y cita manual autenticada (`INC-07`).
  3. **Días 10–15 (Cierre público/legal y validación staging):** resolver contraste/`.dark` en portal (`URG-15`, `URG-31`), completar legales (`INC-11`), limpiar `/cards`/`(beneificios)` (`URG-22`) y landing (`MEJ-14`), y ejecutar la batería de staging.
- **Archivos involucrados**:
  - `auditoria/pruebas_build_calidad.md:287-298` y módulos listados en `URG-01`..`URG-25`, `INC-03`, `INC-07`, `INC-11`.
- **Evidencia de cómo se verificó**: Análisis de bloqueos funcionales demostrados entre reportes (ej. `BE-02` bloquea cualquier alta de especialista en negocios nuevos; `BE-03`/`SEC-07` impide subir logos/avatares tras login normal; `FE-05` rompe la reserva por defecto).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Pendiente`

---

### `OPI-03` — Validación obligatoria en ambiente staging real para cerrar todos los ítems en `estado desconocido` `[FE-28, QA-02, QA-08, BE-16, DOC-15]`
- **ID**: `OPI-03`
- **Descripción**: Toda la validación local observada (`445` tests, `tsc`, `eslint`) se ejecutó sobre mocks (`MockQueryBuilder`, `NODE_ENV=test` sin rate limiting ni Turnstile) y sin navegador real ni conexión a Supabase/Stripe/Sentry. Antes de liberar en el día 15, es imprescindible ejecutar en un ambiente staging real: (1) `next build` completo; (2) `supabase/tests/wave3_role_matrix_rollback.sql` y `apps/web/scripts/verify-wave3-remote.ts` (parametrizando el ID fijo `dolpnpuycjfppflcqexe`); (3) specs reparados de Playwright E2E en navegador real (incluyendo hidratación de `Recharts`, `Preline`, `TurnstileWidget`, `<dialog>`, FOUC y móvil 320px/teclado); (4) auditoría manual en el Dashboard de Supabase de las 25 migraciones, límites de buckets y *Leaked Password Protection* (`INF-03`).
- **Archivos involucrados**:
  - `apps/web/e2e/{booking.pw.ts, booking-branches.pw.ts}`, `apps/web/playwright.config.ts`
  - `supabase/tests/wave3_role_matrix_rollback.sql`, `apps/web/scripts/verify-wave3-remote.ts:1-16`
  - `apps/web/components/{theme/PrelineScript.tsx, security/TurnstileWidget.tsx, ui/Modal.tsx}`
- **Evidencia de cómo se verificó**: Resultados reales de auditoría local en solo lectura donde `next build`, Playwright E2E, SQL remoto, secretos de despliegue y runtime visual quedaron marcados explícitamente en **`estado desconocido`**.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `estado desconocido`
- **Estado**: `Pendiente`

---

### `OPI-04` — Criterio arquitectónico: qué refactorizar ahora vs posponer post-lanzamiento `[ARQ-04, ARQ-06, ARQ-10, QA-11, SEC-04, SEC-17, DOC-28]`
- **ID**: `OPI-04`
- **Descripción**: Conviene **ejecutar antes de la entrega**: (1) romper el ciclo SCC de 42 archivos (`URG-23`) moviendo `UnifiedColaborador` a `lib/types/index.ts` y eliminando auto-imports de barrel en `lib/hooks`; (2) mover `shadcn` a `devDependencies` (o retirarlo) y retirar `preline` (`0` usos `data-hs-`) para sanear el bundle (`MEJ-02`); (3) retirar `getSucursalesByNegocio` para dejar `servicio.ts` por debajo de `205` líneas (`MEJ-03`, `DOC-28`); y (4) decidir la política de acceso `authenticated` en PostgREST (`URG-16`): si el frontend no escribe directo a PostgREST, revocar `INSERT`/`UPDATE` a `authenticated` cierra el bypass de límites de plan sin rehacer triggers SQL. En cambio, conviene **posponer post-entrega**: dividir las `26`–`28` funciones backend > `60` líneas (`MEJ-07`), migrar los `108` `<button>` / `7` tablas (`MEJ-04`), y reescribir la suite de tests UI acoplados a clases literales Tailwind (`ui-components.test.ts`, `dashboard-visual-alignment.test.tsx`, `extended-views.test.tsx`, `sucursales-servicios.test.tsx` en `QA-11`), priorizando en estos 15 días únicamente pruebas de comportamiento de hooks críticos y `--coverage`.
- **Archivos involucrados**:
  - `apps/web/lib/types/index.ts`, `apps/web/package.json`, `apps/web/lib/backend/sucursales/servicio.ts:13-63`
  - `supabase/migrations/20260930015324_wave3_role_rls_grants.sql`
  - `apps/web/tests/{ui-components.test.ts, dashboard-visual-alignment.test.tsx, extended-views.test.tsx, shell.test.ts, agendas.test.tsx, sucursales-servicios.test.tsx}`
- **Evidencia de cómo se verificó**: Análisis de impacto y esfuerzo en `QA-11`, `DOC-28`, `ARQ-04`, `ARQ-06`, `ARQ-10`, `SEC-04` y `REGLAS_BACKEND.md:34-38`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
- **Estado**: `Pendiente`

---

### `OPI-05` — Alineación de toolchain y gobernanza para evitar regresiones `[QA-07, QA-09, DOC-29, ARQ-05]`
- **ID**: `OPI-05`
- **Descripción**: Sincronizar la versión declarada de Bun (`1.3.14` en `package.json:18` y `.github/workflows/ci.yml:15`) con la instalada (`1.4.2`), activar `--max-warnings=0` en ESLint (`MEJ-12`), crear `.env.example` documentando la precedencia de `STRIPE_PRICE_STARTER/PRO/BUSINESS_*` (`INC-17`), y enlazar `docs/reglas/REGLAS_FRONTEND.md`, `docs/reglas/REGLAS_BACKEND.md` y `docs/BACKEND_SUPABASE.md` desde `CLAUDE.md`/`AGENTS.md` en la raíz del monorepo para que cualquier trabajo en las próximas 2 semanas respete las reglas vigentes.
- **Archivos involucrados**:
  - `package.json:18`, `.github/workflows/ci.yml:15`, `apps/web/package.json`
  - `apps/web/CLAUDE.md:1`, `apps/web/AGENTS.md:1-9`, `docs/reglas/{REGLAS_FRONTEND,REGLAS_BACKEND}.md`
- **Evidencia de cómo se verificó**: Lectura de manifiestos/CI, ejecución de `bun --version` (`1.4.2`) y verificación de ausencia de `CLAUDE.md`/`AGENTS.md` en la raíz del monorepo.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`
- **Estado**: `Pendiente`

---

## 4. Trazabilidad Completa de Hallazgos Originales (113 → 73)

| Reporte origen | Mapeo a hallazgos consolidados |
|---|---|
| `arquitectura_estructura.md` (`ARQ-01`–`ARQ-10`) | `ARQ-01`→`URG-22`; `ARQ-02`→`INC-01,INC-02,INC-03,INC-06` (`OPI-01`); `ARQ-03`→`URG-04`; `ARQ-04`→`URG-23` (`OPI-04`); `ARQ-05`→`INC-12,URG-33,INC-17,MEJ-16` (`OPI-05`); `ARQ-06`→`MEJ-02,URG-07` (`OPI-04`); `ARQ-07`→`MEJ-03,INC-16`; `ARQ-08`→`MEJ-04`; `ARQ-09`→`MEJ-05`; `ARQ-10`→`MEJ-07` (`OPI-04`). |
| `frontend_ui_rutas.md` (`FE-01`–`FE-28`) | `FE-01`→`URG-04`; `FE-02`→`URG-05` (`OPI-02`); `FE-03`→`INC-01` (`OPI-01`); `FE-04`→`INC-02` (`OPI-01`); `FE-05`→`URG-06` (`OPI-02`); `FE-06`→`URG-15`; `FE-07`→`INC-09`; `FE-08`→`URG-11`; `FE-09`→`URG-12`; `FE-10`→`URG-13`; `FE-11`→`URG-14`; `FE-12`→`INC-07`; `FE-13`→`INC-08` (`OPI-01`); `FE-14`→`INC-08`; `FE-15`→`URG-08`; `FE-16`→`INC-10` (`OPI-01`); `FE-17`→`INC-03,INC-06,INC-15`; `FE-18`→`INC-04` (`OPI-01`); `FE-19`→`URG-10`; `FE-20`→`URG-30`; `FE-21`→`URG-22,INC-11,MEJ-14`; `FE-22`→`URG-31`; `FE-23`→`URG-32`; `FE-24`→`MEJ-13`; `FE-25`→`MEJ-06`; `FE-26`→`MEJ-17,MEJ-14`; `FE-27`→`INC-16,MEJ-15`; `FE-28`→`OPI-03,URG-07`. |
| `backend_api_supabase.md` (`BE-01`–`BE-16`) | `BE-01`→`URG-01` (`OPI-02`); `BE-02`→`INC-03` (`OPI-02`); `BE-03`→`URG-08` (`OPI-02`); `BE-04`→`URG-09`; `BE-05`→`URG-10`; `BE-06`→`URG-19`; `BE-07`→`URG-20,INC-07`; `BE-08`→`URG-21`; `BE-09`→`URG-02`; `BE-10`→`URG-03`; `BE-11`→`URG-27`; `BE-12`→`INC-01,INC-02,INC-04,INC-05,INC-06,INC-10,INC-16,URG-32` (`OPI-01`); `BE-13`→`URG-28,URG-17,INC-12`; `BE-14`→`MEJ-08,URG-29`; `BE-15`→`MEJ-07,URG-04`; `BE-16`→`URG-26` (`OPI-03`). |
| `pruebas_build_calidad.md` (`QA-01`–`QA-11`) | `QA-01`→`URG-24`; `QA-02`→`URG-07` (`OPI-03`); `QA-03`→`URG-25`; `QA-04`→`INC-13`; `QA-05`→`MEJ-01`; `QA-06`→`INC-14,URG-05`; `QA-07`→`URG-33` (`OPI-05`); `QA-08`→`URG-26` (`OPI-03`); `QA-09`→`MEJ-12,URG-05` (`OPI-05`); `QA-10`→`INC-01,INC-02`; `QA-11`→`OPI-04`. |
| `seguridad_config_dependencias.md` (`SEC-01`–`SEC-19`) | `SEC-01`→`URG-02` (`OPI-02`); `SEC-02`→`URG-01` (`OPI-02`); `SEC-03`→`URG-03` (`OPI-02`); `SEC-04`→`URG-16` (`OPI-04`); `SEC-05`→`URG-04`; `SEC-06`→`URG-17`; `SEC-07`→`URG-08` (`OPI-02`); `SEC-08`→`URG-18`; `SEC-09`→`URG-28`; `SEC-10`→`URG-29`; `SEC-11`→`MEJ-09`; `SEC-12`→`MEJ-10`; `SEC-13`→`MEJ-11`; `SEC-14`→`INC-12`; `SEC-15`→`INC-17`; `SEC-16`→`MEJ-16`; `SEC-17`→`MEJ-02` (`OPI-04`); `SEC-18`→`INC-18`; `SEC-19`→`INC-07`. |
| `pendientes_documentacion.md` (`DOC-01`–`DOC-29`) | `DOC-01`→`URG-01`; `DOC-02`→`URG-01`; `DOC-03`→`URG-02`; `DOC-04`→`URG-10`; `DOC-05`→`URG-04`; `DOC-06`→`INC-01,INC-02,INC-04,INC-05` (`OPI-01`); `DOC-07`→`INC-07`; `DOC-08`→`INC-09,URG-11,URG-32,INC-06` (`OPI-01`); `DOC-09`→`URG-17`; `DOC-10`→`INC-11`; `DOC-11`→`URG-21,MEJ-08`; `DOC-12`→`URG-05,URG-09`; `DOC-13`→`INC-03,INC-06`; `DOC-14`→`INC-15`; `DOC-15`→`URG-26,URG-28` (`OPI-03`); `DOC-16`→`INC-08` (`OPI-01`); `DOC-17`→`INC-10,MEJ-17` (`OPI-01`); `DOC-18`→`URG-19,URG-20,URG-27,URG-03`; `DOC-19`→`MEJ-08`; `DOC-20`→`MEJ-14`; `DOC-21`→`URG-15,URG-31,MEJ-15`; `DOC-22`→`MEJ-16`; `DOC-23`→`INC-16,MEJ-03,INC-12`; `DOC-24`→`INC-03`; `DOC-25`→`INC-17`; `DOC-26`→`MEJ-04`; `DOC-27`→`URG-22`; `DOC-28`→`OPI-04,MEJ-07,MEJ-12`; `DOC-29`→`OPI-05,URG-33,MEJ-16`. |

---

## 5. Seguimiento de Ejecución — Plan B (Urgente + Desbloqueo `INC-03`)

- **Rama de respaldo previa:** `backup-pre-plan-b-urgente` (`13d6e59`)
- **Plan de implementación:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md) (`T1`–`T15`, 4 lotes sin colisión de archivos)
- **Revisión independiente final:** [revision_plan_b_ronda2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_b_ronda2.md) (**15 `APROBADA` / 0 `RECHAZADA`** sobre `154` archivos modificados/eliminados y `4` nuevos respecto a `backup-pre-plan-b-urgente`)
- **Documento de cierre e inventario siguiente fase:** [cierre_plan_b.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_b.md)

### Balance actual de hallazgos (`URG-01`..`URG-33` + `INC-03`)

- **`URG-*` resueltos localmente y/o verificados en SQL remoto (`28`):**
  - `22` puramente locales/estáticos (`Resuelto localmente (Plan B — Ronda 2)`): `URG-03`, `URG-04`, `URG-05`, `URG-06`, `URG-09`, `URG-11`, `URG-12`, `URG-13`, `URG-14`, `URG-15`, `URG-18`, `URG-20`, `URG-21`, `URG-22`, `URG-23`, `URG-24`, `URG-25`, `URG-29`, `URG-30`, `URG-31`, `URG-32`, `URG-33`.
  - `4` resueltos y verificados tanto en código local como en SQL remoto (`dolpnpuycjfppflcqexe`, ver [verificacion_supabase_remoto.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/verificacion_supabase_remoto.md)): `URG-10` (`ADD COLUMN notas_internas` + `GRANT UPDATE`), `URG-16` (`private.enforce_subscription_and_quota()` + triggers), `URG-27` (enforcement transaccional de cuotas con `FOR UPDATE`), `URG-28` (`file_size_limit = 5242880` y MIME raster en `storage.buckets`).
  - `1` con `GRANT DELETE` verificado en SQL remoto y pendiente solo de webhook Stripe live: `URG-01`.
  - `1` con validación de fechas resuelta en código y pendiente solo de confirmación interactiva MCP para recrear RPCs con `FOR UPDATE` (por contener `delete from` en el cuerpo PL/pgSQL): `URG-19`.
- **`URG-*` resueltos en código con validación de runtime/proveedor externo en `estado desconocido` (`4`):** `URG-02` (Turnstile live), `URG-07` (Playwright navegador real), `URG-08` (upload E2E con cookie `HttpOnly` en navegador), `URG-17` (Upstash Redis live).
- **`URG-*` parcialmente verificado en BD remota (`1`):** `URG-26` (esquema/RLS/grants/triggers/buckets/advisors verificados en `dolpnpuycjfppflcqexe`; pendiente proveedores externos y *Leaked Password Protection* en Auth Dashboard).
- **`INC-03` (`A. INCOMPLETO`):** actualizado a `Parcial (desbloqueo backend en sucursal/alta profesional completado en Plan B T6; pendiente UI de edición semanal)`.

### Pendientes y riesgos antes de liberar a producción

1. **Validación viva obligatoria en Staging (`estado desconocido`):** ejecutar `supabase db push` (incluyendo `20261120120000_wave4_urgent_security_and_schedules.sql`), `supabase/tests/wave3_role_matrix_rollback.sql` con `psql`, `verify-wave3-remote.ts` (`WAVE3_REMOTE_PROJECT`), `bun run test:e2e` en navegador Chromium real y verificación manual de secretos/Auth/Storage/Stripe/Turnstile/Upstash Redis.
2. **Riesgos operativos/residuales al pasar a despliegue:** sin variables `STRIPE_WEBHOOK_SECRET` o `CLOUDFLARE_TURNSTILE_*` configuradas, los endpoints cerrados *fail-closed* devolverán `500`/`503`; los nuevos triggers `enforce_subscription_and_quota` rechazarán altas/reactivaciones en `sucursales`/`profesionales` cuando falte suscripción vigente (`SUBSCRIPTION_EXPIRED`/`LIMIT_EXCEEDED`); permanecen observaciones menores fuera de alcance Plan B (`BookingConfirmation.tsx` sin `timeZone` en `calendarEvent`, `use-register-brand.ts` importando `AuthBrandContext`, `getSucursalesByNegocio` conservada por test existente).

---

## 6. Seguimiento de Ejecución — Plan A (`A. INCOMPLETO`: `INC-01`..`INC-18`)

- **Checkpoint / rama de respaldo previa:** `backup-pre-plan-a-incompleto` (`ef9d8d2`)
- **Plan de implementación:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md) (`T1`–`T13`, 3 lotes sin colisión de archivos bajo estrategia `OPI-01`)
- **Revisión independiente final:** [revision_plan_a_ronda2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_a_ronda2.md) (**13 `APROBADA` / 0 `RECHAZADA`** sobre `90` archivos rastreados modificados y `8` archivos nuevos respecto a `backup-pre-plan-a-incompleto`)
- **Documento de cierre e inventario `C. MEJORABLE`:** [cierre_plan_a.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_a.md)

### Balance actual de hallazgos (`INC-01`..`INC-18`)

- **Resueltos en código local — flujos operativos/legales y cobertura prioritaria (`7`):**
  - `INC-03` (Plan B `T6` backend + Plan A `T6`/`T8` UI de horarios semanales; observación menor: `PersonalView.tsx:98` no pasa `onEditHorario` a `<PersonalHorarios>`; ejecución en navegador real en `estado desconocido`).
  - `INC-06` (`/api/negocio/personal` conectado con RBAC en Configuración; navegador en `estado desconocido`).
  - `INC-07` (`POST /api/negocio/citas` autenticado, profesional elegible, disponibilidad real y cero UUID nulo; navegador en `estado desconocido`).
  - `INC-11` (textos legales sin `<PendingField>`, `robots: index: true` y fallbacks `/legal/*`; revisión comercial de razón social/RFC fiscal sujeta a confirmación antes de producción).
  - `INC-13` (alcance Plan A cubierto con mocks locales: `POST /api/auth/business`, `horarios-especiales`, `suscripcion` + `portal`, `POST /api/negocio/citas` + RBAC `receptionist`/`professional` y `PATCH /api/negocio/sucursales`; quedan sin happy path `200` directo de handler `POST /api/auth/login` y `GET /api/negocio/configuracion`).
  - `INC-14` (alcance prioritario `OPI-04` cubierto con `createRoot`+`act` sobre los 7 hooks críticos; hooks secundarios y migración masiva desde `renderToStaticMarkup` pospuestos post-lanzamiento).
  - `INC-15` (`PATCH /api/negocio/sucursales` + modales de edición para sedes y servicios en `/sucursales`; navegador en `estado desconocido`).
- **Resueltos bajo recorte MVP `OPI-01` en código local (`5`):**
  - `INC-01` (`/pagos` deshabilitado `"Pronto"` en navegación, enlaces del Dashboard redirigidos/retirados y banner de vista previa simulada; subtítulo residual `"de pasarela en tiempo real."` en `PagosHeaderBanner.tsx:15`; Stripe Connect real pospuesto post-MVP).
  - `INC-02` (`/reportes` deshabilitado `"Pronto"` en navegación con banner de vista previa simulada; analítica dinámica real pospuesta post-MVP).
  - `INC-04` (controles de anticipo obligatorio deshabilitados con `"Próximamente"` en `ConfiguracionTabHorarios`; cobro en línea pospuesto post-MVP).
  - `INC-10` (eliminado `console.log` y falso `enviado: true` en WhatsApp, copy honesto `confirmada` vs pendiente y despliegue de `politica_cancelacion` real en portal; WhatsApp real y autocancelación pospuestos post-MVP).
  - `INC-16` (retirado copy `"en tiempo real"` en `DashboardCitas` y `DashboardCitasEmpty`; directorio `/clientes` y publicación SQL `supabase_realtime` quedan fuera de alcance MVP).
- **Resuelto parcialmente en código local (`1`):**
  - `INC-08` (campana sin punto naranja falso y búsqueda rápida `⌘K` conectada; selector de sucursal soporta `"Todas las sedes"` y emite `agendur:branch-change`, pero las vistas `Dashboard`/`Agendas` aún no se suscriben a ese evento para filtrar globalmente).
- **Resueltos en código/configuración local con validación remota/red en `estado desconocido` (`5`):**
  - `INC-05` (selector de planes y Stripe Portal condicional listos en código; flujo Stripe Checkout/Portal en vivo en `estado desconocido`).
  - `INC-09` (botón Google `"Próximamente"` por `OPI-01`, validación inline y `resetPasswordForEmail` en `/login`; entrega real de correos SMTP/Auth en `estado desconocido`).
  - `INC-12` (`instrumentation-client.ts`, scrubbing PII y `tracesSampleRate: 0.1` en prod; `withSentryConfig` omitido deliberadamente en `next.config.ts` para preservar build offline sin source maps; telemetría Sentry en vivo en `estado desconocido` y nota menor en mocks de `processing-overlay.test.tsx`/`errors.test.tsx`).
  - `INC-17` (`.env.example` creado y `minimum_password_length = 8` en `supabase/config.toml`; secretos reales en despliegue y Auth Dashboard remoto en `estado desconocido`).
  - `INC-18` (`bun audit --audit-level=high` añadido a `.github/workflows/ci.yml`; auditoría online en `estado desconocido` por entorno offline).

### Pendientes y riesgos antes de liberar a producción

1. **Validación viva pendiente (`estado desconocido`):** aplicar las 2 RPCs con `FOR UPDATE` (`replace_special_schedule` y `replace_professional_schedule`) y registrar `20261120120000` en `schema_migrations`, correr `wave3_role_matrix_rollback.sql` y `verify-wave3-remote.ts` en staging, ejecutar Playwright E2E en Chromium real, validar telemetría viva Sentry, entrega SMTP de recuperación Auth, Stripe/Turnstile/Upstash en vivo y `bun audit --audit-level=high` en entorno con red.
2. **Brechas residuales de código en alcance MVP:** los 3 residuales de código (`INC-08` filtro global de sede, `INC-01` subtítulo en `PagosHeaderBanner.tsx:15` e `INC-03` `onEditHorario` en `PersonalView.tsx:99`) quedaron cerrados en Plan C `T5`; resta únicamente la confirmación comercial de razón social/RFC (`INC-11`) y las validaciones vivas en staging.

---

## 7. Seguimiento de Ejecución — Plan C (`C. MEJORABLE` + Residuales Plan A)

- **Checkpoint / rama de respaldo previa:** `backup-pre-plan-c-mejorable` (`5e73256`)
- **Plan de implementación:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md) (`T1`–`T7`, 3 lotes sin colisión de archivos bajo criterio `OPI-04`/`OPI-05`)
- **Revisión independiente final:** [revision_plan_c_ronda1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_c_ronda1.md) (**7 `APROBADA` / 0 `RECHAZADA`** sobre `69` archivos modificados, `6` eliminados y `3` archivos nuevos de código/gobernanza respecto a `backup-pre-plan-c-mejorable`)
- **Documento de cierre y evaluación `D. OPINIÓN`:** [cierre_plan_c.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_c.md)

### Balance actual de hallazgos (`MEJ-01`..`MEJ-17` + `3` residuales de Plan A)

- **Resueltos en alcance Plan C (`13` ítems `MEJ-*`):**
  - **Locales (`9`):** `MEJ-01` (flags de prueba y tests `429`/Turnstile sin tolerancias `500`), `MEJ-02` (retiro `preline`/`PrelineScript`/`ThemeSwitch`, `shadcn` a `devDependencies`, `bun.lock` y manifiestos offline), `MEJ-03` (eliminación de los 6 módulos huérfanos, retiro de `getSucursalesByNegocio` reduciendo `servicio.ts` a `230 <= 250`L, retiro de `FloatingNavbarWithCta` y exports sin uso en `cita-drawer-helpers.ts`), `MEJ-08` (tipos `Negocio`/`AuthMeResponse`, deduplicación `listNegocioAccess` en `/api/auth/me` y fallback `"negocio"` en `generateSlug`), `MEJ-09` (`isValidUuid`/`isValidResourceId`, `22P02 -> 400 INVALID_UUID`, E.164 en todas las sucursales y límite `notas_admin <= 1000`), `MEJ-12` (`--max-warnings=0` con `0` warnings), `MEJ-14` (reemplazo `"Foto pendiente"`, métricas verificables, limpieza `landing-i18n.ts`, `#main-content` en landing y enlaces `Navbar`/`Footer`), `MEJ-16` (`README.md`, `SECURITY.MD`, `INVENTARIO_BACKEND.md`, `apps/web/AGENTS.md` y creación de `AGENTS.md`/`CLAUDE.md` en raíz), `MEJ-17` (retiro `<PendingBadge>` en Agendas, botón portal seguro y `"Ver horarios"`).
  - **Locales con verificación en staging/navegador en `estado desconocido` (`4`):** `MEJ-10` (helper `origin.ts` tras reverse proxy TLS en staging), `MEJ-11` (`poweredByHeader: false`, `Permissions-Policy` y `CSP` en `next.config.ts`, pendiente prueba en staging), `MEJ-13` (accesibilidad por teclado en Agendas, `defaultSucursalId` y cierre por backdrop en `PersonalRolesModal`, pendiente navegador real), `MEJ-15` (`try/catch` `localStorage` en `ThemeProvider` y script anti-FOUC en `layout.tsx`, comportamiento FOUC/visual en navegador real en `estado desconocido` y pulido menor de skeletons/acento fuera de alcance Plan C).
- **Diferidos post-lanzamiento según `OPI-04` (`4` ítems `MEJ-*`):**
  - `MEJ-04` (con `normalizeSupabaseUrl` unificada en `lib/supabase/client.ts` en `T2` y cierre por backdrop en `PersonalRolesModal.tsx` en `T5`; migración masiva de `108` `<button>`, `7` tablas, `7` modales/drawers y `6` `fetch()` pospuesta).
  - `MEJ-05` (`page.tsx` y `layout.tsx` en `<= 100`L; refactor Server/Client en `8` `page.tsx` y queries en componentes pospuesto).
  - `MEJ-06` (regla `:focus-visible` global activa en `globals.css:251-254`; reemplazo de `154` hex inline, `46` `outline-none/hidden` y `6` multi-exports pospuesto).
  - `MEJ-07` (`servicio.ts` reducido a `230 <= 250`L en `T3`; partición de `~26–28` funciones backend `> 60`L, homologación `{ ok, success }` y `baseline.sql` inmutable pospuestos).
- **Cierre de los `3` residuales de Plan A (`T5`):** `INC-01` (copy `"en tiempo real."` retirado en `PagosHeaderBanner.tsx:15`), `INC-03` (`onEditHorario` conectado en `PersonalView.tsx:99` y `PersonalColaboradorActions.tsx`), `INC-08` (`useSelectedBranchId()` conectado en `Dashboard` y `Agendas`).
- **Notas menores observacionales y pendientes en staging (`estado desconocido`):**
  - Notas menores heredadas: `apps/web/app/(beneficios)/beneficios/page.tsx:18` usa `<Navbar />` con `#main-content` pero `<main>` carece de `id="main-content"`; `docs/BACKEND_SUPABASE.md:64` conserva la mención histórica a `getSucursalesByNegocio`.
  - Bloque staging/red pendiente: aplicar `FOR UPDATE` en las 2 RPCs de `20261120120000_wave4_urgent_security_and_schedules.sql`, correr `wave3_role_matrix_rollback.sql` y `verify-wave3-remote.ts`, ejecutar `bun run test:e2e` y validación visual/FOUC/teclado en navegador real, comprobar `CSP` + reverse proxy TLS (`MEJ-10`, `MEJ-11`), probar en vivo Stripe/Turnstile/Upstash Redis/Sentry/Auth SMTP y ejecutar `bun audit --audit-level=high` con red.
