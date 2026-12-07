# Revisión Independiente — Plan A (`A. INCOMPLETO`: `T1`–`T13`) — Ronda 2

- **Fecha:** 2026-11-21
- **Alcance revisado:** Tareas `T1`..`T13` definidas en [`PLAN_A_INCOMPLETO.md`](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md) contra el estado real del repositorio `/home/localhostdiluk/Escritorio/Agendur` (comparado contra `backup-pre-plan-a-incompleto`).
- **Metodología:** Inspección directa en modo solo lectura de código fuente, pruebas, `git diff --name-only backup-pre-plan-a-incompleto`, mediciones `wc -l`, análisis de ciclos `Tarjan SCC` y ejecución de batería completa (`typecheck`, `lint`, aislamiento, 3 corridas consecutivas reales de `bun test` sin caché Turbo, `build` offline y `git diff --check`).

---

## Resumen Ejecutivo de Veredictos

| Tarea | IDs Auditoría | Veredicto | Resumen de Verificación |
|---|---|---|---|
| **T1** | `INC-01`, `INC-02`, `INC-16` | **APROBADA** | Banners simulados en `/pagos` y `/reportes`, enlaces del Dashboard a `/configuracion?tab=suscripcion` y retiro de `"en tiempo real"`. |
| **T2** | `INC-01`, `INC-02`, `INC-08` | **APROBADA** | `/pagos` y `/reportes` deshabilitados (`"Pronto"` + `data-href` + `aria-disabled`), campana sin punto falso, buscador `⌘K` y selector `"Todas las sedes"`. |
| **T3** | `INC-09` | **APROBADA** | Google deshabilitado con `"Próximamente"`, validación inline `emailError`/`passwordError` y recuperación `"¿Olvidaste tu contraseña?"`. |
| **T4** | `INC-10` | **APROBADA** | `whatsapp-service.ts` sin `console.log` ni falsos positivos, copy honesto y despliegue de `politica_cancelacion` real en portal. |
| **T5** | `INC-11` | **APROBADA** | Fallbacks `/legal/terminos` y `/legal/privacidad`, `robots: index: true`, 0 `<PendingField>` y sin promesas de funciones inactivas. |
| **T6** | `INC-03` (Personal) | **APROBADA** | Hooks semanales en `use-negocio-horarios.ts` y edición semanal en `PersonalHorarios`, `PersonalHorarioRow` y `ModalEditarColaborador`. |
| **T7** | `INC-04`, `INC-05`, `INC-06` | **APROBADA** | Anticipo deshabilitado, selector de planes + Stripe condicional y gestión de `/api/negocio/personal`; `configuracion.test.tsx` con cleanup completo de timers/`QueryClient`/`root`. |
| **T8** | `INC-15`, `INC-03` (Sucursales) | **APROBADA** | `PATCH /api/negocio/sucursales` con guardas 404/409, edición de sede+horario y edición de servicio en `/sucursales`. |
| **T9** | `INC-07`, `INC-13` (Citas RBAC) | **APROBADA** | `POST /api/negocio/citas`, profesional/disponibilidad real sin UUID nulo y cobertura RBAC `receptionist`/`professional`. |
| **T10** | `INC-12` | **APROBADA** | `instrumentation-client.ts`, scrubbing PII en `sentry-scrub.ts` y `sentry.{client,server,edge}.config.ts`; build offline 42/42. |
| **T11** | `INC-17`, `INC-18` | **APROBADA** | `.env.example` completo, `minimum_password_length = 8` en `supabase/config.toml` y `bun audit --audit-level=high` en CI. |
| **T12** | `INC-13` | **APROBADA** | Cobertura aislada con `spyOn` de `/api/auth/business`, `/api/negocio/horarios-especiales` y `/api/negocio/suscripcion` + `portal`. |
| **T13** | `INC-14` | **APROBADA** | Cobertura directa (`createRoot`+`act`) de los 7 hooks críticos con limpieza total de timers (`<500ms` y `>=500ms`), `root.unmount()` y `QueryClient` antes de restaurar `globalThis`. |

**Conteo total:** **13 `APROBADA`**, **0 `RECHAZADA`**.

---

## Verificación Global (Tras los Últimos Cambios)

### 1. Batería de Comandos Ejecutados

| Verificación | Comando | Resultado Exacto |
|---|---|---|
| **Typecheck** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run typecheck` | `exit 0` (`next typegen && tsc --noEmit`, 0 errores) |
| **Lint** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run lint` | `exit 0` (`0 errors`, 3 warnings preexistentes en `Modal.tsx:36`, `use-shell-actions.ts:47`, `dashboard-visual-alignment.test.tsx:15`) |
| **Aislamiento Overlay + Realtime** | `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` | `21 pass, 0 fail` (`94 expect()` calls, 2 archivos) |
| **Aislamiento Errors + Realtime** | `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/errors.test.tsx tests/realtime.test.ts` | `20 pass, 0 fail` (`102 expect()` calls, 2 archivos) |
| **Aislamiento T7 + T13 cruzado** | `bun test tests/configuracion.test.tsx tests/critical-hooks.test.tsx tests/realtime.test.ts tests/auth.test.ts tests/sentry-config.test.ts` y orden inverso con `errors.test.tsx`/`processing-overlay.test.tsx` | `exit 0`, `61 pass, 0 fail` (`398 expect()` calls en el segundo lote) |
| **Suite Turbo (`bun run test`)** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run test` | Corrida 1 (cache miss): `597 pass, 0 fail, 3418 expect() calls, 51 files [4.00s]` (Nota: Turbo cacheó las corridas 2 y 3 desde raíz, por lo que se ejecutaron 3 corridas reales directas sin caché abajo) |
| **3 Corridas Reales Consecutivas (`apps/web`)** | `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test && bun test && bun test` | **Corrida 1:** `597 pass, 0 fail, 3418 expect() calls, 51 files [3.90s]`<br>**Corrida 2:** `597 pass, 0 fail, 3418 expect() calls, 51 files [3.89s]`<br>**Corrida 3:** `597 pass, 0 fail, 3418 expect() calls, 51 files [3.93s]`<br>**0 flakiness / 0 `ReferenceError: window is not defined`** |
| **Build Producción Offline** | `cd /home/localhostdiluk/Escritorio/Agendur && bun run build` | `exit 0` (`Compiled successfully in 1887ms`, `Generating static pages using 3 workers (42/42)`) |
| **Integridad Git** | `cd /home/localhostdiluk/Escritorio/Agendur && git diff --check` | `exit 0` (salida vacía) |

### 2. Análisis Estructural (`Tarjan SCC`, Límites de Líneas, Frontera y Marcadores)

- **Ciclos en grafo de runtime (`Tarjan SCC` sobre `apps/web`):** `444` archivos `.ts`/`.tsx` no-test analizados → **`0` ciclos SCC**.
- **Frontera cliente/servidor:** `0` imports de `supabase/admin` o `supabase/server` en `apps/web/components/` o `apps/web/lib/hooks/`.
- **Tipos prohibidos en el diff vs `backup-pre-plan-a-incompleto`:** `0` ocurrencias añadidas de `@ts-ignore`, `: any` o `as any`.
- **Marcadores eliminados:**
  - `console.log` en `apps/web/lib/backend/notificaciones/whatsapp-service.ts` y en todo `apps/web/lib/`: **0 ocurrencias**.
  - `"00000000-0000-0000-0000-000000000000"` en `apps/web/lib/`: **0 ocurrencias**.
  - `<PendingField>` o `"Por completar:"` en `apps/web/components/landing/Legal*.tsx`: **0 ocurrencias**.
- **Límites de líneas (`wc -l`) frente a `REGLAS_FRONTEND.md` §1 y `REGLAS_BACKEND.md` §1:**
  - `page.tsx` (`<= 100`): `(auth)/login/page.tsx` (80), `(negocio)/sucursales/page.tsx` (81), `(landing)/legal/terminos/page.tsx` (36), `(landing)/legal/privacidad/page.tsx` (43). Todos cumplen.
  - `app/api/**/route.ts` (`<= 150`): `api/negocio/citas/route.ts` (98), `api/negocio/sucursales/route.ts` (80). Todos cumplen.
  - `lib/hooks/*.ts` y `lib/utils/*.ts` (`<= 100`): todos entre 81 y 99 líneas (`sentry-scrub.ts`: 99, `use-modal-sucursal-form.ts`: 99, `use-modal-colaborador-edit.ts`: 97, `use-configuracion-form.ts`: 97, `use-login-form.ts`: 96, `use-negocio-queries.ts`: 96, `cita-manual-helpers.ts`: 94, `use-shell-header.ts`: 92, `use-cita-manual-form.ts`: 92, `use-negocio-mutations.ts`: 91, `use-sucursales-mutations.ts`: 91, `use-cita-drawer-state.ts`: 90, `use-modal-servicio-form.ts`: 90, `use-shell-branch.ts`: 89, `use-configuracion-portal.ts`: 89, `use-negocio-citas.ts`: 89, `shell-navigation.ts`: 88, `use-negocio-horarios.ts`: 81). Todos cumplen.
  - Componentes `.tsx` fuera de `components/ui/**` (`<= 150`): máximo 147 líneas (`BookingConfirmation.tsx`: 147, `PersonalHorarios.tsx`: 146, `SidebarBranchDropdown.tsx`: 146, `SidebarBranchSelector.tsx`: 145, `BookingStepDatos.tsx`: 145, `ModalCitaManualScheduleFields.tsx`: 145, `ConfiguracionForm.tsx`: 142, `ConfiguracionTabUsuarios.tsx`: 141, `ConfiguracionTabHorarios.tsx`: 140, `Header.tsx`: 139, `ModalNuevaSucursal.tsx`: 138, `ConfiguracionPlanesSelector.tsx`: 136, `ModalNuevaCitaManual.tsx`: 136, `LegalPrivacyDataAndPurposes.tsx`: 135, `LegalPrivacyProcessorsAndCookies.tsx`: 129, `ReportesHeaderFilters.tsx`: 128, `ConfiguracionTabSuscripcion.tsx`: 127, `DashboardKpis.tsx`: 127, `SidebarNav.tsx`: 124, `LegalDraftShell.tsx`: 123, `SucursalesBranchRow.tsx`: 119, `ModalEditarColaborador.tsx`: 117, `LegalTermsConductAndLaw.tsx`: 117, `MobileNavigation.tsx`: 116, `SucursalesBranchList.tsx`: 112, `SucursalesBranchCard.tsx`: 112, `SucursalesServiceCatalog.tsx`: 107, `LoginFormFields.tsx`: 101, resto `< 100`). `components/ui/ConfirmDialog.tsx` (575 líneas) está exento por `REGLAS_FRONTEND.md` §1.
  - `lib/backend/**/*.ts` (`<= 250` módulo, `<= 60` función): `sucursales/servicio.ts` (248L; todas las funciones `<= 47L`), `reservas/citas-negocio.ts` (245L; todas las funciones `<= 43L`), `notificaciones/whatsapp-service.ts` (26L; función 15L), `auth/validar-registro.ts` (177L; solo 2 literales de ruta modificados en `L142-143`, `validarPayloadRegistro` ya era 148L preexistente).

---

## Evaluación Detallada por Tarea (`T1`–`T13`)

### Lote 1

#### `T1` — `APROBADA`
- **Evidencia:**
  - `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx:53-55` (59L): reemplaza `"Stripe Connect Activo"` por `"Vista previa con datos simulados — Próximamente"` manteniendo `<PendingBadge label="Datos Simulados" />`.
  - `apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx:53-65` (128L): añade banner con `<PendingBadge label="Datos Simulados" />` y `"Vista previa con datos simulados — Próximamente"`.
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:84` (93L) y `DashboardIngresosChart.tsx:71` (83L): redirigen `href="/configuracion?tab=suscripcion"`.
  - `apps/web/components/negocio/dashboard/DashboardCitas.tsx:43` (73L): cambia copy a `"Listado de reservaciones recientes y próximas de clientes"`.
  - Archivos adicionales coherentes con `INC-01`/`INC-16` (sin colisiones): `DashboardCitasEmpty.tsx:25` (retira `"en tiempo real"`) y `DashboardKpis.tsx:61-67` (retira enlace `/pagos` por `PendingBadge("Pronto")`).
  - Pruebas actualizadas: `apps/web/tests/{pagos,reportes,extended-views,dashboard-views}.test.tsx` pasando dentro de las 3 corridas (`0 fail`).

#### `T2` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/utils/shell-navigation.ts:52-77` (88L): `/pagos` y `/reportes` marcados con `disabled: true, badge: "Pronto"`; define `SHELL_QUICK_SHORTCUTS` (`/configuracion?tab=suscripcion`, `/personal`) y `filterShellSearch()`.
  - `apps/web/components/negocio/shell/SidebarNav.tsx:26-44` (124L): añade `data-href={item.href}` y `aria-disabled="true"` en ítems deshabilitados.
  - `apps/web/components/negocio/shell/MobileNavigation.tsx:35-65` (116L): `/pagos` y `/reportes` renderizados como `<div>` no navegable con `data-href`, `aria-disabled="true"` y etiqueta `Pronto`.
  - `apps/web/lib/hooks/use-shell-header.ts:26,60-67` (92L): `hasUnreadNotifications` inicia en `false`; `handleSearchSubmit` ejecuta `router.push` y cierra overlay.
  - `apps/web/components/negocio/shell/Header.tsx:33-49` (139L), `HeaderNotifications.tsx:23` (53L) y `HeaderSearchOverlay.tsx:59-105` (97L): soportan `Enter` y lista de resultados con `role="listbox"`.
  - `apps/web/lib/hooks/use-shell-branch.ts:51-82` (89L), `SidebarBranchDropdown.tsx:24-88` (146L) y `SidebarBranchSelector.tsx:74,102-103` (145L): exponen `"Todas las sedes"`, emiten `CustomEvent("agendur:branch-change", { detail: { sucursalId: id } })` e indican `"Filtro de sede activo"`.
  - `apps/web/tests/shell.test.ts` y `apps/web/tests/shell-navigation.test.tsx`: actualizados y pasando (`0 fail`).

#### `T3` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/hooks/use-login-form.ts:9-89` (96L): valida email y password (`>=6`) antes de `fetch`, limpia errores al editar, fija `passwordError` ante `400`/`401` e implementa `handleForgotPassword` con `createClient().auth.resetPasswordForEmail(...)` envuelto en `try/catch` seguro.
  - `apps/web/components/auth/LoginFormFields.tsx:56-91` (101L): convierte `"¿Olvidaste tu contraseña?"` en `<button type="button">` y renderiza `resetMessage` en `<p role="status">`.
  - `apps/web/app/(auth)/login/page.tsx:51-67` (80L): botón `"Continuar con Google"` con `disabled`, `aria-disabled="true"` y `<PendingBadge label="Próximamente" />`.
  - `apps/web/tests/login-ui.test.tsx` (344L): prueba UI y comportamiento del hook pasando en las 3 corridas (`0 fail`).

#### `T4` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/backend/notificaciones/whatsapp-service.ts:12-26` (26L): elimina `console.log` y retorna `{ enviado: false, idMensaje: "" }`.
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:69` (90L): actualiza `consequences` de cancelación sin prometer WhatsApp.
  - `apps/web/components/ui/ConfirmDialog.tsx:74-78`: actualiza descripción `es`/`en` de `cancelar_cita`.
  - `apps/web/components/cliente/BookingStepDatos.tsx:95` (145L): texto honesto `"Teléfono de contacto para avisos relacionados con tu cita."`.
  - `apps/web/components/cliente/BookingConfirmation.tsx:47-136` (147L): diferencia `cita.estado === "confirmada"` vs pendiente, muestra `negocio.politica_cancelacion?.trim()` al desplegar cancelar cita y retira promesa de WhatsApp.
  - `apps/web/tests/confirm-dialog.test.tsx:142-157` y `apps/web/tests/payments.test.ts:658-666`: actualizados y pasando (`0 fail`).

#### `T5` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/backend/auth/validar-registro.ts:142-143` (177L): fallbacks corregidos a `"/legal/terminos"` y `"/legal/privacidad"`.
  - `apps/web/app/(landing)/legal/terminos/page.tsx:10` (36L) y `privacidad/page.tsx:15` (43L): `robots: { index: true, follow: true }`.
  - `apps/web/components/landing/LegalDraftShell.tsx:9-103` (123L): elimina `PendingField`, cambia a `"Versión Vigente v1.0 · Septiembre 2026"` y nota de contacto legal/privacidad.
  - `LegalTermsServiceAndPlans.tsx` (88L), `LegalTermsConductAndLaw.tsx` (117L), `LegalPrivacyIntroAndRoles.tsx` (80L), `LegalPrivacyDataAndPurposes.tsx` (135L), `LegalPrivacyProcessorsAndCookies.tsx` (129L) y `LegalPrivacyArcoAndSecurity.tsx` (91L): reemplazan los 6 `<PendingField>` (sede CDMX, LFPC/facturación, SLA 99.5% y tope 3 meses, tribunales CDMX, `privacidad@agendur.app`, bloqueo 12 meses) y retiran menciones activas a Realtime/WhatsApp/anticipos en línea.
  - `apps/web/tests/landing.test.ts:257-346` y `apps/web/tests/legal-drafts.test.tsx:14-48` (actualizado para reflejar documentos definitivos e indexables): pasando (`0 fail`).

#### `T6` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/hooks/use-negocio-horarios.ts:19-81` (81L): añade `BranchScheduleItem`, `ProfessionalScheduleItem`, `useBranchWeeklySchedule`, `useSaveBranchWeeklySchedule`, `useProfessionalWeeklySchedule` y `useSaveProfessionalWeeklySchedule` con las invalidaciones solicitadas.
  - `apps/web/lib/hooks/use-modal-colaborador-edit.ts:16-88` (97L) y `ModalEditarColaborador.tsx:83-87` (117L): precarga `colaborador.horarios`, renderiza `ColaboradorModalHorarioField` y ejecuta `PUT /api/negocio/profesionales/horarios` propagando `horarios`.
  - `apps/web/components/negocio/personal/PersonalHorarios.tsx:75-118` (146L) y `PersonalHorarioRow.tsx:25-55` (66L): consulta horario real y expone configuración de `"Horario Semanal de Sucursal"` únicamente cuando `canWrite` es `true`, preservando el RBAC de `tests/personal.test.tsx`.

---

### Lote 2

#### `T7` — `APROBADA` (Inspección profunda)
- **Evidencia funcional:**
  - `INC-04` (`apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:44,55,75,87`, 140L): añade `<PendingBadge label="Próximamente" />`, pasa `disabled={true}` a `ConfiguracionSwitchToggle#cobroAnticipo`, deshabilita `#porcentajeAnticipo` y los botones de preajustes `[10, 20, 30, 50, 100]` con `opacity-60 cursor-not-allowed`.
  - `INC-05` (`use-configuracion-portal.ts:13-70`, 89L; `ConfiguracionPlanesSelector.tsx:15-136`, 136L; `ConfiguracionTabSuscripcion.tsx:30-126`, 127L; `configuracion/index.ts:4`): `handleCambiarPlan` invoca `POST /api/negocio/suscripcion` (coincidiendo con `procesarCambioSuscripcionNegocio` en `lib/payments/suscripcion-negocio.ts:145-215`: redirige si `checkoutUrl`, muestra `notify.success` si `estado === "pending_confirmation"`); `ConfiguracionTabSuscripcion` renderiza `ConfiguracionPlanesSelector` y muestra `"Gestionar en Stripe"` solo cuando `Boolean(customerExternalId)` es verdadero; `PLAN_HIGHLIGHTS` describe características honestas.
  - `INC-06` (`use-negocio-queries.ts:55-76`, 96L; `use-negocio-mutations.ts:26,85-91`, 91L; `use-configuracion-form.ts:13-19,48-53`, 97L; `ConfiguracionTabUsuarios.tsx:30-141`, 141L; `ConfiguracionForm.tsx:26-122`, 142L): `usePersonal(enabled)` + `useCreatePersonal()` + `useUpdatePersonal()` coinciden exactamente con el contrato de `app/api/negocio/personal/route.ts` (`POST`/`PATCH`, `manager`/`receptionist`/`professional`), y `ConfiguracionForm` sincroniza `?tab=` de forma segura (`typeof window === "undefined"`), propaga `customerExternalId` y solo monta `ConfiguracionUsuariosConPermiso` cuando `canReadStaff` es `true`.
- **Inspección de limpieza asíncrona en `apps/web/tests/configuracion.test.tsx` (762L):**
  - `createTestQueryClient()` (`L47-54`): configura `queries: { retry: false, gcTime: 0 }` y `mutations: { retry: false, gcTime: 0 }` evitando timers largos de garbage collection de TanStack Query.
  - `withMinimalDom()` (`L197-240`): envuelve `globalThis.setTimeout` y `globalThis.clearTimeout` registrando cada timer en `activeTimers`; en el bloque `finally` drena macrotareas `25ms` con `originalSetTimeout` dentro de `act`, cancela cualquier timer pendiente en `activeTimers` con `originalClearTimeout`, y solo después restaura las propiedades previas de `globalThis` (`document`, `window`, `HTMLIFrameElement`, `IS_REACT_ACT_ENVIRONMENT`, `setTimeout`, `clearTimeout`).
  - `cleanupMountedRoot()` (`L249-266`): ejecuta `await client.cancelQueries()`, `await act(async () => { root.unmount(); })`, vuelve a cancelar y ejecuta `client.clear()`, y drena `25ms` con `drainMacrotasks()` antes de salir de `withMinimalDom`. Además, el test de portal (`L598-602`) limpia `notify.clear()` y restaura `globalThis.location` y `globalThis.fetch` en `finally`.
  - Confirmado sin fugas de `window` al ejecutarse antes o después de `critical-hooks.test.tsx`, `realtime.test.ts`, `auth.test.ts`, `sentry-config.test.ts`, `errors.test.tsx` y `processing-overlay.test.tsx` (`0 fail`).

#### `T8` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/backend/sucursales/servicio.ts:212-248` (248L) y `apps/web/app/api/negocio/sucursales/route.ts:45-60` (80L): implementan `PATCH /api/negocio/sucursales` con `requireNegocioAccess("branches:write")`, validación de alcance `sucursalIds`/`sucursalId` y pertenencia a `negocioId` (`404`), bloqueo `409 CANNOT_DEACTIVATE_MAIN_BRANCH` en sucursal matriz, y verificación `assertActiveSubscription` + `usage.sucursales_disponibles > 0` (`409 LIMIT_EXCEEDED`) al reactivar.
  - `use-sucursales-mutations.ts:23-42` (91L), `use-modal-sucursal-form.ts:25-88` (99L), `use-modal-servicio-form.ts:30-77` (90L): conectan `PATCH /api/negocio/sucursales`, `PUT /api/negocio/sucursales/horarios` y `PATCH /api/negocio/servicios`.
  - `app/(negocio)/sucursales/page.tsx:14-79` (81L), `SucursalesBranchRow.tsx:87-105` (119L), `SucursalesBranchCard.tsx:80-98` (112L), `SucursalesServiceRow.tsx:61-77` (90L), `SucursalesServiceCard.tsx:59-75` (87L), `SucursalesModals.tsx:19-47` (47L), `ModalNuevaSucursal.tsx:44-114` (138L) y `ModalNuevoServicio.tsx:40-80` (86L): exponen acciones `"Editar"` / `"Pausar"` / `"Activar"` condicionadas por `canWrite` y modales en modo edición.
  - `apps/web/tests/sucursales-servicios.test.tsx:312-649`: pruebas de UI RBAC, hooks y handler `PATCH` pasando (`0 fail`).

#### `T9` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/backend/reservas/citas-negocio.ts:184-245` (245L) y `apps/web/app/api/negocio/citas/route.ts:64-78` (98L): `POST /api/negocio/citas` exige `appointments:write`, valida alcance de sucursal (`403`), pertenencia al negocio (`404`/`403`), delega en `crearReservaCita` con consentimientos implícitos de recepción y teléfono normalizado E.164, y traduce errores `4xx` (`400`, `409 SLOT_UNAVAILABLE`).
  - `apps/web/lib/hooks/use-negocio-citas.ts:45-61` (89L): `useCreateCitaManual` invalida `["negocio", "citas"]` y `["cliente", "disponibilidad"]`.
  - `apps/web/lib/utils/cita-manual-helpers.ts:14-94` (94L), `use-cita-manual-form.ts:37-82` (92L), `ModalNuevaCitaManual.tsx:73-89` (136L) y `ModalCitaManualScheduleFields.tsx:84-141` (145L): usa `negocio.zona_horaria`, `useProfesionales`, `useDisponibilidad`, selector `#manual-profesional` y elimina por completo el UUID nulo `"00000000-0000-0000-0000-000000000000"`.
  - `apps/web/tests/citas-api.test.ts:403-442,764-797,800-960`: verifica `GET`/`PATCH` para `receptionist` y `professional`, además de `POST` (`201`, `401`, `403`, `404`, `400`, `409`).

---

### Lote 3

#### `T10` — `APROBADA`
- **Evidencia:**
  - `apps/web/lib/utils/sentry-scrub.ts:14-99` (99L): `scrubPiiText`, `getSentryTracesSampleRate` (`0.1` en `production`, `1.0` fuera de producción o override válido `[0,1]`), `scrubSentryEvent` (elimina `request.cookies`, cabeceras `cookie`/`set-cookie`/`authorization`/`x-supabase-auth`, `user.{email,ip_address,username}` conservando solo `user.id`, y redacta mensaje/excepción/URL/query/breadcrumbs) y `scrubSentryBreadcrumb`.
  - `apps/web/sentry.client.config.ts:1-21` (21L), `sentry.server.config.ts:1-19` (19L) y `sentry.edge.config.ts:1-19` (19L): usan `NEXT_PUBLIC_SENTRY_DSN || SENTRY_DSN`, `enabled` desactivado si `NODE_ENV === "test"` o sin DSN, `sendDefaultPii: false`, `tracesSampleRate: getSentryTracesSampleRate()`, `beforeSend` y `beforeBreadcrumb`.
  - `apps/web/instrumentation-client.ts:1-4` (4L): importa `./sentry.client.config` y exporta `onRouterTransitionStart = Sentry.captureRouterTransitionStart`.
  - `apps/web/tests/sentry-config.test.ts` (228L): pruebas unitarias pasando y `bun run build` 100% offline con `exit 0` (`42/42` rutas).

#### `T11` — `APROBADA`
- **Evidencia:**
  - `.env.example` (100L): documenta sin secretos reales las variables de Supabase, Legal, Stripe (canónicas + nota legacy), Cloudflare Turnstile, Upstash/Cloudflare (`TRUST_CF_HEADERS=false`), Sentry (`SENTRY_TRACES_SAMPLE_RATE=0.1`), WhatsApp y E2E/Wave 3.
  - `supabase/config.toml:184`: `minimum_password_length = 8`.
  - `.github/workflows/ci.yml:17-18`: paso `- name: Audit dependencies (SCA)` con `run: bun audit --audit-level=high` tras `bun install --frozen-lockfile`.

#### `T12` — `APROBADA`
- **Evidencia:**
  - `apps/web/tests/route-handlers-coverage.test.ts` (1443L): usa `createRestorerRegistry()` con `spyOn` restaurados en `afterEach` (sin `mock.module` global) e inicializa `supabaseAdminModule.getAdminClient()` en `beforeAll` antes de espiar `.from`.
  - Cubre: `POST /api/auth/business` (`403` origen inválido/faltante, `401` sin sesión, `403` negocio fuera de `listNegocioAccess`, `200` + cookie `agendur_business` `httpOnly: true`, `sameSite: "lax"`, `path: "/"`), `GET/PUT/DELETE /api/negocio/horarios-especiales` (`200`, `400`, `403`, `404`), `GET/POST /api/negocio/suscripcion` (`200` manual/stripe, `400 INVALID_*`, `403`, `404`) y `POST /api/negocio/suscripcion/portal` (`200` sanitización de `returnUrl` ante orígenes maliciosos, `400` sin `customer_external_id`).

#### `T13` — `APROBADA` (Inspección profunda)
- **Cobertura real de los 7 hooks críticos en `apps/web/tests/critical-hooks.test.tsx` (1892L):**
  1. `useBookingWizard` (`L470-638`): paso inicial `"fecha"` vs `"sucursal"`, `handleNextStep`, `handlePrevStep`, `handleGoToStep`, y reseteo de `servicioId`/`hora` + aviso `"Actualizamos los horarios disponibles."` en `handleSelectSucursal` / `handleSelectFecha`.
  2. `useBookingForm` (`L643-918`): validación de `isDatosValid`, selección vía `disponiblesPorHora`, normalización E.164, reintento fallback ante `409`, disparo de `onSlotConflict`, error `500`, cupo vacío y contexto incompleto.
  3. `useCitaManualForm` (`L923-1173`): inicialización en `negocio.zona_horaria` (verificada con `FixedDate`), filtro de profesional elegible, listener `Escape` + lock de scroll, bloqueo sin profesional/campos, y envío a `POST /api/negocio/citas` invalidando cachés sin UUID nulo.
  4. `useConfiguracionForm` (`L1178-1342`): aislamiento de plantillas por tipo/canal, sincronización por `?tab=`, validación `isFormValid` y payload normalizado a `PUT /api/negocio/configuracion`.
  5. `usePersonalMutations` (`L1347-1538`): confirmación Nivel 1 en `handleToggleActivo` y Nivel 2 en `handleEliminarColaborador`, verificando que ante rechazos `403`/`409`/`500` **no** se muta `colaboradoresLocales`.
  6. `useLoginForm` (`L1543-1685`): `?error=auth-code-error`, validación inline previa a `fetch`, manejo `401`, redirección `/dashboard` en `200`, y `handleForgotPassword` con validación y fallback seguro.
  7. `useOnboardingForm` (`L1690-1891`): redirección a `/login` ante `401` de `useAuthMe`, detención en fallo de config, manejo de `409 FIRST_BRANCH_EXISTS`, secuencia completa (`PUT /api/auth/profile` → `PUT /api/negocio/configuracion` → `POST /api/negocio/sucursales` con `primeraSucursal: true`) y omisión cuando ya hay sucursal.
- **Inspección de limpieza de timers y `QueryClient` antes de restaurar `globalThis`:**
  - `mountHook.unmount()` (`L373-389`): ejecuta `await client.cancelQueries()`, `await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); root.unmount(); })`, repite `await client.cancelQueries(); client.clear();`, drena `25ms` dentro de `act`, y restaura `routerSpy` en `finally`.
  - `withMinimalDom()` (`L222-287`): intercepta `setTimeout`, `clearTimeout`, `setInterval` y `clearInterval` en `pendingTimeouts` y `pendingIntervals` (cubriendo tanto timers `<500ms` de React/Query/tests como timers `>=500ms` de `useBookingWizard` a `3500ms` y `gcTime` de TanStack Query); en `finally` espera `25ms` con `originalSetTimeout`, cancela **todos** los `pendingTimeouts` y `pendingIntervals` restantes mediante `originalClearTimeout`/`originalClearInterval`, y **después** restaura todas las propiedades de `globalThis` (`document`, `window`, `fetch`, `localStorage`, `navigator`, `HTMLElement`, `HTMLIFrameElement`, `location`, `matchMedia`, `IS_REACT_ACT_ENVIRONMENT`, timers).
  - Todos los tests montan con `try { ... } finally { await mounted.unmount(); }` y restauran `Date`, `notify` spies y `createClient` spies en `finally`, logrando `0` fugas en 3 corridas consecutivas de los 51 archivos.
