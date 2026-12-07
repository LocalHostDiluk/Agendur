# Ejecución de Tarea `T13` — Plan A (Lote 3)

- **ID de auditoría resuelto:** `INC-14`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L607-L637)
- **Alcance estricto:** Se crearon únicamente [critical-hooks.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/critical-hooks.test.tsx) y esta nota de ejecución, sin modificar hooks, componentes ni otros archivos de test.

## 1. Arquitectura de aislamiento y harness DOM

- Se verificó en [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json) y `node_modules` que `happy-dom` no está instalado, por lo que se implementó el harness DOM mínimo aislado `withMinimalDom` (siguiendo el patrón de [configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx) y [booking-portal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/booking-portal.test.tsx)) montando hooks reales con `QueryClientProvider` + `AppRouterContext.Provider` + `createRoot` + `act`.
- En el bloque `try / finally` de `withMinimalDom` se guardan y restauran todas las propiedades globales tocadas en `globalThis`: `document`, `window`, `fetch`, `localStorage`, `navigator`, `HTMLElement`, `HTMLIFrameElement`, `location`, `matchMedia`, `IS_REACT_ACT_ENVIRONMENT`, `setTimeout`, `clearTimeout`, `setInterval` y `clearInterval`; además se rastrean **todos** los timers (`0 ms`, `< 500 ms` y `>= 500 ms`), se drenan macrotareas (`25 ms`) mientras `window` sigue activo y se cancelan los handles pendientes antes de restaurar `globalThis`.
- En `mountHook` (`unmount`), se ejecuta `await client.cancelQueries()`, se drena el tick y se desmonta la raíz React dentro de `act` (`root.unmount()`), se vuelven a cancelar queries y limpiar `client.clear()`, y se drena un periodo de `25 ms` en `act` antes de restaurar los `spyOn` (`routerSpy`, `notify`, `invalidateQueries`, `supabaseClient.createClient`), evitando completamente `mock.module` global para no contaminar otros archivos de test.

## 2. Cobertura directa de los 7 hooks críticos (`INC-14`)

1. **`useBookingWizard`** ([use-booking-wizard.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-booking-wizard.ts)) — 3 tests:
   - Paso inicial `"fecha"` cuando `isMultiBranch === false` (4 pasos) y `"sucursal"` cuando `isMultiBranch === true` (5 pasos).
   - Transiciones `handleNextStep`, `handlePrevStep`, `handleGoToStep` (bloqueo con `canAdvance === false`, avance hasta `"datos"`, retroceso libre y rechazo de saltos hacia adelante).
   - No-op en selección repetida y reseteo automático de `servicioId` y `hora` + `notice === "Actualizamos los horarios disponibles."` al cambiar de sucursal (`handleSelectSucursal`) o fecha (`handleSelectFecha`).

2. **`useBookingForm`** ([use-booking-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-booking-form.ts)) — 2 tests:
   - Validación de `isDatosValid` según `email_cliente_requerido`, `telefono_cliente_requerido`, `privacidad`, `politica_cancelacion` y normalización de teléfono (rechazando puntuación vacía).
   - Selección de profesional vía `disponiblesPorHora`, normalización E.164 (`+52 (55) 1234-5678` → `+525512345678`), inclusión condicional de `notasCliente`, fallback automático ante HTTP `409`, disparo de `onSlotConflict` cuando se agotan candidatos o `disponiblesPorHora[hora]` queda vacío, corte inmediato en error `500` y guardas de contexto incompleto / sin personal disponible.

3. **`useCitaManualForm`** ([use-cita-manual-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-manual-form.ts)) — 2 tests:
   - Inicialización de `sucursalId` (prioridad a matriz activa), `servicioId` activo, `profesionales` elegibles (filtrando inactivos y otras sedes), `fecha` en `negocio.zona_horaria` (`America/Monterrey` con `FixedDate` restaurado en `finally`), slots de disponibilidad, cierre con tecla `Escape` y restauración de `document.body.style.overflow`.
   - Bloqueo con `notify.warning` cuando falta profesional o campos requeridos del cliente, preservación del formulario ante error `409`, y envío exitoso a `POST /api/negocio/citas` sin usar jamás el UUID nulo `"00000000-0000-0000-0000-000000000000"`, invalidando `["negocio", "citas"]` y `["cliente", "disponibilidad"]`.

4. **`useConfiguracionForm`** ([use-configuracion-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-form.ts)) — 2 tests:
   - Sincronización inicial con `?tab=plan` → `"suscripcion"` y aislamiento completo de plantillas por tipo (`recordatorio`, `confirmacion`, `cancelacion`) y canal (`whatsapp`, `sms`), incluyendo `insertVariable`.
   - Validación `isFormValid` / `hasContactMethod` (bloqueando `PUT` si el nombre está vacío o faltan ambos medios de contacto) y envío de payload limpio a `PUT /api/negocio/configuracion` invalidando `["negocio", "configuracion"]` y `["auth", "me"]`, más manejo de error `500`.

5. **`usePersonalMutations`** ([use-personal-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-mutations.ts)) — 2 tests:
   - `handleToggleActivo` integrado con `useConfirmDialog` y `useUpdateProfesional`: confirmación Nivel 1 al desactivar, cancelación segura sin `PATCH`, rechazo `403` del servidor manteniendo intacto `colaboradoresLocales`, actualización exitosa `200` y reactivación directa sin modal.
   - `handleEliminarColaborador` integrado con `useConfirmDialog` (Nivel 2, `type: "eliminar_personal"`, `verificationText`) y `useDeleteProfesional`: ante rechazos `403`, `409` y `500` **no** remueve ni muta `colaboradoresLocales`; ante `200` ejecuta `DELETE /api/negocio/profesionales?id=...` y remueve al colaborador.

6. **`useLoginForm`** ([use-login-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts)) — 2 tests:
   - Detección de `?error=auth-code-error` al montar, validación inline de `emailError` y `passwordError` antes de llamar `fetch`, limpieza al editar, manejo de `401` en `POST /api/auth/login` sin navegar y redirección `router.push("/dashboard")` + `router.refresh()` en `200`.
   - Flujo `handleForgotPassword` con correo inválido (`notify.warning`), correo válido (`resetPasswordForEmail` con `${origin}/api/auth/callback?next=/configuracion`) y fallback seguro cuando `createClient()` lanza error.

7. **`useOnboardingForm`** ([use-onboarding-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-onboarding-form.ts)) — 2 tests:
   - Redirección automática `router.replace("/login")` cuando `useAuthMe` responde HTTP `401` (`ApiClientError`).
   - Secuencia completa de `save` (`PUT /api/auth/profile` → `PUT /api/negocio/configuracion` → `POST /api/negocio/sucursales` con `primeraSucursal: true`), corte ante fallo `500` intermedio, manejo de `409 FIRST_BRANCH_EXISTS` invalidando `["negocio", "sucursales"]` sin navegar, invalidación de cachés y `router.replace("/dashboard")` en éxito, y bloqueo cuando ya existe una sucursal.

## 3. Archivos creados y conteo de líneas

| Archivo | Estado | Líneas (`wc -l`) |
|---|---|---|
| [apps/web/tests/critical-hooks.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/critical-hooks.test.tsx) | Actualizado (Ronda 2) | `1892` |
| [auditoria/ejecucion_planA_T13.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T13.md) | Actualizado (Ronda 2) | — |

## 4. Verificaciones ejecutadas tras la última edición de código

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/critical-hooks.test.tsx`:
   - **15 pass, 0 fail, 189 expect() calls** (`[2.63s]`).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/critical-hooks.test.tsx tests/pagos.test.tsx`:
   - **21 pass, 0 fail, 218 expect() calls** (`[1437.00ms]`).
3. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/critical-hooks.test.tsx tests/configuracion.test.tsx tests/pagos.test.tsx`:
   - **38 pass, 0 fail, 331 expect() calls** (`[1.88s]`).
4. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/critical-hooks.test.tsx tests/sucursales-servicios.test.tsx tests/configuracion.test.tsx tests/pagos.test.tsx`:
   - **54 pass, 0 fail, 453 expect() calls** (`[4.06s]`).
5. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/login-ui.test.tsx tests/critical-hooks.test.tsx`:
   - **20 pass, 0 fail, 227 expect() calls** (`[3.00s]`).
6. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit`:
   - **exit 0** (`0` errores de TypeScript).
7. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun run lint`:
   - **exit 0** (`0 errors, 3 warnings` en archivos preexistentes; **0 errors y 0 warnings** en `tests/critical-hooks.test.tsx`, confirmado con `bunx eslint tests/critical-hooks.test.tsx`).

## 5. Ajuste de Ronda 2 (Corrección de fuga asíncrona de timers y `notifyManager`)

- **Hallazgo atendido:** En [revision_plan_a_ronda1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_a_ronda1.md#L141-L147), `withMinimalDom` solo capturaba timers `>= 500 ms` y `mountHook.unmount()` no drenaba macrotareas (`setTimeout(..., 0)` de `@tanstack/query-core` `notifyManager`), permitiendo que callbacks de `useSyncExternalStore` (`startUpdateTimerByLane` → `resolveEventTimeStamp`) accedieran a `window.event` después de restaurar/borrar `globalThis.window`.
- **Corrección aplicada en [critical-hooks.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/critical-hooks.test.tsx#L199-L390):**
  1. **`withMinimalDom` (`L199-L288`):** Se guardan/restauran `setTimeout`, `clearTimeout`, `setInterval` y `clearInterval`; se rastrean **todos** los `setTimeout` (`0 ms`, `< 500 ms` y `>= 500 ms`) y `setInterval` en `pendingTimeouts`/`pendingIntervals` (limpiándolos al ejecutarse o cancelarse); y en `finally`, antes de limpiar todos los handles pendientes y restaurar `globalThis` (`window`/`document`/`fetch`), se drena la cola de macrotareas mediante `await new Promise<void>((resolve) => originalSetTimeout(resolve, 25))`.
  2. **`mountHook` (`L353-L390`):** En `unmount()` se cancelan queries (`await client.cancelQueries()`), se drena el tick inicial y se desmonta dentro de `act` (`root.unmount()`), se vuelven a cancelar queries y limpiar cachés (`client.clear()`), y se drena un periodo de `25 ms` dentro de `act` mientras `globalThis.window` sigue activo antes de restaurar `routerSpy`; también se protege el fallo durante el montaje inicial desmontando `root` y limpiando `client`.
