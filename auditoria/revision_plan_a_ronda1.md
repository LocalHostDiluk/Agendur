# Revisión Independiente — Plan A (`A. INCOMPLETO`: `T1`–`T13`) — Ronda 1

**Repositorio:** `/home/localhostdiluk/Escritorio/Agendur`  
**Alcance:** Tareas `T1`–`T13` definidas en `/home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md`  
**Reglas de verificación:** Modo solo lectura sobre el código fuente/configuración/tests; sin lectura de bitácoras de ejecutores (`auditoria/ejecucion_planA_*.md`).

---

## 1. Resumen Ejecutivo de Veredictos

| Resultado Global | Conteo | Tareas |
| --- | :---: | --- |
| **`APROBADA`** | **11** | `T1`, `T2`, `T3`, `T4`, `T5`, `T6`, `T8`, `T9`, `T10`, `T11`, `T12` |
| **`RECHAZADA`** | **2** | `T7`, `T13` |
| **Total evaluado** | **13** | `T1`–`T13` |

> [!CAUTION]
> **Bloqueo en suite completa (`bun run test`):** Aunque las implementaciones funcionales, límites de líneas, tipado, linter, build de producción y análisis estático pasan sin errores, la ejecución completa de tests falla de forma determinista (`3/3` corridas completas fallidas, `exit 1`) por fugas de timers `setTimeout(..., 0)` de TanStack Query (`notifyManager`) tras desmontar DOM en `T7` (`tests/configuracion.test.tsx`) y `T13` (`tests/critical-hooks.test.tsx`).

---

## 2. Batería Obligatoria de Comandos y Verificaciones Transversales

### 2.1 Comandos Globales

| Verificación | Comando Ejecutado | Código de Salida | Resultado Exacto |
| --- | --- | :---: | --- |
| **Typecheck (monorepo)** | `bun run typecheck` | `0` | `exit 0` (turbo cache hit). Verificación directa sin caché (`cd apps/web && bunx next typegen && bunx tsc --noEmit`): `✓ Types generated successfully`, `0` errores TS (`exit 0`). |
| **Lint (monorepo)** | `bun run lint` | `0` | `exit 0` (turbo cache hit). Verificación directa sin caché (`cd apps/web && bunx eslint .`): `exit 0`, `✖ 3 problems (0 errors, 3 warnings)` en archivos no intervenidos (`components/ui/Modal.tsx:36`, `lib/hooks/use-shell-actions.ts:47`, `tests/dashboard-visual-alignment.test.tsx:15`). |
| **Build producción** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run build` | `0` | Next.js `16.3.4 (Turbopack)`: `✓ Compiled successfully in 1347ms`, `✓ Finished TypeScript in 4.7s`, `✓ Generating static pages using 3 workers (42/42) in 845ms`, `42/42` rutas compiladas offline. |
| **Suite completa (`bun run test`)** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run test` (y `cd apps/web && bun test` x2) | `1` (**FAIL**) | **`591 pass, 1 fail, 2 errors, 3389 expect() calls, Ran 592 tests across 51 files.`** Error determinista `3/3` veces entre `tests/configuracion.test.tsx` y `tests/pagos.test.tsx`: `# Unhandled error between tests` -> `ReferenceError: window is not defined at resolveEventTimeStamp (react-dom-client.development.js:22144:19)` vía `@tanstack/query-core/build/modern/notifyManager.js:49:6`, seguido de `# Unhandled error between tests` en `tests/pagos.test.tsx:23:1`: `error: Cannot call describe() after the test run has completed`. |
| **Formato / Whitespace diff** | `cd /home/localhostdiluk/Escritorio/Agendur && git diff --check` | `0` | Salida vacía (`GIT_DIFF_CHECK_OK`). |

### 2.2 Pruebas de Aislamiento de Mocks y Timers

- `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts`: `exit 0` -> `21 pass, 0 fail, 94 expect() calls` (2 archivos).
- `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/errors.test.tsx tests/realtime.test.ts`: `exit 0` -> `20 pass, 0 fail, 102 expect() calls` (2 archivos).
- Pares individuales contra `tests/realtime.test.ts` y combinación de los 5 archivos (`route-handlers-coverage.test.ts`, `critical-hooks.test.tsx`, `sentry-config.test.ts`, `login-ui.test.tsx`, `realtime.test.ts`): `exit 0` (`COMBO_EXIT=0`, `53 pass, 0 fail, 442 expect() calls`).
- `login-ui.test.tsx` + `critical-hooks.test.tsx`: `exit 0` -> `20 pass, 0 fail`.
- `login-ui.test.tsx` + `shell-navigation.test.tsx`: `exit 0` -> `20 pass, 0 fail`.
- **Reproducciones deterministas del fallo de timers:**
  - Prefijo de primeros 41 archivos hasta `tests/pagos.test.tsx`: `exit 1` (`485 pass, 1 fail`) dentro de `Módulo de Configuración (/configuracion) — Tests de UI/UX > INC-06: usePersonal, useCreatePersonal y useUpdatePersonal deben usar /api/negocio/personal e invalidar cachés`.
  - `bun test tests/critical-hooks.test.tsx tests/sucursales-servicios.test.tsx tests/configuracion.test.tsx tests/pagos.test.tsx`: `exit 1` (`53 pass, 1 fail`) con el mismo `ReferenceError: window is not defined at resolveEventTimeStamp` / `notifyManager.js:49:6` dentro de `Hooks críticos de Agendur (INC-14) > 4. useConfiguracionForm (lib/hooks/use-configuracion-form.ts) > valida isFormValid y envía payload limpio a PUT /api/negocio/configuracion`.

### 2.3 Controles Estáticos, Ciclos SCC, TOML/YAML y Límites `wc -l`

- **UUID nulo en `apps/web/lib/`:** `grep -rn "00000000-0000-0000-0000-000000000000" apps/web/lib/` -> `0` coincidencias (`NO_NULL_UUID_IN_LIB`).
- **`console.log` en `apps/web/lib/` (incluyendo `whatsapp-service.ts`):** `grep -rn "console\.log" apps/web/lib/` -> `0` coincidencias (`NO_CONSOLE_LOG_IN_LIB`).
- **Marcadores de borrador en Legal:** `grep -rn "PendingField\|Por completar:\|Versión Preliminar" apps/web/components/landing/Legal*.tsx apps/web/app/\(landing\)/legal/` -> `0` coincidencias (`NO_LEGAL_DRAFT_MARKERS`).
- **Auto-import de barrel en hooks:** `grep -rn "@/lib/hooks" apps/web/lib/hooks/` -> `0` coincidencias (`NO_SELF_HOOK_BARREL_IMPORT`).
- **Ciclos SCC (Tarjan en Python sobre `apps/web/{app,components,lib,types}`):** `SCANNED_FILES=431 SCC_CYCLES=0`.
- **Parseo TOML (`supabase/config.toml` vía `tomllib`):** `TOML_OK minimum_password_length= 8` (línea `184`).
- **Parseo YAML (`.github/workflows/ci.yml` vía `yaml`):** `YAML_OK dict_keys(['verify'])`; línea `18`: `run: bun audit --audit-level=high`.
- **Conteo de líneas (`wc -l`) sobre los 77 archivos de código fuente/ruta creados o modificados — `0` violaciones:**
  - Páginas (`<= 100`, `REGLAS_FRONTEND.md §1`): `login/page.tsx` (80), `legal/privacidad/page.tsx` (43), `legal/terminos/page.tsx` (36), `sucursales/page.tsx` (81).
  - API routes (`<= 150`, `REGLAS_BACKEND.md §1`): `api/negocio/citas/route.ts` (98), `api/negocio/sucursales/route.ts` (80).
  - Hooks (`<= 100`, `REGLAS_FRONTEND.md §1`): `use-cita-drawer-state.ts` (90), `use-cita-manual-form.ts` (92), `use-configuracion-form.ts` (97), `use-configuracion-portal.ts` (89), `use-login-form.ts` (96), `use-modal-colaborador-edit.ts` (97), `use-modal-servicio-form.ts` (90), `use-modal-sucursal-form.ts` (99), `use-negocio-citas.ts` (89), `use-negocio-horarios.ts` (81), `use-negocio-mutations.ts` (91), `use-negocio-queries.ts` (96), `use-shell-branch.ts` (89), `use-shell-header.ts` (92), `use-sucursales-mutations.ts` (91).
  - Utils (`<= 100`, `REGLAS_FRONTEND.md §1`): `cita-manual-helpers.ts` (94), `sentry-scrub.ts` (99), `shell-navigation.ts` (88).
  - Componentes `.tsx` (`<= 150`, `REGLAS_FRONTEND.md §1`; `components/ui/ConfirmDialog.tsx` exento con 575L y barrel `configuracion/index.ts` con 16L): `LoginFormFields.tsx` (101), `BookingConfirmation.tsx` (147), `BookingStepDatos.tsx` (145), `LegalDraftShell.tsx` (123), `LegalPrivacyArcoAndSecurity.tsx` (91), `LegalPrivacyDataAndPurposes.tsx` (135), `LegalPrivacyIntroAndRoles.tsx` (80), `LegalPrivacyProcessorsAndCookies.tsx` (129), `LegalTermsConductAndLaw.tsx` (117), `LegalTermsServiceAndPlans.tsx` (88), `ConfiguracionForm.tsx` (142), `ConfiguracionPlanesSelector.tsx` (136), `ConfiguracionTabHorarios.tsx` (140), `ConfiguracionTabSuscripcion.tsx` (127), `ConfiguracionTabUsuarios.tsx` (141), `DashboardCitas.tsx` (73), `DashboardCitasEmpty.tsx` (55), `DashboardIngresosChart.tsx` (83), `DashboardKpis.tsx` (127), `DashboardSubscriptionCard.tsx` (93), `ModalCitaManualScheduleFields.tsx` (145), `ModalEditarColaborador.tsx` (117), `ModalNuevaCitaManual.tsx` (136), `ModalNuevaSucursal.tsx` (138), `ModalNuevoServicio.tsx` (86), `PagosHeaderBanner.tsx` (59), `PersonalHorarioRow.tsx` (66), `PersonalHorarios.tsx` (146), `ReportesHeaderFilters.tsx` (128), `Header.tsx` (139), `HeaderNotifications.tsx` (53), `HeaderSearchOverlay.tsx` (97), `MobileNavigation.tsx` (116), `SidebarBranchDropdown.tsx` (146), `SidebarBranchSelector.tsx` (145), `SidebarNav.tsx` (124), `SucursalesBranchCard.tsx` (112), `SucursalesBranchList.tsx` (112), `SucursalesBranchRow.tsx` (119), `SucursalesModals.tsx` (47), `SucursalesServiceCard.tsx` (87), `SucursalesServiceCatalog.tsx` (107), `SucursalesServiceRow.tsx` (90).
  - Sentry & backend (`<= 250`, `REGLAS_BACKEND.md §1`): `instrumentation-client.ts` (4), `sentry.client.config.ts` (21), `sentry.edge.config.ts` (19), `sentry.server.config.ts` (19), `validar-registro.ts` (177), `whatsapp-service.ts` (26), `citas-negocio.ts` (245), `servicio.ts` (248).

---

## 3. Dictamen Detallado por Tarea (`T1`–`T13`)

### `T1` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - Archivos dentro de umbral `<= 150` líneas: `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx` (59L), `apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx` (128L), `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx` (93L), `apps/web/components/negocio/dashboard/DashboardIngresosChart.tsx` (83L), `apps/web/components/negocio/dashboard/DashboardCitas.tsx` (73L). Adicionalmente se actualizaron limpiamente `DashboardKpis.tsx` (127L) y `DashboardCitasEmpty.tsx` (55L).
  - Suite de UI relacionada verificada: `37 pass, 0 fail`.
- **Observación no bloqueante:** `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx:15` aún contiene el subtítulo `"de pasarela en tiempo real."`.

### `T2` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `SidebarNav.tsx` (124L) y `MobileNavigation.tsx` (116L) muestran `/pagos` y `/reportes` deshabilitados con insignia `"Pronto"`.
  - `Header.tsx` (139L), `HeaderSearchOverlay.tsx` (97L), `HeaderNotifications.tsx` (53L), `use-shell-header.ts` (92L) y `shell-navigation.ts` (88L) implementan búsqueda y navegación reales sin romper SSR (`bun run build` compiló 42/42 rutas).
  - `SidebarBranchSelector.tsx` (145L), `SidebarBranchDropdown.tsx` (146L) y `use-shell-branch.ts` (89L) cumplen `<= 150` / `<= 100` líneas.
  - Tests `shell.test.ts`, `shell-navigation.test.tsx` y `personal.test.tsx` verificados: `45 pass, 0 fail`.
- **Observación no bloqueante:** El evento `agendur:branch-change` despachado por `use-shell-branch.ts` y persistido en `localStorage` aún no tiene suscriptor en las páginas de dashboard/agendas (fuera de los archivos listados en `T2`).

### `T3` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `apps/web/app/(auth)/login/page.tsx` (80L `<= 100`), `apps/web/components/auth/LoginFormFields.tsx` (101L `<= 150`), `apps/web/lib/hooks/use-login-form.ts` (96L `<= 100`).
  - `apps/web/tests/login-ui.test.tsx` (344L) pasa de forma aislada, junto a `realtime.test.ts` (como parte del combo de 5 archivos: `53 pass, 0 fail`), junto a `critical-hooks.test.tsx` (`20 pass, 0 fail`) y junto a `shell-navigation.test.tsx` (`20 pass, 0 fail`).

### `T4` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `apps/web/lib/backend/notificaciones/whatsapp-service.ts` (26L) no contiene `console.log` (`0` coincidencias en toda `apps/web/lib/`).
  - `BookingConfirmation.tsx` (147L), `BookingStepDatos.tsx` (145L), `use-cita-drawer-state.ts` (90L) cumplen límites; `components/ui/ConfirmDialog.tsx` (575L) cae en la exención `components/ui/**` de `REGLAS_FRONTEND.md §1`.
  - Suites `confirm-dialog.test.tsx`, `payments.test.ts` y `booking-portal.test.tsx` pasan sin fallos.

### `T5` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `grep -rn "PendingField\|Por completar:\|Versión Preliminar"` sobre `apps/web/components/landing/Legal*.tsx` y `apps/web/app/(landing)/legal/` devolvió `0` coincidencias.
  - Páginas y componentes dentro de límites: `legal/privacidad/page.tsx` (43L), `legal/terminos/page.tsx` (36L), `LegalDraftShell.tsx` (123L), `LegalPrivacyArcoAndSecurity.tsx` (91L), `LegalPrivacyDataAndPurposes.tsx` (135L), `LegalPrivacyIntroAndRoles.tsx` (80L), `LegalPrivacyProcessorsAndCookies.tsx` (129L), `LegalTermsConductAndLaw.tsx` (117L), `LegalTermsServiceAndPlans.tsx` (88L).
  - `apps/web/lib/backend/auth/validar-registro.ts` (177L `<= 250`, líneas `142-143` corregidas).
  - Suites `landing.test.ts`, `legal-drafts.test.tsx` (actualizada coherentemente tras eliminar marcadores de borrador) y `auth.test.ts` pasan.

### `T6` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - Todos los archivos en el alcance cumplen límites: `PersonalHorarios.tsx` (146L), `PersonalHorarioRow.tsx` (66L), `ModalEditarColaborador.tsx` (117L), `use-modal-colaborador-edit.ts` (97L), `use-negocio-horarios.ts` (81L).
  - Suite `apps/web/tests/personal.test.tsx` pasa completamente.
- **Observación no bloqueante:** `apps/web/app/(negocio)/personal/PersonalView.tsx:98` (archivo no listado en `T6`) no pasa prop `onEditHorario` a `<PersonalHorarios>`, aunque la edición y guardado semanal sí operan desde `ModalEditarColaborador` en la pestaña Directorio.

### `T7` — Veredicto: **`RECHAZADA`**
- **Evidencia de implementación (correcta en estático):**
  - `ConfiguracionForm.tsx` (142L), `ConfiguracionPlanesSelector.tsx` (136L), `ConfiguracionTabHorarios.tsx` (140L), `ConfiguracionTabSuscripcion.tsx` (127L), `ConfiguracionTabUsuarios.tsx` (141L), `configuracion/index.ts` (16L), `use-configuracion-portal.ts` (89L), `use-configuracion-form.ts` (97L).
- **Evidencia de fallo bloqueante:**
  - Aunque `apps/web/tests/configuracion.test.tsx` pasa aislado, **hace fallar la suite completa (`bun run test` y `cd apps/web && bun test`) 3 de 3 veces** (`exit 1`: `591 pass, 1 fail, 2 errors`) y falla al ejecutar el prefijo de los primeros 41 archivos hasta `tests/pagos.test.tsx` (`exit 1`: `485 pass, 1 fail`).
  - **Ubicación y causa raíz exacta:** En `apps/web/tests/configuracion.test.tsx:675-699` (test `INC-06: usePersonal, useCreatePersonal y useUpdatePersonal deben usar /api/negocio/personal e invalidar cachés`), se invoca `createHook.mutateAsync` y `updateHook.mutateAsync` mientras `usePersonal(true)` sigue montado (disparando `invalidateQueries(["negocio", "personal"])`), y luego se ejecuta `await act(async () => { root.unmount(); }); client.clear(); globalThis.fetch = originalFetch;` dentro de `withMinimalDom` (`líneas 198-209`, cuyo `finally` ejecuta `delete globalThis.window`) **sin `await client.cancelQueries()` ni drenar los `setTimeout(..., 0)` pendientes de `@tanstack/query-core` (`notifyManager`)**. Al ejecutarse el callback diferido cuando `globalThis.window` ya fue eliminado, ReactDOM lanza `ReferenceError: window is not defined at resolveEventTimeStamp (react-dom-client.development.js:22144:19)` desde `notifyManager.js:49:6` y aborta el runner antes de `tests/pagos.test.tsx:23:1` (`Cannot call describe() after the test run has completed`).

### `T8` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `apps/web/lib/backend/sucursales/servicio.ts` (248L `<= 250`, todas las funciones `<= 47L <= 60L`), `apps/web/app/api/negocio/sucursales/route.ts` (80L `<= 150`), `apps/web/app/(negocio)/sucursales/page.tsx` (81L `<= 100`).
  - Hooks (`use-modal-servicio-form.ts` 90L, `use-modal-sucursal-form.ts` 99L, `use-sucursales-mutations.ts` 91L) y componentes (`Sucursales*.tsx` y modales entre 47L y 138L) dentro de límites.
  - Suites `sucursales-servicios.test.tsx` y `operaciones-bajas.test.ts` pasan.

### `T9` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `apps/web/lib/backend/reservas/citas-negocio.ts` (245L `<= 250`, todas las funciones `<= 43L <= 60L`), `crear-reserva.ts` (243L `<= 250`), `apps/web/app/api/negocio/citas/route.ts` (98L `<= 150`).
  - `0` ocurrencias de `"00000000-0000-0000-0000-000000000000"` en `apps/web/lib/`.
  - Hooks/helpers (`use-cita-manual-form.ts` 92L, `use-negocio-citas.ts` 89L, `cita-manual-helpers.ts` 94L) y UI (`ModalCitaManualScheduleFields.tsx` 145L, `ModalNuevaCitaManual.tsx` 136L) dentro de límites.
  - Suites `citas-api.test.ts`, `agendas.test.tsx` y `modales-negocio.test.tsx` pasan.

### `T10` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - Configuración completa dentro de límites: `instrumentation-client.ts` (4L), `sentry.client.config.ts` (21L), `sentry.edge.config.ts` (19L), `sentry.server.config.ts` (19L), `sentry-scrub.ts` (99L).
  - `tests/sentry-config.test.ts` pasa aislado y junto a `realtime.test.ts` + los demás tests críticos (`53 pass, 0 fail`). `bun run build` compila las 42 rutas offline sin errores (`exit 0`).
- **Observación no bloqueante:** `tests/processing-overlay.test.tsx:6-10` y `tests/errors.test.tsx:6-10` ejecutan `mock.module("@sentry/nextjs", ...)` sin definir `captureRouterTransitionStart`; si alguno de esos dos archivos se ejecuta antes que `sentry-config.test.ts`, `Sentry.captureRouterTransitionStart` queda `undefined` (aunque con `realtime.test.ts` ambos pasan actualmente: `21 pass, 0 fail` y `20 pass, 0 fail`).

### `T11` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `.env.example` presente (100 líneas) con variables documentadas y sin secretos reales.
  - `supabase/config.toml:184` define `minimum_password_length = 8` y parsea correctamente vía `tomllib` (`TOML_OK minimum_password_length= 8`).
  - `.github/workflows/ci.yml:18` contiene `run: bun audit --audit-level=high` y parsea correctamente vía `yaml` (`YAML_OK dict_keys(['verify'])`).

### `T12` — Veredicto: **`APROBADA`**
- **Evidencia:**
  - `apps/web/tests/route-handlers-coverage.test.ts` utiliza `spyOn` con limpieza en `afterEach`.
  - Pasa en solitario y combinado con `realtime.test.ts`, `critical-hooks.test.tsx`, `sentry-config.test.ts` y `login-ui.test.tsx` (`53 pass, 0 fail, 442 expect() calls`, `exit 0`).

### `T13` — Veredicto: **`RECHAZADA`**
- **Evidencia de fallo bloqueante:**
  - Aunque `apps/web/tests/critical-hooks.test.tsx` pasa aislado y en el subconjunto de 5 archivos junto a `realtime.test.ts`, **falla de manera determinista (`53 pass, 1 fail`, `exit 1`)** al ejecutarse en la cadena `bun test tests/critical-hooks.test.tsx tests/sucursales-servicios.test.tsx tests/configuracion.test.tsx tests/pagos.test.tsx`.
  - El fallo ocurre dentro de `Hooks críticos de Agendur (INC-14) > 4. useConfiguracionForm (lib/hooks/use-configuracion-form.ts) > valida isFormValid y envía payload limpio a PUT /api/negocio/configuracion` con `ReferenceError: window is not defined at resolveEventTimeStamp (react-dom-client.development.js:22144:19)` desde `@tanstack/query-core/build/modern/notifyManager.js:49:6`.
  - **Causa raíz exacta en `apps/web/tests/critical-hooks.test.tsx`:**
    1. `withMinimalDom` (`líneas 226-245`) intercepta `globalThis.setTimeout`, pero solo registra para limpieza los timers con `typeof timeout === "number" && timeout >= 500`, ignorando los `setTimeout(..., 0)` programados por el `notifyManager` de TanStack Query.
    2. `mountHook.unmount()` (`líneas 329-340`) espera únicamente `await Promise.resolve()` tras `await client.cancelQueries()`, sin drenar macrotareas (`setTimeout(..., 0)`). Como resultado, consultas montadas e invalidadas (`useCitaManualForm`, `useConfiguracionForm`, `useOnboardingForm`) disparan callbacks de `notifyManager` después de `delete g[key]` (`líneas 246-249`), rompiendo el entorno del siguiente test.
