# Ejecución de Tarea `T5` — Plan C (Lote 2)

- **IDs de auditoría resueltos:** `MEJ-13`, `MEJ-17`, Residual 1 Plan A (`INC-01` copy `/pagos`), Residual 2 Plan A (`INC-03` `onEditHorario` en `/personal`), Residual 3 Plan A (`INC-08` sincronización global de sede en `Dashboard` y `Agendas`)
- **Especificación fuente:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L344-L399)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

## 1. Cambios implementados

1. **Accesibilidad por teclado en Agendas (`MEJ-13`):**
   - [AgendaCronogramaRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaCronogramaRow.tsx#L32-L41): añadidos `role="button"`, `tabIndex={0}` y `onKeyDown` (`Enter`/`" "` con `e.preventDefault()`) para abrir `setSelectedCita(c)` desde teclado.
   - [AgendaWeekCita.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaWeekCita.tsx#L26-L35): añadidos `role="button"`, `tabIndex={0}` y `onKeyDown` (`Enter`/`" "`) para seleccionar la cita con teclado.
   - [AgendaMonthCell.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonthCell.tsx#L23-L35): añadidos `role="button"`, `tabIndex={0}` y `onKeyDown` (`Enter`/`" "`) para activar `setSelectedDate(cell.ymd)` y `setViewMode("cronograma")`.

2. **Sincronización de sede por defecto y cierre por backdrop (`MEJ-13`):**
   - [use-modal-colaborador-create.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-create.ts#L23-L75): derivada `const activeSucursalId = sucursalId || defaultSucursalId;` para validación, payload de `createProfesional.mutateAsync`, `onColaboradorCreado` y retorno (`sucursalId: activeSucursalId`), asegurando que al cargar `sucursales` de forma asíncrona tras el montaje quede seleccionada automáticamente la sede matriz (sin `setState` en `useEffect`).
   - [PersonalRolesModal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalRolesModal.tsx#L75-L83): añadido `onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}` en el `<div role="dialog">` exterior para cerrar al hacer clic en el backdrop.

3. **Retiro de `<PendingBadge>` obsoletos en Agendas y enlace seguro en Dashboard (`MEJ-17`):**
   - [AgendaFilters.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaFilters.tsx): retirados el import `PendingBadge` y el badge `"Pendiente"` (`"Filtrado por profesional en desarrollo"`).
   - [AgendaViewTabs.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaViewTabs.tsx): retirados el import `PendingBadge` y el badge `"Próximamente"` en la pestaña `"Mes"`.
   - [AgendaMonth.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonth.tsx): retirados el import `PendingBadge` y el badge `"Próximamente"` del encabezado mensual.
   - [DashboardWelcomeCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx#L65-L78): cuando `negocioSlug` existe se renderiza `<Link href={\`/reserva/\${negocioSlug}\`} target="_blank">` con `<Button>`; cuando falta `negocioSlug` se renderiza `<Button variant="primary" size="sm" disabled aria-disabled="true">` sin `<Link href="/">`.

4. **Residual 1 del Plan A (`INC-01` copy `/pagos`):**
   - [PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx#L13-L16): reemplazada la frase `"de pasarela en tiempo real."` por `"de pasarela registradas."`. Verificado en `tests/pagos.test.tsx` y `tests/extended-views.test.tsx` (solo lectura) que ninguna aserción dependía de `"en tiempo real"`.

5. **Residual 2 del Plan A (`INC-03` edición de horario desde `/personal`):**
   - [use-personal-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-actions.ts#L10-L56): añadidos parámetros opcionales `setColaboradorAEditar` y `setIsEditModalOpen` y retornado `openEditarModal(colab)`.
   - [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx#L51-L100): pasados `setColaboradorAEditar` y `setIsEditModalOpen` a `usePersonalActions`, y conectado `onEditHorario={openEditarModal}` en `<PersonalHorarios>`.
   - [PersonalColaboradorActions.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalColaboradorActions.tsx#L22-L26): al pulsar `"Ver horarios"` ahora ejecuta `setActiveTab("horarios")`, `setColaboradorAEditar(colab)` y `setIsEditModalOpen(true)`.

6. **Residual 3 del Plan A (`INC-08` sincronización global del selector de sede):**
   - [use-shell-branch.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-branch.ts): extraídos `readStoredBranchRaw`, `normalizeBranchFilterId`, `subscribeBranchChange` y exportado `useSelectedBranchId(): string` que devuelve `""` cuando el valor es `""` o `"todas"`, y el ID de sede en caso contrario, sincronizado con `agendur:branch-change` y `storage`.
   - [use-agenda-ui.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-agenda-ui.ts): inicializado `filterSucursal` mediante `normalizeBranchFilterId(readStoredBranchRaw())` y suscrito en `useEffect` a `subscribeBranchChange` (import relativo `./use-shell-branch`).
   - [dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx): importado `useSelectedBranchId` directo desde `@/lib/hooks/use-shell-branch` (sin tocar `lib/hooks/index.ts`) y filtradas las `citas` en `useMemo` por `activeBranchId` cuando coincide con una sede activa.

7. **Actualización y ampliación de pruebas:**
   - [agendas.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/agendas.test.tsx): actualizadas aserciones negativas de `"Próximamente"` y `"Filtrado por profesional en desarrollo"`; añadidas pruebas de `role="button"`, `tabindex="0"` y `onKeyDown` (`Enter`/`" "`) en `AgendaCronogramaRow`, `AgendaWeekCita` y `AgendaMonthCell`, y de sincronización de `useAgendaUi` con `agendur_selected_sucursal_id` / `agendur:branch-change`.
   - [personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx): añadidas pruebas de `"Editar horario"` en `render("owner", "horarios")` vs `"receptionist"`, `openEditarModal` y botón `"Ver horarios"`, cierre por backdrop en `PersonalRolesModal` y sincronización asíncrona de `sucursalId` con `defaultSucursalId` en `useModalColaboradorCreate`.
   - [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx): añadido soporte en `renderWithClient` para `["negocio", "citas", undefined]` y pruebas de `DashboardWelcomeCard` sin `negocioSlug`, filtrado de `DashboardPage` por `agendur_selected_sucursal_id` y actualización reactiva de `useSelectedBranchId`.

## 2. Archivos asignados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite (`REGLAS_FRONTEND.md §1`) |
|---|---|---:|---|
| [AgendaCronogramaRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaCronogramaRow.tsx) | Modificado | 103 | `<= 150` |
| [AgendaWeekCita.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaWeekCita.tsx) | Modificado | 66 | `<= 150` |
| [AgendaMonthCell.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonthCell.tsx) | Modificado | 79 | `<= 150` |
| [AgendaFilters.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaFilters.tsx) | Modificado | 70 | `<= 150` |
| [AgendaViewTabs.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaViewTabs.tsx) | Modificado | 35 | `<= 150` |
| [AgendaMonth.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonth.tsx) | Modificado | 64 | `<= 150` |
| [use-modal-colaborador-create.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-create.ts) | Modificado | 81 | `<= 100` |
| [use-personal-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-actions.ts) | Modificado | 56 | `<= 100` |
| [use-shell-branch.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-branch.ts) | Modificado | 80 | `<= 100` |
| [use-agenda-ui.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-agenda-ui.ts) | Modificado | 67 | `<= 100` |
| [PersonalRolesModal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalRolesModal.tsx) | Modificado | 121 | `<= 150` |
| [PersonalColaboradorActions.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalColaboradorActions.tsx) | Modificado | 89 | `<= 150` |
| [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx) | Modificado | 107 | `<= 150` |
| [DashboardWelcomeCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx) | Modificado | 81 | `<= 150` |
| [PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx) | Modificado | 59 | `<= 150` |
| [dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx) | Modificado | 91 | `<= 100` |
| [agendas.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/agendas.test.tsx) | Modificado | 461 | Test |
| [personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx) | Modificado | 790 | Test |
| [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx) | Modificado | 541 | Test |
| [ejecucion_planC_T5.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planC_T5.md) | Creado | — | Nota de ejecución |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/agendas.test.tsx tests/personal.test.tsx tests/dashboard-views.test.tsx tests/pagos.test.tsx tests/extended-views.test.tsx`:
   - **69 pass, 0 fail, 392 expect() calls** en 5 archivos (`1167.00ms`).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/shell-navigation.test.tsx tests/cita-detail-drawer.test.tsx tests/critical-hooks.test.tsx`:
   - **37 pass, 0 fail, 362 expect() calls** en 3 archivos vinculados (`2.34s`).
3. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit`:
   - **exit 0 (`0` errores TypeScript)**.
4. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx eslint --max-warnings=0 components/negocio/agendas/ components/negocio/personal/ components/negocio/dashboard/DashboardWelcomeCard.tsx components/negocio/pagos/PagosHeaderBanner.tsx "app/(negocio)/personal/PersonalView.tsx" "app/(negocio)/dashboard/page.tsx" lib/hooks/use-modal-colaborador-create.ts lib/hooks/use-personal-actions.ts lib/hooks/use-shell-branch.ts lib/hooks/use-agenda-ui.ts tests/agendas.test.tsx tests/personal.test.tsx tests/dashboard-views.test.tsx`:
   - **exit 0 (`0` errores, `0` warnings)**.
5. `git diff --check`: **exit 0**; todos los archivos dentro de los límites `wc -l` de `REGLAS_FRONTEND.md §1`.

---
- `Busqué: AgendaCronogramaRow, AgendaWeekCita, AgendaMonthCell, AgendaFilters, AgendaViewTabs, AgendaMonth, PersonalRolesModal, PersonalColaboradorActions, DashboardWelcomeCard, PagosHeaderBanner, useShellBranch, useAgendaUi, useModalColaboradorCreate, usePersonalActions en apps/web`
- `Reutilicé: eventos agendur:branch-change y storage en use-shell-branch.ts, PersonalHorarios (prop onEditHorario), Button (components/ui/Button)`
- `Creé: auditoria/ejecucion_planC_T5.md — nota de ejecución de T5 del Plan C`
- `Líneas por archivo: dashboard/page.tsx: 91, PersonalView.tsx: 107, use-shell-branch.ts: 80, use-agenda-ui.ts: 67, use-modal-colaborador-create.ts: 81, use-personal-actions.ts: 56`
