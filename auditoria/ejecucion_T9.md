# Ejecución de Tarea `T9` (Lote 2) — `URG-10`, `URG-19`

- **Fecha:** 2026-11-19 (UTC 2026-11-20)
- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **Plan de referencia:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L456-L510)

---

## 1. Cambios Realizados

1. **`[MODIFY]` [citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts) (`177` líneas, `<= 250`):**
   - En `consultarCitasNegocio`: reemplazado el regex `/^\d{4}-\d{2}-\d{2}$/` por `isCalendarDate(fechaInicio)` e `isCalendarDate(fechaFin)` (de `@/lib/utils/business-date`) para rechazar fechas imposibles (p. ej. `2026-02-31`, `2026-99-99`) con HTTP `400 INVALID_DATE_FORMAT`.
   - En `actualizarEstadoCitaNegocio` (con helpers `parseNotasInternas`, `parsePatchCitaInput`, `validateEstadoTransition`, todos `<= 60` líneas):
     - Acepta `nuevoEstado` opcional y `notas` / `notas_internas` (`string` de hasta `2000` caracteres tras `.trim()`, o `null`), exigiendo que venga al menos uno (`400 MISSING_UPDATE_FIELDS` si faltan ambos; `400 INVALID_NOTES` si excede 2000 o no es texto/`null`).
     - Consulta `select("id, estado")` de la cita existente (`404 CITA_NOT_FOUND` si no existe o no pertenece al negocio).
     - Valida máquina de transiciones cuando viene `nuevoEstado`: `"pendiente_pago"` → `"confirmada"` | `"cancelada"`; `"confirmada"` → `"completada"` | `"cancelada"` | `"no_asistio"`; estados terminales (`"completada"`, `"cancelada"`, `"no_asistio"`) rechazan cambios con `409 INVALID_STATE_TRANSITION` (`"No se puede cambiar el estado de una cita finalizada o cancelada."`).
     - Actualiza `estado` (si aplica) y `notas_internas` (si `notasInternas !== undefined`), traduciendo conflicto de exclusión GiST `updateError?.code === "23P01"` a `409 SLOT_UNAVAILABLE`.

2. **`[MODIFY]` [use-cita-drawer-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-drawer-state.ts) (`90` líneas, `<= 100`):**
   - Reemplazado el import barrel `@/lib/hooks` por imports relativos `./use-negocio-citas` y `./use-confirm-dialog`.
   - Inicializa `notas` desde `cita.notas_internas ?? ""` (en lugar de `cita.notas_cliente`) y sincroniza `activeCita` / `notas` mediante llaves de versión cuando cambia la cita o se reabre el drawer, manteniendo `currentCita = activeCita ?? cita`.
   - Captura `{ cita: updated }` al resolver `mutateAsync` tanto en `handleGuardarNotas` como en `handleUpdateEstado`, llamando `setActiveCita(updated)` y `onCitaUpdated?.(updated)` (además de agregar etiqueta de toast para `no_asistio`).

3. **`[MODIFY]` [CitaDetailDrawer.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/CitaDetailDrawer.tsx) (`144` líneas, `<= 150`) y [CitaDetailTicketSection.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/CitaDetailTicketSection.tsx) (`134` líneas, `<= 150`):**
   - `CitaDetailDrawer`: pasa `notasCliente={currentCita.notas_cliente}` a `CitaDetailTicketSection` y tipa `onCitaUpdated?: (cita: Cita) => void`.
   - Botonera de estado en `CitaDetailDrawer`: `"Confirmar cita"` solo en `"pendiente_pago"`; `"Marcar completada"` y botón secundario `"Marcar no asistió"` solo en `"confirmada"`; `"Cancelar cita"` solo en `"pendiente_pago"` o `"confirmada"`; oculta los botones de mutación en estados terminales (`"completada"`, `"cancelada"`, `"no_asistio"`).
   - `CitaDetailTicketSection`: muestra `notasCliente` en lectura como `"Nota del cliente"` cuando existe y añade `<label htmlFor="cita-notas-internas">` + `maxLength={2000}` al `<textarea>` de `"Notas Internas"`.

4. **`[MODIFY]` [use-agenda-ui.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-agenda-ui.ts) (`64` líneas, `<= 100`) y [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/agendas/page.tsx) (`99` líneas, `<= 100`):**
   - `useAgendaUi`: sincroniza `selectedDate` con `todayStr` cuando cambia `negocioTz` (p. ej. de `undefined` a la zona horaria real del negocio) siempre que el usuario no haya navegado manualmente (`setSelectedDate`, `handlePrev`, `handleNext`); `handleToday` restaura el seguimiento automático.
   - `agendas/page.tsx`: actualiza `ui.selectedCita` cuando `onCitaUpdated` recibe `updatedCita` y conserva el refetch de citas.

5. **`[MODIFY]` [special.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/schedules/special.ts) (`59` líneas, `<= 100`) y [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/horarios-especiales/route.ts) (`134` líneas, `<= 150`):**
   - `validDate` en `special.ts` delega en `isCalendarDate(value)` (validando `Date.parse` antes de `.toISOString()` para evitar `RangeError` `500` con fechas como `2026-99-99`).
   - `queryInput` en `horarios-especiales/route.ts` retorna `null` cuando el parámetro `fecha` está presente (`fecha !== null`) pero no cumple `validDate(fecha)`, respondiendo `400 Parámetros de horario inválidos.` en `GET`.

6. **`[MODIFY]` Tests de `T9`:**
   - [citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts): pruebas para fechas imposibles en `GET`, guardado de `notas`/`notas_internas` con y sin `nuevoEstado`, límites/validación de notas, matriz completa de transiciones válidas e inválidas (`409 INVALID_STATE_TRANSITION`) y traducción `23P01` → `409 SLOT_UNAVAILABLE`.
   - [cita-detail-drawer.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/cita-detail-drawer.test.tsx): verificación de `notas_internas` vs `notas_cliente`, botón `"Marcar no asistió"` en `confirmada`, ocultamiento de botones en estados terminales, actualización en vivo de `useCitaDrawerState` y sincronización de `selectedDate` con `negocioTz` en `useAgendaUi`.
   - [horarios-especiales.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/horarios-especiales.test.ts): verificación de `validDate` sin `RangeError` (`2026-99-99`, `2026-02-31`, `2025-02-29`) y respuestas `400` en `GET`, `PUT` y `DELETE /api/negocio/horarios-especiales`.

---

## 2. Conteo de Líneas (`wc -l`)

- `apps/web/components/negocio/modales/CitaDetailDrawer.tsx`: `144` líneas (`<= 150`)
- `apps/web/components/negocio/modales/CitaDetailTicketSection.tsx`: `134` líneas (`<= 150`)
- `apps/web/app/(negocio)/agendas/page.tsx`: `99` líneas (`<= 100`)
- `apps/web/lib/hooks/use-cita-drawer-state.ts`: `90` líneas (`<= 100`)
- `apps/web/lib/hooks/use-agenda-ui.ts`: `64` líneas (`<= 100`)
- `apps/web/lib/backend/reservas/citas-negocio.ts`: `177` líneas (`<= 250`)
- `apps/web/lib/schedules/special.ts`: `59` líneas (`<= 100`)
- `apps/web/app/api/negocio/horarios-especiales/route.ts`: `134` líneas (`<= 150`)

---

## 3. Salidas de Verificación (tras la última edición de código)

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/citas-api.test.ts tests/cita-detail-drawer.test.tsx tests/horarios-especiales.test.ts && bunx tsc --noEmit && bun run lint`:
   - Exit code: `0`.
   - `bun test` (3 archivos): `33 pass`, `0 fail`, `201 expect() calls`.
   - `bunx tsc --noEmit`: exit `0` (`0` errores).
   - `bun run lint` (`eslint`): exit `0`, `✖ 3 problems (0 errors, 3 warnings)` (`0` errores y `0` warnings en los archivos de `T9`; las 3 advertencias son preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`).
2. Regresión adicional ejecutada sobre el mismo estado final:
   - `bun test tests/citas-api.test.ts tests/cita-detail-drawer.test.tsx tests/horarios-especiales.test.ts tests/agendas.test.tsx tests/query-hooks.test.ts`: `57 pass`, `0 fail`, `310 expect() calls` (5 archivos).
   - `git diff --check -- <archivos T9>`: exit `0`.
