# Auditoría de Arquitectura y Estructura — Agendur

- **Fecha de auditoría:** 2026-11-20
- **Alcance:** Monorepo (`package.json`, `turbo.json`, `bun.lock`), configuración de `apps/web` (`package.json`, `tsconfig.json`, `next.config.ts`, `proxy.ts`, `instrumentation.ts`, `CLAUDE.md`, `AGENTS.md`), organización real (`app/`, `components/`, `lib/`, `types/`), acoplamiento, código muerto/duplicado y cumplimiento de `docs/reglas/*` y `docs/planes/GUIA_REFACTOR_FRONTEND.md`.
- **Plazo de entrega objetivo:** 15 días.
- **Modo:** Solo lectura sobre el repositorio (único archivo generado: `auditoria/arquitectura_estructura.md`).

## Resumen de verificación base (solo lectura)

| Comprobación | Comando ejecutado (desde `apps/web`) | Resultado observado | Confianza |
|---|---|---|---|
| Linter | `bun run lint` | `exit 0` — 0 errores, 5 warnings (`Modal.tsx:36`, `use-personal-mutations.ts:72`, `use-shell-actions.ts:47`, 2 en `tests/`) | `alta` |
| TypeScript | `bunx tsc --noEmit --incremental false` | `exit 0` — 0 errores de compilación de tipos | `alta` |
| Suite unitaria | `bun test` | `exit 0` — 445 pass, 0 fail, 2190 `expect()` en 47 archivos | `alta` |
| Build de producción | `bun run build` | No ejecutado en modo solo lectura dentro del sandbox (requiere escritura en `.next/` y descarga de Google Fonts según `docs/INVENTARIO_BACKEND.md:468`) | `estado desconocido` |
| Telemetría Sentry cliente y runtime remoto | — | Sin comprobación contra Sentry/Supabase/Stripe en vivo | `estado desconocido` |

---

## Hallazgos

### ARQ-01
- **ID preliminar**: `ARQ-01`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Existe una ruta de desarrollo/referencia `/cards` expuesta públicamente junto a `/beneficios` dentro de un route group mal escrito `(beneificios)`, conservando comentarios de borrador (`// archivo de cards como referencia base de dj, mañana le continuo`). Además, el dominio `components/beneficios/` no figura en la lista oficial de dominios de `REGLAS_FRONTEND.md`. Para una entrega en 15 días, dejar una ruta interna `/cards` pública y con naming roto expone vistas de prueba en producción e induce confusión sobre la estructura oficial de dominios.
- **Archivos involucrados**:
  - `apps/web/app/(beneificios)/layout.tsx:1-9`
  - `apps/web/app/(beneificios)/beneficios/page.tsx:1-27`
  - `apps/web/app/(beneificios)/cards/layout.tsx:1-8`
  - `apps/web/app/(beneificios)/cards/page.tsx:1-28`
  - `apps/web/components/beneficios/index.ts`
  - `docs/reglas/REGLAS_FRONTEND.md:97`
- **Evidencia de verificación**: Lectura directa de los 4 archivos en `apps/web/app/(beneificios)/` y de `REGLAS_FRONTEND.md:97`; ejecución de `grep -rnE "beneificios|beneficios|/cards" apps/web docs --exclude-dir=.next --exclude-dir=node_modules --exclude="tsconfig.tsbuildinfo"` confirmando que `/cards` no tiene ningún enlace en `Navbar`, `Footer` ni en otro módulo de la aplicación.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

### ARQ-02
- **ID preliminar**: `ARQ-02`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Desconexión estructural entre navegación/UI y backend en dos sentidos opuestos:
  1. Dos módulos habilitados en el menú principal (`shell-navigation.ts:54-66`, sin `disabled: true` y etiquetados `"Nuevo"`) operan con datos ficticios desconectados de la API: `/pagos` (`PagosPage`) filtra el arreglo estático `TRANSACCIONES_MOCK` (`pagos-mock.ts`) y `PagosKpiGrid` renderiza montos fijos (`$48,250.00 MXN`); `/reportes` (`ReportesPage`) mantiene filtros locales en `useReportesFilters` pero no pasa `rangoRapido` ni `sucursalSeleccionada` a sus hijos (`ReportesKpiGrid`, `ReportesOcupacionChart`, `ReportesServiciosChart`, `ReportesInasistenciasChart`), que consumen constantes fijas de `reportes-data.ts` y KPIs hardcodeados (`78.4%`, `142`, `$420.00 MXN`).
  2. Existen 3 endpoints completos y sus módulos backend sin ningún consumidor en frontend: `/api/negocio/personal` (492 líneas entre `route.ts` y `lib/backend/personal/*`, mientras `PersonalView` consume `/api/negocio/profesionales` + `/api/cliente/catalogo`), `/api/negocio/sucursales/horarios` y `/api/negocio/profesionales/horarios`.
  Para el plazo de 15 días, publicar `/pagos` y `/reportes` con cifras simuladas como módulos activos es un riesgo crítico de producto, y mantener rutas API desconectadas duplica modelos de negocio (especialmente `personal` vs `profesionales`).
- **Archivos involucrados**:
  - `apps/web/lib/utils/shell-navigation.ts:54-66`
  - `apps/web/app/(negocio)/pagos/page.tsx:13-64`
  - `apps/web/lib/hooks/use-pagos-filters.ts:1-48`
  - `apps/web/lib/utils/pagos-mock.ts:1-74`
  - `apps/web/components/negocio/pagos/PagosKpiGrid.tsx:10-77`
  - `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx:33-56`
  - `apps/web/app/(negocio)/reportes/page.tsx:12-41`
  - `apps/web/lib/hooks/use-reportes-filters.ts:1-18`
  - `apps/web/lib/utils/reportes-data.ts:1-35`
  - `apps/web/components/negocio/reportes/ReportesKpiGrid.tsx:8-75`
  - `apps/web/components/negocio/reportes/ReportesOcupacionChart.tsx:15-82`
  - `apps/web/app/api/negocio/personal/route.ts:1-78`
  - `apps/web/lib/backend/personal/{directorio,agregar-personal,actualizar-personal}.ts`
  - `apps/web/app/api/negocio/sucursales/horarios/route.ts:1-93`
  - `apps/web/app/api/negocio/profesionales/horarios/route.ts:1-108`
- **Evidencia de verificación**: Lectura directa de las páginas, hooks, KPIs, gráficas y archivos de datos citados; `grep -rnE "/api/negocio/personal|/api/negocio/sucursales/horarios|/api/negocio/profesionales/horarios" apps/web` devolvió cero importadores/llamadores en `app/`, `components/` y `lib/hooks/` (solo `tests/` y `scripts/verify-wave3-remote.ts`).
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

### ARQ-03
- **ID preliminar**: `ARQ-03`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El guard de navegación en `apps/web/proxy.ts` protege únicamente `/dashboard`, `/agendas`, `/onboarding` y `/sucursales`, omitiendo las otras cuatro rutas privadas del mismo grupo `(negocio)`: `/personal`, `/configuracion`, `/pagos` y `/reportes`. Aunque las APIs validan sesión/capacidades en servidor, un usuario anónimo recibe directamente el HTML/JS cliente de esas cuatro pantallas (incluyendo los datos mock de `/pagos` y `/reportes`) sin redirección a `/login`. Corregir esta asimetría toma minutos y cierra una brecha obvia de borde antes de la entrega.
- **Archivos involucrados**:
  - `apps/web/proxy.ts:69-101`
  - `apps/web/app/(negocio)/personal/page.tsx:1-7`
  - `apps/web/app/(negocio)/configuracion/page.tsx:1-5`
  - `apps/web/app/(negocio)/pagos/page.tsx:1-64`
  - `apps/web/app/(negocio)/reportes/page.tsx:1-41`
- **Evidencia de verificación**: Lectura directa de `apps/web/proxy.ts:66-102` y verificación del árbol de rutas bajo `apps/web/app/(negocio)/`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

### ARQ-04
- **ID preliminar**: `ARQ-04`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Existen ciclos masivos de dependencias e inversión arquitectónica de capas en el frontend:
  1. Un ciclo fuertemente conexo (SCC) de **42 archivos** entre `lib/hooks/`, `lib/utils/`, `components/negocio/` y `app/(negocio)/personal/`. Su causa raíz es doble: (a) **12 archivos** de capas inferiores (`lib/utils/personal-colaboradores.ts`, `lib/hooks/use-personal-actions.ts`, `lib/hooks/use-personal-mutations.ts`, `lib/hooks/use-modal-colaborador-edit.ts`, y 8 componentes de `personal/` y `modales/`) importan `UnifiedColaborador` hacia arriba desde `@/app/(negocio)/personal/page`, violando `REGLAS_FRONTEND.md:76` (tipos compartidos en `lib/types/index.ts`); (b) **13 hooks** dentro de `lib/hooks/` importan desde su propio barrel `@/lib/hooks`, y **4 módulos** de `lib/` importan desde `components/` (`use-confirm-dialog.ts`, `use-personal-actions.ts`, `use-register-brand.ts`, `personal-role.ts`).
  2. Un ciclo directo entre `components/cliente/BookingPortal.tsx:13` (`import { ... } from "./"`) y `components/cliente/index.ts`.
  3. Utilidades puras en `lib/utils/dashboard-details.ts:1` y `lib/utils/personal-colaboradores.ts:2` acopladas a `lib/hooks/`.
  En los próximos 15 días, cualquier refactorización o extracción en `personal/`, `modales/` o `hooks/` corre riesgo de ciclos de inicialización en bundler/HMR y dificulta pruebas aisladas.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/personal/page.tsx:3` y `PersonalView.tsx:12-19`
  - `apps/web/lib/utils/personal-colaboradores.ts:1-2`
  - `apps/web/lib/utils/dashboard-details.ts:1`
  - `apps/web/lib/utils/personal-role.ts:1`
  - `apps/web/lib/hooks/use-personal-actions.ts:2-3`, `use-personal-mutations.ts:2-3`, `use-modal-colaborador-edit.ts:4-5`, `use-confirm-dialog.ts:4-8`, `use-register-brand.ts:2`, y otros 10 hooks (`use-cita-drawer-state.ts:5`, `use-cita-manual-form.ts:5`, `use-configuracion-form.ts:5`, `use-horarios-especiales-state.ts:9`, `use-modal-colaborador-create.ts:4`, `use-modal-servicio-form.ts:2`, `use-modal-sucursal-form.ts:2`, `use-onboarding-form.ts:6`, `use-reportes-filters.ts:2`, `use-shell-actions.ts:6`, `use-sucursales-mutations.ts:4`)
  - `apps/web/components/cliente/BookingPortal.tsx:13` e `index.ts:1`
- **Evidencia de verificación**: Análisis Tarjan SCC en Python sobre el grafo estático de imports de `apps/web/{app,components,lib,types}` y lectura directa de las líneas de import señaladas.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

### ARQ-05
- **ID preliminar**: `ARQ-05`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Configuración incompleta de observabilidad cliente, verificación de tipos en CI y documentación de entrada al monorepo:
  1. `apps/web/sentry.client.config.ts:1-8` define `Sentry.init(...)`, pero no existe `instrumentation-client.ts`, ningún archivo lo importa (`0` referencias), y `apps/web/next.config.ts:1-33` no usa `withSentryConfig`; mientras `instrumentation.ts:3-11` solo carga `sentry.server.config.ts` y `sentry.edge.config.ts`. Aunque `error.tsx:43`, `global-error.tsx:60` y `lib/query/client.ts:28-48` invocan `Sentry.captureException`, la inicialización en navegador está desconectada (confirmación real contra proyecto Sentry remoto: `"estado desconocido"`).
  2. `apps/web/package.json:5-11` carece de script `typecheck`, y `.github/workflows/ci.yml:16-19` no ejecuta `tsc --noEmit` separado (depende únicamente de `bun run build`).
  3. No existen `CLAUDE.md` ni `AGENTS.md` en la raíz del monorepo (`/home/localhostdiluk/Escritorio/Agendur`), y `apps/web/AGENTS.md:1-9` contiene únicamente la plantilla autogenerada de Next.js sin referenciar `docs/reglas/*` ni `docs/planes/GUIA_REFACTOR_FRONTEND.md`. Tampoco existe `.env.example` ni configuración `images` en `next.config.ts`.
- **Archivos involucrados**:
  - `apps/web/sentry.client.config.ts:1-8`
  - `apps/web/instrumentation.ts:1-14`
  - `apps/web/next.config.ts:1-33`
  - `apps/web/package.json:5-11`
  - `.github/workflows/ci.yml:16-19`
  - `apps/web/AGENTS.md:1-9` y `apps/web/CLAUDE.md:1`
- **Evidencia de verificación**: Lectura directa de todos los archivos citados; `read_file` falló por inexistencia en raíz para `CLAUDE.md` y `AGENTS.md`; análisis de grafo de imports confirmó 0 importadores de `sentry.client.config.ts`. Estado de envío real a Sentry y de `bun run build`: `"estado desconocido"`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (observabilidad/CI/config local); `estado desconocido` (comportamiento en vivo contra Sentry y `next build` completo en CI).

### ARQ-06
- **ID preliminar**: `ARQ-06`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Higiene de dependencias y configuración del monorepo/tooling inconsistente:
  1. `apps/web/package.json:30` incluye `"shadcn": "^4.21.0"` en `dependencies` (producción) siendo una CLI de desarrollo; en `bun.lock:1467` arrastra decenas de dependencias de AST/CLI (`ts-morph`, `@babel/core`, `@modelcontextprotocol/sdk`, `execa`, `recast`, además de resolver una segunda copia `cn@0.2.6` en `bun.lock:1781` frente a `"cn": "^0.3.0"` en `package.json:22`).
  2. `preline` (`^5.0.0`, `package.json:26`) se importa globalmente en CSS (`app/globals.css:2,4`) y en cada navegación mediante `PrelineScript` (`app/layout.tsx:48`, `PrelineScript.tsx:10-13` con `await import("preline")`), arrastrando en `bun.lock:1371` `apexcharts`, `datatables.net`, `dropzone`, `nouislider` y `vanilla-calendar-pro`; sin embargo, `grep -rn "data-hs-"` en `app/` y `components/` devolvió 0 usos y la única clase `hs-*` encontrada (`hs-dark-mode`) está en el componente muerto `ThemeSwitch.tsx`.
  3. `blobatar` (`^2.7.0`) figura junto a `@blobatar/react` aunque solo se importa `@blobatar/react` (`SidebarFooter.tsx:5`).
  4. Raíz `/home/localhostdiluk/Escritorio/Agendur/package.json:2` conserva `"name": "my-app"`; `apps/web/components.json:20` declara `"hooks": "@/hooks"` (carpeta inexistente; los hooks están en `lib/hooks/`); coexisten `apps/web/lib/utils.ts` y `apps/web/lib/utils/` generando ambigüedad de rutas; y existen dos configs de Playwright (`playwright.config.ts` y `e2e/playwright-existing.config.ts`) sin scripts en `package.json` ni uso en CI.
- **Archivos involucrados**:
  - `package.json:1-27`
  - `bun.lock:121,687,733,1371,1467,1781`
  - `apps/web/package.json:1-48`
  - `apps/web/components.json:15-21`
  - `apps/web/app/globals.css:2,4`
  - `apps/web/app/layout.tsx:48`
  - `apps/web/components/theme/PrelineScript.tsx:1-19`
  - `apps/web/playwright.config.ts` y `apps/web/e2e/playwright-existing.config.ts`
- **Evidencia de verificación**: Lectura directa de `package.json`, `apps/web/package.json`, `components.json`, `globals.css`, `layout.tsx`, `PrelineScript.tsx`, `playwright*.config.ts`, líneas citadas de `bun.lock`, y ejecución de `grep -rn "data-hs-"` y `grep -rn "hs-"`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

### ARQ-07
- **ID preliminar**: `ARQ-07`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Presencia de código muerto y módulos huérfanos en UI, hooks, tema y realtime que aumentan el coste de mantenimiento y confunden el inventario real antes del lanzamiento:
  - `components/ui/ProcessingOverlay.tsx` (427 líneas) y `lib/hooks/use-delayed-skeleton.ts` (50 líneas): sin importadores en producción tras la retirada de demoras artificiales (`commit 2e16d8d`), solo referenciados en `tests/processing-overlay.test.tsx` y `tests/skeletons.test.tsx`.
  - `components/theme/ThemeSwitch.tsx` (40 líneas): 0 referencias en producción y tests (reemplazado por `ThemeToggle.tsx`).
  - `components/ui/animated-list.tsx` (79 líneas), `blur-fade.tsx` (94 líneas), `marquee.tsx` (74 líneas) y `number-ticker.tsx` (74 líneas): 0 referencias en producción ni tests (`SocialProofMarquee.tsx` usa marcado propio sin `marquee.tsx`), y tampoco exportados en `components/ui/index.ts`.
  - `lib/realtime/{citas-channel.ts,presence-channel.ts,index.ts}` (161 líneas): 0 consumidores en producción (solo `tests/realtime.test.ts`).
  - Exports sin consumidor en producción: `getSucursalesByNegocio` (`lib/backend/sucursales/servicio.ts:13-63`), `FloatingNavbarWithCta` (`components/landing/Navbar.tsx:107`), `getGoogleCalendarUrl` (`lib/utils/calendar-event.ts`), `formatDateSpanish`/`getBadgeConfig` (`lib/utils/cita-drawer-helpers.ts`).
- **Archivos involucrados**:
  - `apps/web/components/ui/ProcessingOverlay.tsx:1-427`
  - `apps/web/lib/hooks/use-delayed-skeleton.ts:1-50`
  - `apps/web/components/theme/ThemeSwitch.tsx:1-40`
  - `apps/web/components/ui/{animated-list,blur-fade,marquee,number-ticker}.tsx`
  - `apps/web/lib/realtime/{index,citas-channel,presence-channel}.ts`
  - `apps/web/lib/backend/sucursales/servicio.ts:13-63`
  - `apps/web/components/landing/Navbar.tsx:107`
- **Evidencia de verificación**: Análisis en Python de referencias entrantes y símbolos exportados sobre `apps/web/{app,components,lib,types}` confirmado con `grep -rn` y `wc -l`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

### ARQ-08
- **ID preliminar**: `ARQ-08`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Duplicación reiterada de utilidades transversales, llamadas HTTP heterogéneas y primitivas UI reescritas a mano en lugar de reutilizar `components/ui/` y `lib/query/api-client.ts` (desviación directa de `REGLAS_FRONTEND.md:43-52` y regla de dos):
  - `normalizeSupabaseUrl` duplicada **4 veces** (`proxy.ts:4-7`, `lib/supabase/server.ts:7-10`, `lib/supabase/client.ts:6-9`, `lib/supabase/admin.ts:12-15`).
  - Política de cookies `setAll` (HttpOnly, Secure prod, Lax, path `/`, tope 7 días) duplicada entre `proxy.ts:41-56` y `lib/supabase/server.ts:55-70`.
  - `getInitials` duplicada en `lib/utils/dashboard-appointment.ts:3-8` y `lib/utils/pagos-types.ts:18-22`.
  - `emptySubscribe` duplicada en `lib/utils/shell-navigation.ts:75` y `app/(negocio)/dashboard/page.tsx:16`.
  - Bucle de animación en `lib/utils/confetti.ts` duplicado entre `triggerRegisterConfetti` (:14-35) y `triggerBookingConfetti` (:52-73).
  - 7 modales/drawers (`ModalEditarColaborador.tsx:36`, `ModalNuevoColaborador.tsx:34`, `ModalNuevaSucursal.tsx:36`, `ModalNuevoServicio.tsx:36`, `ModalNuevaCitaManual.tsx:37`, `CitaDetailDrawer.tsx:48`, `PersonalRolesModal.tsx:76`) implementan `<div role="dialog">` y escucha manual de `Escape`/scroll-lock (`use-modal-colaborador-escape.ts`) en vez de usar `components/ui/Modal.tsx` (solo usado en `PagosReceiptModal.tsx`). Igualmente, 7 tablas usan `<table>` crudo en vez de `components/ui/Table.tsx`, y existen 108 `<button>` nativos fuera de `components/ui/`.
  - 6 llamadas `fetch()` directas fuera de `lib/query/api-client.ts` (`use-login-form.ts:30`, `use-sucursales-mutations.ts:14`, `use-configuracion-portal.ts:29`, `use-shell-actions.ts:17,40`, `lib/utils/register-api.ts:29`) con parsing de errores inconsistente.
- **Archivos involucrados**:
  - `apps/web/proxy.ts:4-7,41-56`
  - `apps/web/lib/supabase/{server,client,admin}.ts`
  - `apps/web/lib/utils/{dashboard-appointment,pagos-types,shell-navigation,confetti,register-api}.ts`
  - `apps/web/app/(negocio)/dashboard/page.tsx:16`
  - `apps/web/components/negocio/modales/{ModalEditarColaborador,ModalNuevoColaborador,ModalNuevaSucursal,ModalNuevoServicio,ModalNuevaCitaManual,CitaDetailDrawer}.tsx`
  - `apps/web/components/negocio/personal/PersonalRolesModal.tsx:75-80`
  - `apps/web/lib/hooks/{use-login-form,use-sucursales-mutations,use-configuracion-portal,use-shell-actions,use-modal-colaborador-escape}.ts`
- **Evidencia de verificación**: Lectura directa de todos los archivos de duplicación, modales y hooks citados, más `grep -rn` para `normalizeSupabaseUrl`, `emptySubscribe`, `getInitials`, `fetch(`, `role="dialog"` y `<table`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

### ARQ-09
- **ID preliminar**: `ARQ-09`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Desviaciones estructurales respecto a `REGLAS_FRONTEND.md` y `GUIA_REFACTOR_FRONTEND.md` en organización de carpetas, separación `page.tsx`/componentes y acoplamiento de datos:
  1. **Páginas con `"use client"`, estado y lógica**: aunque las métricas de líneas por archivo cumplen los máximos (≤100 en páginas, ≤150 en componentes no-UI, ≤100 en hooks/utils), 8 `page.tsx` y `(negocio)/layout.tsx` llevan `"use client"` directamente (`dashboard`, `agendas`, `sucursales`, `pagos`, `reportes`, `onboarding`, `login`, `register`), y `dashboard/page.tsx:16` define `emptySubscribe`; solo `personal/` y `configuracion/` aplican `<Modulo>View.tsx`.
  2. **Componentes acoplados a fetching de datos** (violando `REGLAS_FRONTEND.md:114-115`): `ConfiguracionForm.tsx:29-32` dispara `useSuscripcion()` (sin guard `enabled` por capacidad `billing:read`), `useAuthMe()`, `useProfesionales()` y `useSucursales()`; `Sidebar.tsx:38-39` y `BookingPortal.tsx:20,39` también ejecutan queries dentro de `components/`.
  3. **Layout global de `(negocio)` sobre-acoplado**: `app/(negocio)/layout.tsx:20-21` ejecuta `useSucursales()` y `useServicios()` y monta `ModalNuevaCitaManual` en todas las rutas del grupo, incluyendo `/onboarding` (donde aún no existe primera sede), `/pagos`, `/reportes` y `/configuracion`.
  4. **Ubicación fuera de norma**: `components/negocio/ImageUploadButton.tsx` reside en la raíz de `components/negocio/` en lugar de un subdominio o `components/ui/`, e importa directo `@/lib/supabase/client` (igual que `app/not-found.tsx:7`); `components/ui/index.ts` omite exportar `icon-cloud.tsx` (usado en `AuthBentoGrid.tsx:3`); y `lib/utils/` contiene datos mock (`pagos-mock.ts`, `reportes-data.ts`), tipos compartidos (`pagos-types.ts`, `configuracion-constants.ts`), efectos HTTP (`register-api.ts`) y archivos `*-helpers.ts` (`cita-drawer-helpers.ts`, `cita-manual-helpers.ts`, `configuracion-helpers.ts`), contraviniendo `REGLAS_FRONTEND.md:75-76,101`.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/{layout,dashboard/page,agendas/page,sucursales/page,pagos/page,reportes/page,onboarding/page}.tsx`
  - `apps/web/app/(auth)/{login/page,register/page}.tsx`
  - `apps/web/app/not-found.tsx:7`
  - `apps/web/components/negocio/configuracion/ConfiguracionForm.tsx:29-32`
  - `apps/web/components/negocio/shell/Sidebar.tsx:38-39`
  - `apps/web/components/cliente/BookingPortal.tsx:20,39`
  - `apps/web/components/negocio/ImageUploadButton.tsx:1-90`
  - `apps/web/components/ui/index.ts:1-9`
  - `apps/web/lib/utils/{pagos-mock,pagos-types,reportes-data,configuracion-constants,register-api,cita-drawer-helpers,cita-manual-helpers,configuracion-helpers}.ts`
  - `docs/reglas/REGLAS_FRONTEND.md:25,70-101,114-121`
- **Evidencia de verificación**: Lectura directa de los archivos listados y scripts de validación de barrels, `wc -l` y `"use client"` sobre `apps/web/`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

### ARQ-10
- **ID preliminar**: `ARQ-10`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Desviaciones de tamaño y acoplamiento al transporte HTTP en módulos del backend respecto a `REGLAS_BACKEND.md`:
  1. **Tamaño de módulo y funciones**: `lib/backend/sucursales/servicio.ts` tiene 253 líneas (sobre el objetivo de 250, documentado como excepción en `REGLAS_BACKEND.md:34-38`), y existen **26 funciones > 60 líneas** en `app/api/`, `lib/backend/`, `lib/payments/`, `lib/security/` y `lib/realtime/` (máximas: `registrarCuenta` 218 líneas, `crearProfesional` 215, `actualizarProfesional` 215, `crearReservaCita` 206, `obtenerDisponibilidad` 188, `eliminarCuentaPropietario` 161, `aplicarEventoVerificado` 153, `validarPayloadRegistro` 148, `agregarPersonal` 142, `actualizarConfiguracion` 134, `actualizarPersonal` 133, `GET /api/auth/me` 130, `consultarPersonal` 122).
  2. **Acoplamiento de dominio a Next.js HTTP**: la excepción temporal de Fase C de retornar `apiError`/`NextResponse` desde módulos internos se extendió a Fase D en `lib/backend/auth/{validar-registro,registrar-cuenta,eliminar-cuenta}.ts`, `lib/backend/reservas/citas-negocio.ts` y `lib/payments/suscripcion-negocio.ts` (donde `procesarCambioSuscripcionNegocio` recibe `NextRequest`, ejecuta `req.json()`, `checkRateLimit(req)` y construye `NextResponse`). Además, `validar-registro.ts` y `registrar-cuenta.ts` devuelven `NextResponse.json(...)` directo en lugar de `apiError`, generando contratos de error heterogéneos respecto al resto de APIs.
- **Archivos involucrados**:
  - `apps/web/lib/backend/sucursales/servicio.ts:1-253`
  - `apps/web/lib/backend/auth/{validar-registro,registrar-cuenta,eliminar-cuenta}.ts`
  - `apps/web/lib/backend/reservas/{citas-negocio,crear-reserva,disponibilidad}.ts`
  - `apps/web/lib/backend/profesionales/{crear-profesional,actualizar-profesional,consultar-profesionales}.ts`
  - `apps/web/lib/backend/personal/{directorio,agregar-personal,actualizar-personal}.ts`
  - `apps/web/lib/backend/configuracion/configuracion.ts`
  - `apps/web/lib/payments/{suscripcion-negocio,stripe-webhooks,index}.ts`
  - `apps/web/app/api/auth/{me,login,register,account}/route.ts`
  - `docs/reglas/REGLAS_BACKEND.md:25-38,102-109`
- **Evidencia de verificación**: Conteo automatizado de longitud de funciones sobre `app/api/`, `lib/backend/`, `lib/payments/`, `lib/auth/`, `lib/security/`, `lib/realtime/`; `grep -rnE "NextResponse|apiError"` en `lib/backend/` y `lib/payments/`; lectura directa de `registrar-cuenta.ts:1-45`, `validar-registro.ts:1-45`, `eliminar-cuenta.ts:1-45`, `suscripcion-negocio.ts:1-169`, `servicio.ts:1-253`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`
