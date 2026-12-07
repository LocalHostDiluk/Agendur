# Ejecución de Tarea `T6` — Plan A (Lote 1)

- **IDs de auditoría resueltos:** `INC-03` (hooks de horarios semanales y UI en `/personal` y `ModalEditarColaborador`)
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L322-L354)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

## 1. Cambios implementados

1. **Hooks y tipos de horarios semanales ([use-negocio-horarios.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-horarios.ts#L1-L81)):**
   - Añadidos `BranchScheduleItem` (`{ dia_semana, hora_apertura, hora_cierre }`) y `ProfessionalScheduleItem` (`{ dia_semana, hora_inicio, hora_fin }`).
   - Implementados `useBranchWeeklySchedule(sucursalId?)` (`GET /api/negocio/sucursales/horarios?sucursalId=...`, `queryKey: ["negocio", "horarios-sucursal", sucursalId]`, `enabled: Boolean(sucursalId)`) y `useSaveBranchWeeklySchedule()` (`PUT /api/negocio/sucursales/horarios`, invalidando `["negocio", "horarios-sucursal", input.sucursalId]` y `["cliente", "disponibilidad"]`).
   - Implementados `useProfessionalWeeklySchedule(profesionalId?)` (`GET /api/negocio/profesionales/horarios?profesionalId=...`, `queryKey: ["negocio", "horarios-profesional", profesionalId]`, `enabled: Boolean(profesionalId)`) y `useSaveProfessionalWeeklySchedule()` (`PUT /api/negocio/profesionales/horarios`, invalidando `["negocio", "horarios-profesional", input.profesionalId]`, `["negocio", "profesionales"]`, `["cliente", "catalogo"]` y `["cliente", "disponibilidad"]`).
   - Conservados `SpecialSchedule`, `SaveSpecialScheduleInput`, `useSpecialSchedules`, `useSaveSpecialSchedule` y `useDeleteSpecialSchedule`.
2. **Edición de horario semanal en colaborador ([use-modal-colaborador-edit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-edit.ts#L1-L97) y [ModalEditarColaborador.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalEditarColaborador.tsx#L83-L87)):**
   - En `useModalColaboradorEdit` (imports relativos `./use-negocio-horarios` y `./use-negocio-mutations` sin ciclos hacia `@/lib/hooks`): inicialización de `diasLaborables`, `horaInicio` y `horaFin` desde `colaborador.horarios` (`dia_semana`, `hora_inicio.slice(0, 5)`, `hora_fin.slice(0, 5)`), con fallback a `dias_laborables`/`hora_inicio`/`hora_fin` o `[1, 2, 3, 4, 5, 6]`, `"09:00"` y `"18:00"`.
   - Expuestos `diasLaborables`, `toggleDia`, `horaInicio`, `setHoraInicio`, `horaFin`, `setHoraFin` e `isPending` combinado (`updateProfesional.isPending || saveSchedule.isPending`).
   - En `handleSubmit`: validación de días/intervalo (`horaInicio < horaFin`), persistencia de `updateProfesional.mutateAsync` y `saveSchedule.mutateAsync` con `buildUniformProfessionalSchedule(diasLaborables, horaInicio, horaFin)`, propagando los nuevos `horarios` a `onColaboradorActualizado`.
   - En `ModalEditarColaborador`: renderizado de `<ColaboradorModalHorarioField />` debajo de `<ColaboradorModalEstadoField />` y anillo `:focus-visible` en botón de cierre.
3. **Configuración semanal de sucursal y filas de horarios ([PersonalHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarios.tsx#L1-L146) y [PersonalHorarioRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarioRow.tsx#L1-L66)):**
   - En `PersonalHorarios`: cuando `canWrite` es `true` y `sucursales.length > 0`, se renderiza la sección `"Horario Semanal de Sucursal"` con selector de sede, chips L–D (`aria-pressed`), selectores de apertura/cierre y botón `"Guardar horario de sede"`, conectados a `useBranchWeeklySchedule` y `useSaveBranchWeeklySchedule` sin usar `setState` en `useEffect`. Cuando `canWrite` es `false` (`manager`, `receptionist`), no se muestra ningún control de guardado ni `"Guardar horario"`.
   - En `PersonalHorarioRow`: consulta `useProfessionalWeeklySchedule(colab.id)` con fallback a `colab.horarios` para mostrar el horario real consultado/almacenado, y muestra el botón `"Editar horario"` únicamente cuando `canWrite` es `true` y se recibe `onEditHorario`.
4. **Cobertura de pruebas ([personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx#L367-L607)):**
   - Conservada intacta la aserción RBAC existente (`ownerHtml` contiene `"Guardar horario"` vs `managerHtml`/`receptionistHtml`).
   - Añadidas 5 pruebas para `PersonalHorarios` (RBAC + caché de horario de sucursal), `PersonalHorarioRow` (horario consultado en caché + botón `"Editar horario"` según `canWrite`), `ModalEditarColaborador` (`Horario Laboral Semanal` con `colaborador.horarios` y defaults), los 4 hooks semanales de `use-negocio-horarios.ts` (endpoints, métodos e invalidaciones) y `useModalColaboradorEdit` (`PATCH` + `PUT` + propagación de `horarios`).

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [use-negocio-horarios.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-horarios.ts) | Modificado | 81 | `<= 100` |
| [use-modal-colaborador-edit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-edit.ts) | Modificado | 97 | `<= 100` |
| [PersonalHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarios.tsx) | Modificado | 146 | `<= 150` |
| [PersonalHorarioRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarioRow.tsx) | Modificado | 66 | `<= 150` |
| [ModalEditarColaborador.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalEditarColaborador.tsx) | Modificado | 117 | `<= 150` |
| [personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx) | Modificado | 607 | — |
| [ejecucion_planA_T6.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T6.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/personal.test.tsx tests/query-hooks.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **35 pass, 0 fail, 133 expect() calls** en 2 archivos (`tests/query-hooks.test.ts` y `tests/personal.test.tsx`).
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`; 0 errores y 0 warnings en archivos de `T6`).
2. `git diff --check` sobre los 6 archivos modificados: **exit 0** (sin conflictos ni espacios finales).
3. `wc -l`: `81`, `97`, `146`, `66`, `117` (todos dentro de `<= 100` / `<= 150` líneas).

---
- `Busqué: use-negocio-horarios, PersonalHorarios, PersonalHorarioRow, ModalEditarColaborador, use-modal-colaborador-edit, ColaboradorModalHorarioField via codegraph_explore y grep en apps/web`
- `Reutilicé: components/negocio/modales/ColaboradorModalHorarioField.tsx, lib/schedules/professional.ts (buildUniformProfessionalSchedule), lib/utils/modal-colaborador-constants.ts, components/ui/Button.tsx, lib/utils/toast.ts`
- `Creé: auditoria/ejecucion_planA_T6.md — porque no existía nota de cierre de T6`
- `Líneas por archivo: use-negocio-horarios.ts: 81, use-modal-colaborador-edit.ts: 97, PersonalHorarios.tsx: 146, PersonalHorarioRow.tsx: 66, ModalEditarColaborador.tsx: 117`
