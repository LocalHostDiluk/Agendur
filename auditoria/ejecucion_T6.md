# Nota de Ejecución — Tarea `T6` (Lote 2: `INC-03`, `URG-09`, `URG-18`, `URG-27`, `URG-29`)

## Resumen de Cambios

### 1. Desbloqueo `INC-03` y protección `URG-27` en Sucursales
- **`apps/web/lib/backend/sucursales/servicio.ts`** (`216` líneas `<= 250`):
  - En `createSucursal`, se añadió `ensureDefaultBranchSchedule()` inmediatamente después de insertar la sucursal: verifica `horarios_sucursal` y, si no existen filas, inserta el horario base de lunes a sábado (`dia_semana` `1..6`, `hora_apertura: "09:00"`, `hora_cierre: "18:00"`, `es_laborable: true`). Si falla la consulta o inserción, `rollbackCreatedSucursal()` elimina la sucursal recién creada (verificando el error de compensación) y lanza el error.
  - En `eliminarSucursal`, se propaga `findError` si falla la lectura, se bloquea la baja de la sucursal matriz con `409 CANNOT_DELETE_MAIN_BRANCH` (`"No puedes eliminar la sucursal matriz del negocio."`) y se traduce `delError.code === "23503"` a `409 BRANCH_IN_USE` (`"No se puede eliminar la sucursal porque tiene citas o personal asociado."`).
  - Se compactó `getSucursalesByNegocio` (conservando su contrato intacto) en lugar de retirarla físicamente para no romper la compilación (`bunx tsc --noEmit`) ni `tests/public-deactivation.test.ts` (fuera del alcance autorizado de `T6`), manteniendo el archivo en `216` líneas.

### 2. Horario al crear, atomicidad/compensación (`URG-09`) y validaciones/RBAC (`URG-18`) en Profesionales y Servicios
- **`apps/web/lib/backend/profesionales/asignar-servicios.ts`** (`122` líneas):
  - Se añadió `validateServiciosIds()` que exige arreglo de UUIDs válidos y verifica pertenencia completa al negocio (`(serviciosNegocio || []).length === uniqueIncomingIds.length`), devolviendo `400 INVALID_SERVICE_IDS` ante cualquier ID malformado o ajeno.
  - En `asignarServiciosProfesional()`, se leen las asignaciones previas antes de borrar en `profesional_servicios` y, si falla el `insert` de las nuevas, se restauran las previas (verificando error de restauración) antes de relanzar el error.
- **`apps/web/lib/backend/profesionales/crear-profesional.ts`** (`199` líneas):
  - `INC-03`: conserva `parsedHorarios` y, tras insertar el profesional, si `parsedHorarios && parsedHorarios.length > 0`, invoca `adminClient.rpc("replace_professional_schedule", { p_profesional_id, p_horarios })` para persistir el horario elegido (de lo contrario consulta el horario heredado en `horarios_profesional`).
  - `URG-09`: valida `serviciosIds` antes de insertar y, si falla `profesional_servicios.insert`, `replace_professional_schedule` o la lectura de horario, ejecuta `rollbackCreatedProfesional()` eliminando al profesional recién creado antes de lanzar el error.
  - `URG-18`: exporta `parseOptionalEmail()` (`<= 254` chars y `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) y `parseOptionalAvatarUrl()` (`<= 500` chars y prefijo `https://` o `/` no protocol-relative).
- **`apps/web/lib/backend/profesionales/actualizar-profesional.ts`** (`160` líneas):
  - Valida `email`, `avatar_url` y `serviciosIds` (formato UUID + pertenencia al negocio) **antes** de actualizar `profesionales`.
  - Traduce `updateError.code === "23503"` a `409 STAFF_HISTORY_SCOPE_LOCKED` y `23505` a `409 STAFF_ALREADY_EXISTS`.
- **`apps/web/app/api/negocio/profesionales/route.ts`** (`95` líneas):
  - Cambia `"branches:write"` por `"staff:write"` en `POST`, `PATCH` y `DELETE` (alineado con `ROLE_CAPABILITIES` y `/api/negocio/personal`), y evita convertir `null`/no-string a `"null"` en `DELETE`.
- **`apps/web/lib/backend/profesionales/eliminar-profesional.ts`** (`64` líneas) y **`apps/web/lib/backend/servicios/catalogo.ts`** (`157` líneas):
  - Propaga `findError` al buscar el recurso y traduce `23503` en `DELETE` a `409 RESOURCE_IN_USE` en ambos módulos.

### 3. Fin de escaneo `listUsers`, resiliencia N+1 y reducción de enumeración (`URG-29`)
- **`apps/web/lib/backend/personal/directorio.ts`** (`198` líneas):
  - Limita `findAuthUserByEmail` a una única consulta `listUsers({ page: 1, perPage: 1000 })` sin bucle de 100 páginas.
  - Añade `findEligibleAuthUserByEmail` que exige registro activo en `perfiles_usuario` para el usuario encontrado.
  - En `consultarPersonal`, ejecuta `getUserById` en lotes con concurrencia acotada (`5`) mediante `Promise.allSettled`, usando el email ya disponible o `""` si una consulta individual falla.
- **`apps/web/lib/backend/personal/agregar-personal.ts`** (`182` líneas) y **`apps/web/lib/backend/personal/actualizar-personal.ts`** (`151` líneas):
  - Exigen `findEligibleAuthUserByEmail` (`Auth` + `perfiles_usuario`) devolviendo `409 USER_NOT_ELIGIBLE` uniforme (`"No fue posible vincular la cuenta indicada. Verifica que el colaborador ya tenga una cuenta activa en Agendur."`).
  - En `agregarPersonal`, se validan UUIDs de `servicioIds` y se comprueba el `{ error: cleanupError }` del `.delete()` compensatorio de `profesionales`.
- **`apps/web/lib/backend/auth/registrar-cuenta.ts`** (`225` líneas):
  - Uniformiza el mensaje de rechazo `400` en duplicados/cuentas no confirmadas (`email_exists` / `!isNewEmailIdentity`) para reducir enumeración de correos registrados.

### 4. Pruebas (`apps/web/tests/`)
- **`apps/web/tests/profesionales-api.test.ts`**: eliminado el warning de ESLint en línea 105 (ahora `from: () =>`), actualizados IDs de servicios a UUIDs, y añadidas pruebas para RBAC `staff:write` (`403` a `manager`), validación `email`/`avatar_url`/`serviciosIds`, persistencia vía `replace_professional_schedule`, rollback compensatorio en `POST`/`PATCH` y `409` por `23503`/`23505`.
- **`apps/web/tests/personal-api.test.ts`**: añadidas pruebas para tope de 1 página en `findAuthUserByEmail`, tolerancia a fallo individual en `getUserById`, `409 USER_NOT_ELIGIBLE` uniforme sin perfil en `perfiles_usuario` y verificación de error en borrado compensatorio.
- **`apps/web/tests/operaciones-bajas.test.ts`**: actualizado `profesionales` a `staff:write`, verificación de `409 CANNOT_DELETE_MAIN_BRANCH` para matriz, `409 BRANCH_IN_USE` / `RESOURCE_IN_USE` ante `23503` y prueba de `createSucursal` con inserción y rollback de `horarios_sucursal`.

---

## Archivos Modificados (Solo Alcance `T6`)

- `apps/web/lib/backend/sucursales/servicio.ts` (`216` líneas)
- `apps/web/lib/backend/profesionales/crear-profesional.ts` (`199` líneas)
- `apps/web/lib/backend/profesionales/actualizar-profesional.ts` (`160` líneas)
- `apps/web/lib/backend/profesionales/asignar-servicios.ts` (`122` líneas)
- `apps/web/lib/backend/profesionales/eliminar-profesional.ts` (`64` líneas)
- `apps/web/app/api/negocio/profesionales/route.ts` (`95` líneas)
- `apps/web/lib/backend/servicios/catalogo.ts` (`157` líneas)
- `apps/web/lib/backend/personal/directorio.ts` (`198` líneas)
- `apps/web/lib/backend/personal/agregar-personal.ts` (`182` líneas)
- `apps/web/lib/backend/personal/actualizar-personal.ts` (`151` líneas)
- `apps/web/lib/backend/auth/registrar-cuenta.ts` (`225` líneas)
- `apps/web/tests/profesionales-api.test.ts`
- `apps/web/tests/personal-api.test.ts`
- `apps/web/tests/operaciones-bajas.test.ts`
- `auditoria/ejecucion_T6.md` (esta nota)

---

## Verificación Tras la Última Edición

1. **Suite focal `T6` + TypeScript + ESLint:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/profesionales-api.test.ts tests/personal-api.test.ts tests/operaciones-bajas.test.ts && bunx tsc --noEmit && bun run lint
   ```
   - `bun test tests/profesionales-api.test.ts tests/personal-api.test.ts tests/operaciones-bajas.test.ts`: **`32 pass`, `0 fail`, `150 expect()`** en 3 archivos (`4.87s`).
   - `bunx tsc --noEmit`: **exit code `0`** (`0` errores).
   - `bun run lint`: **exit code `0`**, `0 errors`, `3 warnings` preexistentes fuera de `T6` (`components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts`, `tests/dashboard-visual-alignment.test.tsx`); warning en `tests/profesionales-api.test.ts` resuelto (`0` warnings en `T6`).

2. **Conteo de líneas y sanidad de diff:**
   - `wc -l /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts` → **`216`** (`<= 250`).
   - `git diff --check` → **exit code `0`**.

3. **Pruebas adyacentes ejecutadas (observación de brechas fuera de `T6`):**
   - `tests/public-deactivation.test.ts` y `tests/servicios-api.test.ts`: **en verde**.
   - `tests/identity-onboarding.test.ts` (1 fallo en `"sólo crea la primera sede..."`: su mock `client.from` lanza `Tabla inesperada: horarios_sucursal`) y `tests/payments.test.ts` (2 fallos por timeout en `"createSucursal - Control de Matrices y Límites"`: su mock cae a `originalFrom` sin mockear `horarios_sucursal`); ambos archivos están fuera de la lista permitida de `T6` y requieren añadir `horarios_sucursal` a sus mocks en una tarea con alcance sobre esos tests.
