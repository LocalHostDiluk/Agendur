# Ejecución de Tarea `T9` — Plan A (Lote 2)

- **IDs de auditoría resueltos:** `INC-07`, `INC-13` (punto 4: scoping RBAC para `receptionist` y `professional` en `citas-api.test.ts`)
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L464-L508)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios implementados

1. **Endpoint autenticado `POST /api/negocio/citas` y operación `crearCitaManualNegocio` (`INC-07`):**
   - [apps/web/lib/backend/reservas/citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts):
     - Extraído `assertBranchScope(access, sucursalId)` (compartido por `consultarCitasNegocio` y `crearCitaManualNegocio`) para verificar `access.sucursalIds ?? (access.sucursalId ? [access.sucursalId] : null)` y devolver `403 BUSINESS_ACCESS_DENIED` si la sede solicitada está fuera del alcance.
     - Actualizado `actualizarEstadoCitaNegocio` para aplicar filtro por `access.sucursalIds` (`.in`) además de `access.sucursalId` (`.eq`).
     - Añadido `parseCreateCitaInput(body)` validando objeto, campos requeridos (`sucursalId`, `servicioId`, `profesionalId`, `fecha`, `hora`, `clienteNombre`, `clienteApellido`), calendario (`isCalendarDate`), hora (`HH:MM` / `HH:MM:SS`), límites de longitud, correo y normalización de teléfono (`clientePhone ? \`+\${digits}\` : null` con formato válido de 8–15 dígitos), retornando `CrearReservaInput` con `aceptaPrivacidad: true` y `aceptaPoliticaCancelacion: true`.
     - Añadido `crearCitaManualNegocio(access, body)` que valida pertenencia de la sucursal a `access.negocioId` (`404 SUCURSAL_NOT_FOUND` si no existe, `403 BUSINESS_ACCESS_DENIED` si pertenece a otro negocio), invoca `crearReservaCita` de `./crear-reserva`, traduce errores `4xx` con su `status`/`code` (`400`, `409 SLOT_UNAVAILABLE`, etc.) mediante `apiError` y devuelve `{ cita }`.
   - [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts):
     - Exportado `POST(request: NextRequest | Request): Promise<NextResponse>` protegido por `getAuthenticatedNegocio("appointments:write")`, delegando a `crearCitaManualNegocio(access, body)` y respondiendo `apiSuccess(result, 201)`.

2. **Mutación `useCreateCitaManual` y helpers de cita manual (`INC-07`):**
   - [apps/web/lib/hooks/use-negocio-citas.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-citas.ts):
     - Añadidos `CreateCitaManualInput` y `useCreateCitaManual()` ejecutando `POST /api/negocio/citas` (`retry: false`) e invalidando `["negocio", "citas"]` y `["cliente", "disponibilidad"]` en `onSuccess`.
   - [apps/web/lib/utils/cita-manual-helpers.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/cita-manual-helpers.ts):
     - Actualizado `getTodayIsoDate(timeZone?: string | null)` usando `getBusinessToday(timeZone ?? undefined) || new Date().toISOString().split("T")[0]`.
     - Añadidos `normalizePhone`, `formatProfesionalOption`, `getEligibleProfesionales(profesionales, sucursalId, servicioId)` (activos de la sede que tengan asignado `servicioId` o con `serviciosIds` vacío/indefinido), `resolveSelectedId`, `resolveSelectedSlot` y `buildManualCitaPayload`.
     - Actualizado `resolveProfesionalId` para devolver `getEligibleProfesionales(...)[0]?.id || ""`, eliminando por completo `fallbackNegocioId` y el UUID nulo `"00000000-0000-0000-0000-000000000000"`.

3. **Hook `useCitaManualForm` y selectores reales en `ModalNuevaCitaManual` (`INC-07`):**
   - [apps/web/lib/hooks/use-cita-manual-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-manual-form.ts):
     - Imports relativos entre hooks (`./use-negocio-citas`, `./use-auth-me`, `./use-catalogo`, `./use-negocio-queries`, `./use-disponibilidad`).
     - Consulta profesionales con `useProfesionales({ sucursalId, activo: true })` (con fallback a `catalogoData?.data?.profesionales ?? []`), deriva `profesionales`, `profesionalId` y `fecha` con `auth?.negocio?.zona_horaria`.
     - Consulta `useDisponibilidad({ sucursalId, servicioId, fecha, profesionalId: profesionalId || undefined })`, derivando `horariosDisponibles = dispData?.horarios ?? FRANJAS_HORARIAS` y sincronizando `hora` con el primer slot disponible si la hora actual no figura en `horariosDisponibles`.
     - En `handleSubmit` (vía `buildManualCitaPayload`), exige `profesionalId` válido mostrando `notify.warning("Sin profesional disponible", "Selecciona un profesional con horario activo para este servicio.")` si falta y envía a `POST /api/negocio/citas` mediante `useCreateCitaManual()`.
   - [apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx) y [apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx):
     - Añadido `<select id="manual-profesional">` con profesionales elegibles (o `"Sin profesionales disponibles para este servicio"` cuando está vacío) y actualizado `<select id="manual-hora">` para renderizar `horariosDisponibles` reales (o `"Sin horarios disponibles"` si está vacío).

4. **Pruebas `POST /api/negocio/citas` y scoping RBAC en `citas-api.test.ts` (`INC-07`, `INC-13`):**
   - [apps/web/tests/citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts):
     - `MockQueryBuilder` ampliado con `.in()`, mock de `requireNegocioAccess` respetando `hasCapability`, mock de `sucursales` y `spyOn(crearReservaModule, "crearReservaCita")`.
     - Cobertura en `GET` y `PATCH /api/negocio/citas` para `receptionist` (filtro automático por `access.sucursalId`, `403` si solicita otra sede, `404` si la cita es de otra sede en `PATCH`) y `professional` (filtro automático por `profesionalId`/`profesionalIds` en `GET`, `403` en `PATCH`).
     - Cobertura completa para `POST /api/negocio/citas`: `201` para `owner` y `receptionist` verificando payload exacto hacia `crearReservaCita` (`aceptaPrivacidad: true`, `aceptaPoliticaCancelacion: true`, `clientePhone` normalizado), `401`, `403` (`professional` sin `appointments:write`, `receptionist`/multi-sede fuera de alcance, sucursal de otro negocio), `404` sucursal inexistente, `400` payload/fecha/hora/teléfono/email inválidos y `409 SLOT_UNAVAILABLE`.

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [apps/web/lib/backend/reservas/citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts) | Modificado | 245 | `<= 250` |
| [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts) | Modificado | 98 | `<= 150` |
| [apps/web/lib/hooks/use-negocio-citas.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-citas.ts) | Modificado | 89 | `<= 100` |
| [apps/web/lib/hooks/use-cita-manual-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-manual-form.ts) | Modificado | 92 | `<= 100` |
| [apps/web/lib/utils/cita-manual-helpers.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/cita-manual-helpers.ts) | Modificado | 94 | `<= 100` |
| [apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx) | Modificado | 136 | `<= 150` |
| [apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx) | Modificado | 145 | `<= 150` |
| [apps/web/tests/citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts) | Modificado | 960 | — |
| [auditoria/ejecucion_planA_T9.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T9.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/citas-api.test.ts tests/agendas.test.tsx tests/modales-negocio.test.tsx && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **44 pass, 0 fail, 293 expect() calls**.
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` en archivos preexistentes ajenos a `T9`).
2. `bunx eslint` focalizado sobre los 8 archivos de `T9` + `bun test tests/reservas.test.ts tests/query-hooks.test.ts tests/citas-api.test.ts`:
   - `eslint`: **exit 0** (`0 errors, 0 warnings`).
   - `bun test`: **63 pass, 0 fail, 258 expect() calls**.
3. `grep -rn "00000000-0000-0000-0000-000000000000" apps/web/lib/`, `grep -rn "@/lib/hooks" apps/web/lib/hooks/` y `git diff --check` sobre los 8 archivos de `T9`: **0 coincidencias / exit 0**.

---
- `Busqué: citas-negocio, crearReservaCita, useProfesionales, useDisponibilidad, ModalNuevaCitaManual, ModalCitaManualScheduleFields y citas-api.test vía codegraph_explore y grep en apps/web/`
- `Reutilicé: crearReservaCita, CrearReservaInput, getBusinessToday, isCalendarDate, useProfesionales, useDisponibilidad, useCatalogo, useAuthMe, apiError, apiSuccess`
- `Creé: auditoria/ejecucion_planA_T9.md — nota de ejecución requerida para T9`
- `Líneas por archivo: citas-negocio.ts: 245, route.ts: 98, use-negocio-citas.ts: 89, use-cita-manual-form.ts: 92, cita-manual-helpers.ts: 94, ModalNuevaCitaManual.tsx: 136, ModalCitaManualScheduleFields.tsx: 145, citas-api.test.ts: 960`
