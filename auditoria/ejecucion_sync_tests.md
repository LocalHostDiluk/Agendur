# Nota de Ejecución — Sincronización de Mocks en Tests (`T6` / `T7`)

## Cambios Realizados

- **`apps/web/tests/auth.test.ts`** (`Rate Limit - getClientIp precedence`):
  - Actualizado el caso de `cf-connecting-ip` para validar la política de `T7` en `apps/web/lib/security/rate-limit.ts`: ignora `cf-connecting-ip` y cae a `x-real-ip` cuando `TRUST_CF_HEADERS` no es `"true"`, y prioriza `cf-connecting-ip` cuando `process.env.TRUST_CF_HEADERS === "true"`, restaurando la variable de entorno en `finally`.
- **`apps/web/tests/identity-onboarding.test.ts`** (`sólo crea la primera sede con datos reales...`):
  - Añadido soporte de mock para `table === "horarios_sucursal"` (`select().eq()` e `insert()`) en el doble de `client.from`, requerido por `ensureDefaultBranchSchedule()` dentro de `createSucursal` (`T6`).
- **`apps/web/tests/payments.test.ts`** (`createSucursal - Control de Matrices y Límites`):
  - Extraído el helper `mockHorariosSucursalTable` y añadido el manejo de `table === "horarios_sucursal"` en ambos casos de prueba para evitar caer a `originalFrom` (timeouts y error de rollback por falta de `.delete()` en `sucursales`).

## Verificación

- `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/auth.test.ts tests/identity-onboarding.test.ts tests/payments.test.ts && bunx tsc --noEmit && bunx eslint tests/auth.test.ts tests/identity-onboarding.test.ts tests/payments.test.ts && git diff --check`
  - `bun test`: **`71 pass`, `0 fail`, `337 expect()`** en 3 archivos (`1297.00ms`).
  - `bunx tsc --noEmit`: **exit code `0`** (`0` errores).
  - `bunx eslint` (3 archivos modificados) y `git diff --check`: **exit code `0`**.
- Sin modificaciones en `apps/web/app/`, `apps/web/lib/`, `apps/web/components/` ni `supabase/`.
