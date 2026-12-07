# Ejecución de Tarea `T8` — Plan A (Lote 2)

- **IDs de auditoría resueltos:** `INC-15` (edición y estado `activa` de sucursales y servicios), `INC-03` (horario semanal de sucursal en `/sucursales`)
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L414-L461)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md), [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios implementados

1. **Backend `PATCH /api/negocio/sucursales` (`INC-15`):**
   - [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts#L126-L248): generalizada `validateSucursalInput(body, partial)` para validar campos parciales o completos sin duplicar lógica, y agregada `actualizarSucursal(access, body)` que:
     - Verifica `id` no vacío y alcance de sucursal (`access.sucursalIds` / `access.sucursalId`) más pertenencia a `access.negocioId` (`404` si no existe o queda fuera de alcance).
     - Permite actualizar parcialmente `nombre`, `direccion`, `ciudad`, `telefono`, `estado_provincia`, `codigo_postal`, `zona_horaria` y `activa` (booleano).
     - Impide desactivar la sede matriz (`existing.es_matriz && updates.activa === false`) con `409` y `code: "CANNOT_DEACTIVATE_MAIN_BRANCH"`.
     - Al reactivar (`!existing.activa && updates.activa === true`), exige `await assertActiveSubscription(access.negocioId)` y valida cuota `usage.sucursales_disponibles > 0` (`409 LIMIT_EXCEEDED` si no hay cupo).
   - [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/sucursales/route.ts#L45-L60): exportado handler `PATCH(request: NextRequest)` protegido con `requireNegocioAccess("branches:write")` invocando `actualizarSucursal(access, body)` y retornando `apiSuccess(result)`.

2. **Hooks de formulario y mutaciones (`INC-15`, `INC-03`):**
   - [use-sucursales-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-sucursales-mutations.ts#L16-L91): agregados estado `updatingBranchId` y acción `handleToggleSucursalActiva(suc)` que envía `PATCH /api/negocio/sucursales` con `{ id: suc.id, activa: !suc.activa }`, invalida `["negocio", "sucursales"]` y dispara `refetchSucursales()`.
   - [use-modal-sucursal-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-sucursal-form.ts#L25-L99): agregada prop opcional `sucursalToEdit?: Sucursal | null`, precarga de campos y lectura de horario semanal con `useBranchWeeklySchedule(sucursalToEdit?.id)` (de `./use-negocio-horarios` con imports relativos). En edición, `handleSubmit` ejecuta `PATCH /api/negocio/sucursales`, invalida `["negocio", "sucursales"]` y guarda el horario semanal mediante `saveSchedule.mutateAsync({ sucursalId: sucursalToEdit.id, horarios })` (`PUT /api/negocio/sucursales/horarios`).
   - [use-modal-servicio-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-servicio-form.ts#L31-L90): agregada prop opcional `servicioToEdit?: Servicio | null` con precarga de `nombre`, `descripcion`, `duracion_minutos`, `buffer_minutos` y `precio`, e invocación a `updateServicio.mutateAsync({ id: servicioToEdit.id, ... })` al enviar en modo edición.

3. **UI de `/sucursales` y modales de edición (`INC-15`, `INC-03`):**
   - [SucursalesBranchRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchRow.tsx) y [SucursalesBranchCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchCard.tsx): bajo `canWrite` (`branches:write`), añadidos botón `"Editar"` (`aria-label="Editar sucursal ${suc.nombre}"`) y botón `"Pausar"`/`"Activar"` (deshabilitado cuando `suc.es_matriz` es `true`) junto a `"Eliminar"`.
   - [SucursalesBranchList.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchList.tsx): propagados `updatingBranchId`, `onEdit` y `onToggleActiva` a tabla y cards móviles (eliminando tarjeta móvil duplicada y delegando `canWrite={canWriteBranches}` a `SucursalesBranchCard`).
   - [SucursalesServiceRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceRow.tsx) y [SucursalesServiceCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCard.tsx): bajo `canWrite` (`services:write`), añadido botón `"Editar"` (`aria-label="Editar servicio ${s.nombre}"`) junto a `"Pausar"`/`"Activar"` y `"Eliminar"`.
   - [SucursalesServiceCatalog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCatalog.tsx): propagado `onEdit` y `canWrite={canWriteServices}` hacia `SucursalesServiceRow` y `SucursalesServiceCard`.
   - [ModalNuevaSucursal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevaSucursal.tsx): añadida prop `sucursalToEdit`, título dinámico `"Editar Sucursal"` / `"Nueva Sucursal"` y sección `"Horario Semanal de la Sucursal"` (días L–D y selectores Apertura/Cierre) visible en modo edición.
   - [ModalNuevoServicio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevoServicio.tsx): añadida prop `servicioToEdit` y título dinámico `"Editar Servicio"` / `"Nuevo Servicio"`.
   - [SucursalesModals.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesModals.tsx) y [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/sucursales/page.tsx): gestionados `sucursalToEdit` y `servicioToEdit` y conectados con listas, acciones y modales.

4. **Pruebas unitarias (`sucursales-servicios.test.tsx`):**
   - [sucursales-servicios.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sucursales-servicios.test.tsx#L300-L649): agregadas pruebas de botones de edición y pausar/activar en sucursales y servicios con ocultamiento RBAC (incluyendo `SucursalesBranchCard` y `SucursalesServiceCard`), render de `ModalNuevaSucursal` y `ModalNuevoServicio` en edición con horario semanal precargado, flujo de los 3 hooks y contrato completo de `PATCH /api/negocio/sucursales` (`403`, `404` sede ajena/fuera de alcance, `409 CANNOT_DEACTIVATE_MAIN_BRANCH`, `409 LIMIT_EXCEEDED`, `400` y `200`).

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---:|---|
| [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/sucursales/route.ts) | Modificado | 80 | `<= 150` |
| [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts) | Modificado | 248 | `<= 250` |
| [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/sucursales/page.tsx) | Modificado | 81 | `<= 100` |
| [use-modal-sucursal-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-sucursal-form.ts) | Modificado | 99 | `<= 100` |
| [use-modal-servicio-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-servicio-form.ts) | Modificado | 90 | `<= 100` |
| [use-sucursales-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-sucursales-mutations.ts) | Modificado | 91 | `<= 100` |
| [SucursalesBranchList.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchList.tsx) | Modificado | 112 | `<= 150` |
| [SucursalesBranchRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchRow.tsx) | Modificado | 119 | `<= 150` |
| [SucursalesBranchCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchCard.tsx) | Modificado | 112 | `<= 150` |
| [SucursalesServiceCatalog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCatalog.tsx) | Modificado | 107 | `<= 150` |
| [SucursalesServiceRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceRow.tsx) | Modificado | 90 | `<= 150` |
| [SucursalesServiceCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCard.tsx) | Modificado | 87 | `<= 150` |
| [SucursalesModals.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesModals.tsx) | Modificado | 47 | `<= 150` |
| [ModalNuevaSucursal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevaSucursal.tsx) | Modificado | 138 | `<= 150` |
| [ModalNuevoServicio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevoServicio.tsx) | Modificado | 86 | `<= 150` |
| [sucursales-servicios.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sucursales-servicios.test.tsx) | Modificado | 649 | — |
| [ejecucion_planA_T8.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T8.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/sucursales-servicios.test.tsx tests/operaciones-bajas.test.ts tests/modales-negocio.test.tsx && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **27 pass, 0 fail, 260 expect() calls** en 3 archivos (`sucursales-servicios.test.tsx`, `operaciones-bajas.test.ts`, `modales-negocio.test.tsx`).
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`; `0` errores y `0` warnings en los 16 archivos de `T8`, verificado además directamente con `bunx eslint`).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/sucursales-servicios.test.tsx tests/operaciones-bajas.test.ts tests/modales-negocio.test.tsx tests/reservas.test.ts tests/payments.test.ts`:
   - `bun test`: **81 pass, 0 fail, 496 expect() calls** en 5 archivos.
3. `wc -l` de todos los archivos tocados y de `components/negocio/sucursales/*.tsx`: todos dentro de los límites establecidos.
4. `git diff --check` sobre los 16 archivos de `T8`: **exit 0**.

---
- `Busqué: validateSucursalInput, actualizarSucursal, ModalNuevaSucursal, ModalNuevoServicio, useModalSucursalForm, useModalServicioForm, useSucursalesMutations, SucursalesModals, useBranchWeeklySchedule en apps/web`
- `Reutilicé: lib/hooks/use-negocio-horarios.ts, lib/hooks/use-negocio-mutations.ts, lib/utils/modal-colaborador-constants.ts, lib/utils/sucursales-formatters.ts, lib/query/api-client.ts, components/ui/Button.tsx`
- `Creé: auditoria/ejecucion_planA_T8.md — nota de ejecución de T8`
- `Líneas por archivo: route.ts: 80, servicio.ts: 248, page.tsx: 81, use-modal-sucursal-form.ts: 99, use-modal-servicio-form.ts: 90, use-sucursales-mutations.ts: 91, SucursalesBranchList.tsx: 112, SucursalesBranchRow.tsx: 119, SucursalesBranchCard.tsx: 112, SucursalesServiceCatalog.tsx: 107, SucursalesServiceRow.tsx: 90, SucursalesServiceCard.tsx: 87, SucursalesModals.tsx: 47, ModalNuevaSucursal.tsx: 138, ModalNuevoServicio.tsx: 86`
