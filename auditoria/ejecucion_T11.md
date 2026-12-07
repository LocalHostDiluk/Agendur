# Ejecución Tarea `T11` (Lote 2) — KPIs Reales, Resolución de Sucursal/Servicio y Traducción de Suscripción en `/dashboard`

- **IDs resueltos:** `URG-12`, `URG-13`, `URG-32` (parcial en `DashboardSubscriptionCard.tsx`)
- **Estado:** Completada y verificada

---

## 1. Cambios realizados

1. **KPIs reales y zona horaria del negocio (`URG-12`):**
   - [dashboard-metrics.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-metrics.ts):
     - Se agregó `parseReferenceDate(hoy?: string | null)` reutilizando `isCalendarDate` de `./business-date` con fallback a `new Date()`.
     - `getDashboardIncomeMetrics(citas, ingresosConfirmados = 0, hoy?: string | null)` calcula `currentMonthPrefix` y `prevMonthPrefix` desde `hoy` (manejando correctamente cambio de año en enero), devuelve `pctText = "0.0%"` cuando `actual === 0 && anterior === 0` (eliminando el `"+12.5%"` ficticio), y retorna siempre `ingresosMesActual: actual` sin caer a `ingresosConfirmados` históricos cuando el mes actual suma `$0`.
     - `getDashboardOccupancy(citas)` devuelve `0` cuando `citas.length === 0` y calcula `Math.round((activas / citas.length) * 100)` sin piso `55`, techo `96` ni respaldo `78`.
     - `getDashboardAbsences(citas)` contabiliza `c.estado === "cancelada" || c.estado === "no_asistio"` y devuelve `tasaInasistencias: "0.0"` cuando `citas.length === 0` o `canceladas === 0` (eliminando `"2.4"`).
   - [dashboard-series.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-series.ts):
     - `getDashboardDailySeries(citas, rangoCitas, hoy?: string | null)` y `getDashboardMonthlySeries(citas, hoy?: string | null)` anclan sus rangos a `parseReferenceDate(hoy)` usando fechas UTC al mediodía (`Date.UTC(..., 12, 0, 0)`) y `timeZone: "UTC"` en `toLocaleDateString("es-MX", ...)` para evitar desfases con la zona horaria del navegador.

2. **Resolución de nombres de sucursal y servicio en citas recientes (`URG-13`):**
   - [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx):
     - Se invocó `useServicios()`, se pasó `hoy` a `getDashboardIncomeMetrics`, `getDashboardDailySeries` y `getDashboardMonthlySeries`, y se enviaron `sucursales={sucursalesList}` y `servicios={serviciosList}` a `<DashboardCitas ... />` manteniendo el archivo en `95` líneas (`<= 100`).
   - [DashboardCitas.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitas.tsx) y [DashboardCitasViews.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasViews.tsx):
     - Se agregaron props opcionales `sucursales?: Sucursal[]` y `servicios?: Servicio[]`.
     - `DashboardCitasViews` construye `sucursalMap` y `servicioMap` (`id -> nombre`) y pasa `sucursalNombre` y `servicioNombre` a `DashboardCitaRow` y `DashboardCitaCard`.
   - [DashboardCitaRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitaRow.tsx) y [DashboardCitaCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitaCard.tsx):
     - Reciben `sucursalNombre?: string` y `servicioNombre?: string` y muestran `sucursalNombre ?? cita.sucursal_id ?? cita.sucursalId ?? "—"` y `servicioNombre ?? (cita as { nombre_servicio_snapshot?: string }).nombre_servicio_snapshot ?? cita.servicio_id ?? cita.servicioId ?? "—"`.

3. **Traducción de estado de suscripción (`URG-32`):**
   - [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx):
     - Se reemplazó el texto crudo `{suscripcion?.estado ?? "Activo"}` por `SUBSCRIPTION_STATUS_MAP`:
       - `"active"` → `"Activo"` (`success`)
       - `"trialing"` → `"En prueba"` (`success`)
       - `"past_due"` → `"Pago pendiente"` (`warning`)
       - `"paused"` → `"En pausa"` (`warning`)
       - `"canceled"` → `"Cancelado"` (`neutral`)
       - sin `suscripcion?.estado` → `"Sin plan"` (`neutral`).

---

## 2. Archivos modificados y conteo de líneas (`wc -l`)

| Archivo | Líneas | Límite (`REGLAS_FRONTEND.md`) |
|---|---:|---:|
| `apps/web/lib/utils/dashboard-metrics.ts` | 83 | 100 |
| `apps/web/lib/utils/dashboard-series.ts` | 59 | 100 |
| `apps/web/app/(negocio)/dashboard/page.tsx` | 95 | 100 |
| `apps/web/components/negocio/dashboard/DashboardCitas.tsx` | 73 | 150 |
| `apps/web/components/negocio/dashboard/DashboardCitasViews.tsx` | 66 | 150 |
| `apps/web/components/negocio/dashboard/DashboardCitaRow.tsx` | 76 | 150 |
| `apps/web/components/negocio/dashboard/DashboardCitaCard.tsx` | 89 | 150 |
| `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx` | 93 | 150 |

*(Los tests `tests/dashboard-views.test.tsx` y `tests/dashboard-visual-alignment.test.tsx` pasaron sin requerir cambios).*

---

## 3. Verificación ejecutada tras la última edición

1. **Suite requerida + TypeScript + ESLint + `wc -l`:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/dashboard-views.test.tsx tests/dashboard-visual-alignment.test.tsx && bunx tsc --noEmit && bun run lint
   wc -l "/home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx"
   ```
   - `bun test`: **30 pass, 0 fail** (`164 expect() calls` en 2 archivos).
   - `bunx tsc --noEmit`: exit `0`.
   - `bun run lint`: exit `0` (`0 errors`, 4 warnings preexistentes en archivos ajenos a `T11`: `Modal.tsx`, `use-shell-actions.ts`, `dashboard-visual-alignment.test.tsx`, `profesionales-api.test.ts`; `0` problemas en los 8 archivos de `T11`).
   - `wc -l`: `95 /home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx`.

2. **Comprobación funcional unitaria ad-hoc (`bun -e`) y lint directo sobre los 8 archivos de `T11`:**
   - `bunx eslint` sobre los 8 archivos de `T11`: exit `0`, sin errores ni warnings.
   - `bun -e` verificando métricas vacías (`0`, `"0.0%"`, `"0.0"`), cruce de año (`2025-12` → `2026-01`), ocupación sin clamp (`20%`), conteo de `no_asistio`, series diarias/mensuales ancladas a `hoy`, resolución de nombres de sucursal/servicio (y respaldo `nombre_servicio_snapshot`), y los 6 estados de `DashboardSubscriptionCard`: `ALL_T11_ASSERTIONS_PASSED`.
