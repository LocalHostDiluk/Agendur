# Ejecución de Tarea `T14` (Lote 3)

- **IDs de auditoría resueltos:** `URG-07`, `URG-26`
- **Especificación fuente:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L677-L710)

## 1. Cambios implementados

1. **Unificación de configuración Playwright (`URG-07.1`):**
   - Se eliminó [e2e/playwright-existing.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/playwright-existing.config.ts).
   - En [playwright.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/playwright.config.ts#L1-L23), se parametrizó `baseURL` mediante `PLAYWRIGHT_BASE_URL` (default `"http://127.0.0.1:3107"`), `channel` opcional mediante `PLAYWRIGHT_CHANNEL` (sin forzar `"chrome"` fijo para compatibilidad con el Chromium estándar de Playwright), `reuseExistingServer: !process.env.CI` y omisión de `webServer` cuando se especifica `PLAYWRIGHT_BASE_URL` contra un servidor ya activo.
2. **Reparación de `e2e/booking.pw.ts` y refuerzo de `e2e/booking-branches.pw.ts` (`URG-07.2`):**
   - Tras inspeccionar [BookingPortal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingPortal.tsx), [BookingStepFecha.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepFecha.tsx), [BookingStepServicio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepServicio.tsx), [BookingStepHora.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepHora.tsx), [BookingStepDatos.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepDatos.tsx), [BookingConsentFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingConsentFields.tsx), [use-booking-wizard.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-booking-wizard.ts) y [proxy.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/proxy.ts), se actualizó [booking.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking.pw.ts#L18-L230):
     - Intercepción en `page.route` para navegación de documento a `/onboarding` y `/dashboard` cuando el servidor sin sesión Supabase viva responde `3xx` hacia `/login`, manteniendo el flujo real si el servidor devuelve `200`, y respondiendo mocks `GET` para `/api/negocio/{servicios,suscripcion,citas}`.
     - Ejecución del wizard de única sucursal (`branch-1` preseleccionada en `#reserva-sucursal-hidden`) en el orden real de pasos (`#paso-fecha` → `#paso-servicio` → `#paso-hora` → `#paso-datos`), avanzando cada paso con el botón `"Continuar"` de cada contenedor, seleccionando `#reserva-servicio-service-1`, `#selector-profesional-visible` (`"pro-1"`), slot `"10:00"` y llenando `#reserva-nombre`, `#reserva-apellido`, `#reserva-email`, `#reserva-privacidad` y `#reserva-cancelacion` (evitando `getByLabel("Nombre", { exact: true })` frente a `"Nombre *"`).
     - Verificación de recuperación tras `409 SLOT_UNAVAILABLE`: `onSlotConflict` recarga `/api/cliente/disponibilidad` (`["10:30"]`) y vuelve a `#paso-hora` (`#reserva-datos-error` conserva `"Ese horario acaba de ocuparse. Por favor elige otro horario disponible."` en el DOM mientras `#paso-datos` pasa a `display: none`), seleccionando luego `"10:30"` y confirmando hasta `"Reserva registrada"`.
   - En [booking-branches.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking-branches.pw.ts#L56-L77), se añadieron aserciones de visibilidad sobre `#paso-fecha`, `#paso-sucursal` ausente en sede única y estado `[aria-current="step"]` tras avanzar de sucursal a fecha.
3. **Parametrización de `scripts/verify-wave3-remote.ts` (`URG-26`):**
   - En [verify-wave3-remote.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L6-L10), se eliminó el literal `"dolpnpuycjfppflcqexe"` y se parametrizó `project` desde `process.env.WAVE3_REMOTE_PROJECT?.trim() || ""` con `assert.ok(project, ...)` y `assert.ok(url, ...)`.
   - Se reemplazaron las 3 llamadas a `console.log` ([línea 313](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L313), [línea 414](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L414) y [línea 420](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L420)) por `process.stdout.write`.
4. **Correcciones de Ronda 2 (revisión independiente contra `T1`–`T13`):**
   - En [booking.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking.pw.ts#L216), se alineó la aserción de `#reserva-datos-error` con `SLOT_CONFLICT_MSG` de [use-booking-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-booking-form.ts#L10) (`"Ese horario acaba de ocuparse. Por favor elige otro horario disponible."`); el resto de [booking.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking.pw.ts) y [booking-branches.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking-branches.pw.ts) se verificó sin desfases adicionales de copy ni selectores frente al wizard y `/register`.
   - En [verify-wave3-remote.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L284-L307) (`WAVE3_BROWSER=1`):
     - Se alineó el copy de acceso denegado en [línea 299](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L299) con [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx#L77) (`"No tienes permiso para consultar el directorio del personal."`).
     - Se actualizaron los selectores desfasados de `/personal` y su modal: `table tbody tr` en lugar de `article` ([línea 301](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L301), acorde con [PersonalDirectorio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalDirectorio.tsx#L36-L71)), `"Rol en el Negocio"` + `"Administrador"` en lugar de `"Rol del colaborador"` / `"manager"` ([línea 305](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L305), acorde con [ModalNuevoColaborador.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevoColaborador.tsx#L63) y [modal-colaborador-constants.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/modal-colaborador-constants.ts#L16-L21)), `getByRole("dialog", { name: "Registrar Colaborador" }).locator("form")` ([línea 306](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L306)) y `channel` opcional vía `PLAYWRIGHT_CHANNEL` ([líneas 286-287](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L286-L287)).

## 2. Archivos tocados y conteo de líneas

| Archivo | Estado | Líneas (`wc -l`) |
|---|---|---|
| [apps/web/playwright.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/playwright.config.ts) | Modificado | 23 |
| [apps/web/e2e/playwright-existing.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/playwright-existing.config.ts) | Eliminado | — |
| [apps/web/e2e/booking.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking.pw.ts) | Modificado | 230 |
| [apps/web/e2e/booking-branches.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking-branches.pw.ts) | Modificado | 77 |
| [apps/web/scripts/verify-wave3-remote.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts) | Modificado | 420 |
| [auditoria/ejecucion_T14.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_T14.md) | Actualizado (Ronda 2) | — |

## 3. Verificaciones ejecutadas tras la última edición

1. **TypeScript, ESLint y Git whitespace:**
   - Comandos: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit && bun run lint` y `cd /home/localhostdiluk/Escritorio/Agendur && git diff --check`
   - Resultado esperado/verificado en Ronda 2: `tsc --noEmit` sin errores (`exit 0`), `eslint` con `0 errors, 3 warnings` (preexistentes fuera de T14: `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts`, `tests/dashboard-visual-alignment.test.tsx`) y `git diff --check` limpio (`exit 0`).
2. **Eliminación y limpieza estática:**
   - `test ! -e e2e/playwright-existing.config.ts && echo "DELETED_OK"` → `DELETED_OK`.
   - `grep -n "console\.log" scripts/verify-wave3-remote.ts` → `0` coincidencias (`ZERO_CONSOLE_LOG`).
   - `grep -n "dolpnpuycjfppflcqexe" scripts/verify-wave3-remote.ts` → `0` coincidencias (`ZERO_HARDCODED_PROJECT`).
3. **Alcance no ejecutado en este entorno:**
   - No se ejecutó `playwright test` con navegador real ni `scripts/verify-wave3-remote.ts` contra Supabase remoto por ausencia de binarios de navegador y credenciales remotas en el sandbox local (documentado para staging).
