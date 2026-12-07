# Ejecución de Tarea `T7` — Plan A (Lote 2)

- **IDs de auditoría resueltos:** `INC-04`, `INC-05`, `INC-06`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L361-L411)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

## 1. Cambios implementados

1. **`INC-04` — Anticipo obligatorio deshabilitado con `"Próximamente"` ([ConfiguracionTabHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx)):**
   - Añadido `<PendingBadge label="Próximamente" tooltip="Cobro de anticipos en línea mediante pasarela próximamente disponible" />` junto al encabezado `"Cobro de Anticipo / Depósito"`.
   - Pasado `disabled={true}` a `<ConfiguracionSwitchToggle id="cobroAnticipo" ... />`.
   - Deshabilitados (`disabled` y `opacity-60 cursor-not-allowed`) el slider `#porcentajeAnticipo` y los botones de preajustes rápidos (`10%`, `20%`, `30%`, `50%`, `100%`).

2. **`INC-05` — Contratación y upgrade de suscripción (`POST /api/negocio/suscripcion`):**
   - [use-configuracion-portal.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-portal.ts): añadidos estados `intervaloPlan` (`"mensual" | "anual"`, default `"mensual"`) y `upgradingPlan` (`PlanNombre | null`), más `handleCambiarPlan(planNombre, pasarela)` que envía `POST /api/negocio/suscripcion` con `{ plan_nombre, intervalo, pasarela, successUrl, cancelUrl }`, redirige cuando hay `checkoutUrl` y muestra `notify.success("Solicitud registrada", data.message)` si `estado === "pending_confirmation"`.
   - [ConfiguracionPlanesSelector.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionPlanesSelector.tsx) (exportado en [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/index.ts)): renderiza el bloque `"Gestionar facturación y pagos"`, selector de ciclo `Mensual` / `Anual (20% dto.)` y las 3 tarjetas (`Starter` `$199 MXN/mes` / `$1,908 MXN/año`, `Pro` `$399 MXN/mes` / `$3,828 MXN/año`, `Business` `Cotización empresarial`) conectadas a `onSelectPlan("starter")`, `onSelectPlan("pro")` y `onSelectPlan("business", "manual")`.
   - [ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx): agregadas props `customerExternalId`, `intervaloPlan`, `onChangeIntervalo`, `upgradingPlan` y `onSelectPlan`; el botón `"Gestionar en Stripe"` solo se muestra cuando `Boolean(customerExternalId)` es `true`; integrado `<ConfiguracionPlanesSelector />` y ajustados los textos de `PLAN_HIGHLIGHTS` a descripción honesta de plantillas y facturación de suscripción.

3. **`INC-06` — Gestión de personal real (`/api/negocio/personal`) y sincronización `?tab=`:**
   - Verificado en [app/api/negocio/personal/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/personal/route.ts) y [lib/backend/personal/directorio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/personal/directorio.ts) el payload `{ personal }` y el enum de rol `"manager" | "receptionist" | "professional"`.
   - [use-negocio-queries.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-queries.ts): añadida interfaz `PersonalMiembro` y hook `usePersonal(enabled = true)` con `queryKey: ["negocio", "personal"]` hacia `GET /api/negocio/personal`.
   - [use-negocio-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-mutations.ts): añadidos `PersonalRol`, `CreatePersonalPayload`, `UpdatePersonalPayload`, `useCreatePersonal()` (`POST /api/negocio/personal`) y `useUpdatePersonal()` (`PATCH /api/negocio/personal`) invalidando `["negocio", "personal"]` y `["negocio", "profesionales"]` (refactorizados sobre `useJsonMutation` sin auto-imports `@/lib/hooks`).
   - [ConfiguracionTabUsuarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx): recibe `personal`, `canWriteStaff`, `onAddPersonal` y `onUpdatePersonal`; cuando `canWriteStaff` es `true`, habilita `"Invitar usuario"` con panel inline (sin `<form>` anidado) para correo, rol (`manager`, `receptionist`, `professional`), sucursal y nombre/apellido para profesionales, además de selector de rol (`manager`/`receptionist`) en colaboradores y toggle `activo` (`Activar`/`Desactivar`). Conserva fallback a `profesionales` si `personal` no está cargado en tests estáticos.
   - [use-configuracion-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-form.ts): sincroniza `activeTab` con `?tab=` de `window.location.search` cuando `initialTab === "perfil"` (más listener seguro `popstate`).
   - [ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx): conecta `customerExternalId` y handlers de `portal` en `ConfiguracionTabSuscripcion`, pasa `canWriteStaff = capabilities.includes("staff:write")`, y conecta `usePersonal(true)`, `useCreatePersonal()` y `useUpdatePersonal()` dentro de `ConfiguracionUsuariosConPermiso`.

4. **Pruebas unitarias ([tests/configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx)):**
   - Añadidos 6 tests cubriendo `INC-04` (`#cobroAnticipo`, `#porcentajeAnticipo` y preajustes `disabled` + `"Próximamente"`), `INC-05` (tarjetas `Starter`/`Pro`/`Business`, visibilidad condicional de `"Gestionar en Stripe"` y `useConfiguracionPortal.handleCambiarPlan` con `checkoutUrl` y `pending_confirmation`), e `INC-06` (`?tab=suscripcion` en `useConfiguracionForm`, listado de `["negocio", "personal"]` y permisos `staff:write` en `ConfiguracionTabUsuarios`, y hooks `usePersonal`/`useCreatePersonal`/`useUpdatePersonal`).

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [use-configuracion-portal.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-portal.ts) | Modificado | 89 | `<= 100` |
| [use-configuracion-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-form.ts) | Modificado | 97 | `<= 100` |
| [use-negocio-queries.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-queries.ts) | Modificado | 96 | `<= 100` |
| [use-negocio-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-mutations.ts) | Modificado | 91 | `<= 100` |
| [ConfiguracionTabHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx) | Modificado | 140 | `<= 150` |
| [ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx) | Modificado | 127 | `<= 150` |
| [ConfiguracionPlanesSelector.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionPlanesSelector.tsx) | Creado | 136 | `<= 150` |
| [ConfiguracionTabUsuarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx) | Modificado | 141 | `<= 150` |
| [ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx) | Modificado | 142 | `<= 150` |
| [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/index.ts) | Modificado | 16 | Barrel |
| [configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx) | Modificado | 762 | — |
| [ejecucion_planA_T7.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T7.md) | Actualizado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/configuracion.test.tsx tests/extended-views.test.tsx tests/query-hooks.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **49 pass, 0 fail, 264 expect() calls** en 3 archivos (`tests/configuracion.test.tsx`, `tests/extended-views.test.tsx`, `tests/query-hooks.test.ts`).
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`).
2. `bunx eslint` focalizado en los 11 archivos asignados a `T7`: **exit 0** (`0 errors, 0 warnings`).
3. `grep -rn "@/lib/hooks" apps/web/lib/hooks/`: `NO_SELF_HOOK_BARREL_IMPORTS` (imports relativos verificados).
4. `git diff --check` sobre los archivos modificados de `T7`: **exit 0**.

## 4. Ajuste de Ronda 2 — Corrección de fuga asíncrona en `tests/configuracion.test.tsx`

- **Hallazgo atendido:** `RECHAZADA` en [revision_plan_a_ronda1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_a_ronda1.md#L104-L109) por `ReferenceError: window is not defined` (vía `@tanstack/query-core` `notifyManager` / `setTimeout(..., 0)` tras desmontar DOM antes de restaurar/borrar `globalThis.window`).
- **Cambios en [configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx):**
  - Centralizado `createTestQueryClient()` con `retry: false, gcTime: 0` para `queries` y `mutations`, aplicado en `renderWithClient` y en los 3 tests DOM con `QueryClient`.
  - Reforzado `withMinimalDom` (`lines 132-241`) para rastrear timers (`setTimeout`/`clearTimeout`), drenar macrotasks pendientes (`25 ms`) dentro de `act(...)` y limpiar timers activos **antes** de restaurar/eliminar `globalThis.window`, `globalThis.document`, `HTMLIFrameElement` e `IS_REACT_ACT_ENVIRONMENT` en `finally`.
  - Añadidos `drainMacrotasks()` y `cleanupMountedRoot(root, client)` y envueltos los **4** tests DOM con `try/finally`: cancela queries (`await client.cancelQueries()`), desmonta `root.unmount()` dentro de `act(...)`, vuelve a cancelar y limpia cachés (`client.clear()`), drena macrotasks (`25 ms`) y solo después restaura `notify.clear()`, `globalThis.location`, `invalidateSpy` y `globalThis.fetch`.
- **Verificaciones tras la última edición de código (`tests/configuracion.test.tsx`):**
  1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/configuracion.test.tsx tests/pagos.test.tsx` (5 corridas totales: 3 en serie + 2 en la cadena final): **23 pass, 0 fail, 142 expect() calls** en todas las corridas (`exit 0`).
  2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test && bun test && bun test` (3 corridas completas consecutivas de la suite web): **597 pass, 0 fail, 3418 expect() calls** en 51 archivos por corrida (`exit 0`).
  3. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit && bun run lint`: **exit 0** (`0 errors`; 3 warnings preexistentes ajenos a `T7`, `bunx eslint tests/configuracion.test.tsx` con `0 errors, 0 warnings`).
  4. `git diff --check apps/web/tests/configuracion.test.tsx`: **exit 0**.

---
- `Busqué: ConfiguracionTabHorarios, ConfiguracionTabSuscripcion, ConfiguracionTabUsuarios, ConfiguracionForm, useConfiguracionPortal, useConfiguracionForm, /api/negocio/personal, plans.ts en apps/web (CodeGraph, read_file y grep)`
- `Reutilicé: components/ui/{Badge,Button,PendingBadge}.tsx, lib/query/api-client.ts, lib/utils/toast.ts, ConfiguracionSwitchToggle.tsx, ConfiguracionRolesMatrix.tsx`
- `Creé: apps/web/components/negocio/configuracion/ConfiguracionPlanesSelector.tsx, auditoria/ejecucion_planA_T7.md — porque no existía selector de contratación de planes ni nota de cierre de T7`
- `Líneas por archivo: use-configuracion-portal.ts: 89, use-configuracion-form.ts: 97, use-negocio-queries.ts: 96, use-negocio-mutations.ts: 91, ConfiguracionTabHorarios.tsx: 140, ConfiguracionTabSuscripcion.tsx: 127, ConfiguracionPlanesSelector.tsx: 136, ConfiguracionTabUsuarios.tsx: 141, ConfiguracionForm.tsx: 142, index.ts: 16, tests/configuracion.test.tsx: 762`
