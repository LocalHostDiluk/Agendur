# Nota de Ejecución — Tarea `T7` (Lote 2: `URG-17`, `URG-20` y soporte `URG-06`)

## Resumen de Cambios

### 1. Endurecimiento de Rate Limiting (`URG-17`)
- **`apps/web/lib/security/rate-limit.ts`** (`235` líneas):
  - Se validó y normalizó la IP en `getClientIp(request)` mediante `normalizeValidIp()` (formato IPv4/IPv6 estricto, longitud máxima `64` caracteres, rechazo de cadenas arbitrarias). `cf-connecting-ip` sólo se acepta cuando `process.env.TRUST_CF_HEADERS === "true"`.
  - Se añadió `identifier?: string` en `RateLimitOptions` y soporte en `resolveRateLimitKey()` para claves con ID de recurso (p. ej. `negocio:checkout:${negocio.id}`), evitando concatenar `:${ip}` cuando exista identificador o prefijo de recurso y bloqueando la evasión por rotación de IP.
  - Se reemplazó el pipeline Upstash no atómico por un script Lua (`EVAL` vía `/pipeline` con `AbortSignal.timeout(3000)`) que limpia expirados con `ZREMRANGEBYSCORE`, evalúa `ZCARD` y **solo ejecuta `ZADD` + `PEXPIRE` si `count < limit`**, calculando `resetTime` con `ZRANGE 0 0 WITHSCORES` sin extender el bloqueo en respuestas `429`. Mantiene fallback a `memoryStore` (con `unref()` en el intervalo de limpieza).
  - Se añadió `enforceRateLimitResponse()` para reutilizar la respuesta `429` con cabeceras `Retry-After`, `X-RateLimit-Limit` y `X-RateLimit-Remaining`.

### 2. Disponibilidad M:N, Validación UUID, Propagación DB y `disponiblesPorHora` (`URG-20`, soporte `URG-06`)
- **`apps/web/lib/backend/reservas/disponibilidad.ts`** (`217` líneas):
  - Se extrajo `obtenerDisponibilidadDetallada(params)` devolviendo `{ horarios, disponiblesPorHora }` (mapeando cada `"HH:MM"` a los `profesional_id` libres en esa franja), mientras `obtenerDisponibilidad(params)` delega devolviendo `horarios`.
  - Se eliminó el fallback que devolvía todos los profesionales activos de la sucursal cuando `profesional_servicios` estaba vacío (ahora retorna vacío si no existe relación M:N).
  - Se filtró `servicios` por `.eq("negocio_id", negocioId)` obtenido de `sucursales` cuando está disponible, y se propagaron todos los errores reales de PostgREST (`sucError`, `servError`, `profError`, `relError`, `relsError`, etc.) sin capturar ni duplicar eventos Sentry fuera de la frontera HTTP.
- **`apps/web/lib/backend/reservas/crear-reserva.ts`** (`243` líneas):
  - Se desestructuró y comprobó `asignacionErr` al consultar `profesional_servicios`, traduciendo `22P02` a `400 INVALID_BOOKING_SELECTION` y propagando errores reales de base de datos en lugar de enmascararlos como `400`. Se aplicó la misma distinción (`PGRST116` / `22P02` vs fallo DB) en `sucursales`, `servicios` y `profesionales`, y se dividió en helpers cohesivos `<= 60` líneas conservando `.single()` para compatibilidad de mocks.
- **`apps/web/app/api/cliente/disponibilidad/route.ts`** (`70` líneas):
  - Se aplicó `enforceRateLimitResponse` (`60` req/min, `keyPrefix: "cliente:disponibilidad"`, omitido en `NODE_ENV === "test"`).
  - Tras comprobar requeridos y fecha calendario (`isCalendarDate`), se validó con `UUID` (`@/lib/schedules/special`) `sucursalId`, `servicioId` y `profesionalId` (si viene), devolviendo `400 INVALID_PARAMS` antes de consultar Postgres (`22P02`). Este orden mantiene compatibilidad exacta con el test preexistente de `fecha=08-09-2026` en `tests/disponibilidad.test.ts`.
  - Se incluyó `disponiblesPorHora` en la respuesta `apiSuccess` conservando `horarios`.
- **`apps/web/app/api/cliente/catalogo/route.ts`** (`118` líneas):
  - Se aplicó `enforceRateLimitResponse` (`60` req/min, `keyPrefix: "cliente:catalogo"`, omitido en `NODE_ENV === "test"`).
  - Se validó longitud máxima de `slug` (`<= 120`, respondiendo `400 INVALID_SLUG_PARAM`) y se propagaron los errores `.error` de `negocios`, `sucursales`, `servicios`, `profesionales` y `profesional_servicios` al `catch` (`500`) en lugar de ocultarlos como `404` o listas vacías.
- **`apps/web/lib/backend/profesionales/consultar-profesionales.ts`** (`79` líneas):
  - En `getNegocioSucursalesIds`, si `error` está presente se hace `throw error` en lugar de `return []`. Se extrajo `enriquecerProfesionales` para mantener todas las funciones `<= 60` líneas.

### 3. Pruebas (`apps/web/tests/security.test.ts` y `apps/web/tests/disponibilidad.test.ts`)
- **`apps/web/tests/security.test.ts`**: Se añadieron pruebas para `cf-connecting-ip` bajo `TRUST_CF_HEADERS`, rechazo de IPs malformadas / >64 chars, soporte IPv6, aislamiento por `identifier` y clave `negocio:checkout:*` sin evasión por IP, pipeline Lua `EVAL` sin `ZADD` al bloquear y fallback a memoria cuando Upstash falla.
- **`apps/web/tests/disponibilidad.test.ts`**: Se añadieron pruebas para `400 INVALID_PARAMS` con UUID inválido sin tocar Postgres, `disponiblesPorHora` sin fallback M:N, filtro por `negocio_id`, propagación de errores DB en `disponibilidad`, `catalogo` y `getNegocioSucursalesIds`, `slug > 120` y límite `429` (`Retry-After`) en `disponibilidad` y `catalogo`.

---

## Archivos Modificados (Exclusivamente Alcance `T7`)

- `apps/web/lib/security/rate-limit.ts` (`235` líneas)
- `apps/web/lib/backend/reservas/disponibilidad.ts` (`217` líneas)
- `apps/web/lib/backend/reservas/crear-reserva.ts` (`243` líneas)
- `apps/web/app/api/cliente/disponibilidad/route.ts` (`70` líneas)
- `apps/web/app/api/cliente/catalogo/route.ts` (`118` líneas)
- `apps/web/lib/backend/profesionales/consultar-profesionales.ts` (`79` líneas)
- `apps/web/tests/security.test.ts`
- `apps/web/tests/disponibilidad.test.ts`
- `auditoria/ejecucion_T7.md` (esta nota)

---

## Verificación Tras la Última Edición

1. **Comando obligatorio de `T7`:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/security.test.ts tests/disponibilidad.test.ts && bunx tsc --noEmit && bun run lint
   ```
   - `bun test tests/security.test.ts tests/disponibilidad.test.ts`: **`23 pass`, `0 fail`, `204 expect()`** en 2 archivos (`21.48s`).
   - `bunx tsc --noEmit`: **exit code `0`** (sin errores de tipos).
   - `bun run lint`: **exit code `0`**, `0 errors`, `4 warnings` preexistentes fuera de `T7` (`components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts`, `tests/dashboard-visual-alignment.test.tsx`, `tests/profesionales-api.test.ts`).

2. **Pruebas relacionadas de reservas, catálogo y desactivación:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/reservas.test.ts tests/public-deactivation.test.ts tests/query-hooks.test.ts
   ```
   - **`34 pass`, `0 fail`, `115 expect()`** en 3 archivos (`32.11s`).

3. **Conteo de líneas (`REGLAS_BACKEND.md` §1) y formato:**
   - Todos los Route Handlers `<= 150` líneas (`70` y `118`) y todos los módulos internos `<= 250` líneas (`235`, `217`, `243`, `79`).
   - `git diff --check` sobre los 8 archivos de `T7`: **exit code `0`**.

---

## Nota para el Coordinador (Fuera de Alcance de `T7`)

- Al ejecutar `bun test tests/auth.test.ts` (archivo fuera de los permitidos para `T7`), falla únicamente el caso preexistente `tests/auth.test.ts:485-494` (`Rate Limit - getClientIp precedence > debería priorizar cf-connecting-ip sobre x-real-ip y x-forwarded-for`), porque dicho test no define `TRUST_CF_HEADERS="true"` y asume la precedencia incondicional anterior que fue reportada en `AUDITORIA.md` (`SEC-06` / `URG-17`). No se modificó `tests/auth.test.ts` por restricción estricta de alcance.
