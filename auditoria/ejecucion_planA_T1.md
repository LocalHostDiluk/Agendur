# Ejecución de Tarea `T1` — Plan A (Lote 1)

- **IDs de auditoría resueltos:** `INC-01` (parcial: vista `/pagos` y enlaces Dashboard), `INC-02` (parcial: vista `/reportes`), `INC-16`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L117-L150)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

## 1. Cambios implementados

1. **Banner de `/pagos` ([PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx#L1-L59)):**
   - Conservados `<PendingBadge label="Datos Simulados" ... />` y el subtítulo `"Módulo Visual Preliminar de Transacciones"`.
   - Reemplazado el indicador `"Stripe Connect Activo"` y el icono `ShieldCheck` por `Clock` con el texto `"Vista previa con datos simulados — Próximamente"` ([líneas 52-55](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx#L52-L55)).
2. **Banner de simulación en `/reportes` ([ReportesHeaderFilters.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx#L48-L66)):**
   - Añadido entre el `Top Header` y la `Barra de Filtros` el banner informativo con bordes punteados ambarinos (`rounded-2xl border border-dashed border-amber-500/30 bg-amber-500/5 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3`), `<PendingBadge label="Datos Simulados" tooltip="Módulo de analítica avanzada en preparación" />` y `"Vista previa con datos simulados — Próximamente"` ([líneas 53-65](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx#L53-L65)).
   - Compactado el `<PendingBadge label="Pendiente" ... />` del botón de exportación en una línea ([línea 48](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx#L48)) para mantener el archivo en `128` líneas (`< 130` y `<= 150`).
3. **Redirección de enlaces de suscripción/facturación en Dashboard:**
   - [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx#L84-L89): actualizado `<Link href="/pagos">` a `<Link href="/configuracion?tab=suscripcion">`, manteniendo `"Mejorar plan o gestionar"`.
   - [DashboardIngresosChart.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardIngresosChart.tsx#L71-L76): actualizado `<Link href="/pagos">` a `<Link href="/configuracion?tab=suscripcion">`, manteniendo `"Ver Pagos y Facturación"`.
4. **Retiro de promesa `"en tiempo real"` ([DashboardCitas.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitas.tsx#L42-L44)):**
   - Cambiado `"Listado de reservaciones de clientes en tiempo real"` por `"Listado de reservaciones recientes y próximas de clientes"`.
5. **Suites de pruebas actualizadas:**
   - [pagos.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/pagos.test.tsx#L33-L40): verifica `"Vista previa con datos simulados — Próximamente"` y ausencia de `"Stripe Connect Activo"`.
   - [reportes.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/reportes.test.tsx#L40-L45): verifica `"Datos Simulados"` y `"Vista previa con datos simulados — Próximamente"`.
   - [extended-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/extended-views.test.tsx#L294-L361): sustituye `"Stripe Connect Activo"` por `"Vista previa con datos simulados — Próximamente"` en `/pagos` y valida el banner de vista previa simulada en `/reportes`.
   - [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx#L270-L300): verifica que los enlaces de `DashboardSubscriptionCard` (`"Mejorar plan o gestionar"`) y `DashboardIngresosChart` (`"Ver Pagos y Facturación"`) apuntan a `href="/configuracion?tab=suscripcion"`, que `DashboardCitas` muestra `"Listado de reservaciones recientes y próximas de clientes"` y que `DashboardPage` con citas activas no contiene `"en tiempo real"`.

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx) | Modificado | 59 | `<= 150` |
| [ReportesHeaderFilters.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx) | Modificado | 128 | `<= 150` |
| [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx) | Modificado | 93 | `<= 150` |
| [DashboardIngresosChart.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardIngresosChart.tsx) | Modificado | 83 | `<= 150` |
| [DashboardCitas.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitas.tsx) | Modificado | 73 | `<= 150` |
| [pagos.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/pagos.test.tsx) | Modificado | 92 | — |
| [reportes.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/reportes.test.tsx) | Modificado | 56 | — |
| [extended-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/extended-views.test.tsx) | Modificado | 452 | — |
| [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx) | Modificado | 410 | — |
| [ejecucion_planA_T1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T1.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/pagos.test.tsx tests/reportes.test.tsx tests/extended-views.test.tsx tests/dashboard-views.test.tsx && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **37 pass, 0 fail, 205 expect() calls** en 4 archivos.
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`; 0 errores y 0 warnings en archivos de `T1`).
2. `wc -l` de los 5 componentes `.tsx`: `59`, `128`, `93`, `83`, `73` (todos `<= 150` líneas).

## 4. Observaciones fuera del alcance estricto de `T1`

- [DashboardKpis.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardKpis.tsx#L62-L66) aún enlaza `"Ver ingresos"` a `href="/pagos"` y [DashboardCitasEmpty.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasEmpty.tsx#L25) conserva `"aparecerán listadas aquí en tiempo real."` cuando no hay citas. No se modificaron por restricción de archivos exclusivos de `T1`.
- En [PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx#L14-L15) permanece el subtítulo de cabecera `"Supervisa los cobros de anticipos, liquidaciones presenciales y transacciones de pasarela en tiempo real."` según el alcance literal de `PLAN_A_INCOMPLETO.md`, ya que el banner de la misma vista advierte `"Datos Simulados"` y `"Vista previa con datos simulados — Próximamente"`.

---
- `Busqué: Stripe Connect Activo, en tiempo real, /pagos, PendingBadge en apps/web/components y apps/web/tests`
- `Reutilicé: components/ui/PendingBadge.tsx, components/ui/Button.tsx, lucide-react`
- `Creé: auditoria/ejecucion_planA_T1.md — porque no existía nota de cierre de T1`
- `Líneas por archivo: PagosHeaderBanner.tsx: 59, ReportesHeaderFilters.tsx: 128, DashboardSubscriptionCard.tsx: 93, DashboardIngresosChart.tsx: 83, DashboardCitas.tsx: 73`
