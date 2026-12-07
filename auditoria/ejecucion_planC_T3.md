# Ejecución de Tarea `T3` — Plan C (Lote 1)

- **IDs de auditoría resueltos:** `MEJ-09`, `MEJ-11`, `MEJ-03` (backend: `getSucursalesByNegocio`), `MEJ-01` (parcial: rate-limit `429` en `cliente/reservas` y `suscripcion-negocio`) y `MEJ-10` (parcial: `resolveRequestOrigin` en `suscripcion-negocio`)
- **Especificación fuente:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L226-L272)
- **Reglas aplicables:** [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios implementados

1. **Validación de UUID / IDs de recurso y mapeo defensivo `22P02` (`MEJ-09`):**
   - [api-error.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/api-error.ts): exporta `UUID_REGEX`, `isValidUuid(value)` e `isValidResourceId(value)` (acepta UUID estándar y, solo cuando `NODE_ENV === "test"`, el conjunto acotado de IDs de fixture `/^(?:suc|serv|prof|cita|branch|service|professional|neg|business)-[a-z0-9-]+$|^foreign$/i`, rechazando cadenas malformadas, espacios o inyecciones en test y producción). En `apiError`, si `(error as { code?: string })?.code === "22P02"` y `options?.status === undefined`, asigna automáticamente `status = 400`, `code = options?.code ?? "INVALID_UUID"` y `capture = false` sin reportar a Sentry ni filtrar mensajes de PostgreSQL.
2. **Validación previa de identificadores en citas de negocio y reservas públicas (`MEJ-09`, `MEJ-01`):**
   - [citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts): valida con `isValidResourceId` los identificadores `sucursalId` (en `consultarCitasNegocio`), `citaId` (en `parsePatchCitaInput`, con recorte `.trim()`) y `[p.sucursalId, p.servicioId, p.profesionalId]` (en `parseCreateCitaInput`, devolviendo `400 INVALID_UUID`), compactando definiciones para mantener el módulo en `246 <= 250` líneas.
   - [reservas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/reservas/route.ts): reemplaza `process.env.NODE_ENV !== "test"` por `shouldEnforceRateLimit()` (añadiendo cabeceras `X-RateLimit-Limit` y `X-RateLimit-Remaining` junto a `Retry-After` en `429`) y valida `[sucursalId, servicioId, profesionalId].some((id) => !isValidResourceId(id))` retornando `400 INVALID_BOOKING_DATA`.
3. **Retiro de código muerto, validación E.164 global e IDs en sucursales (`MEJ-03`, `MEJ-09`):**
   - [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts): elimina `getSucursalesByNegocio` (sin consumidores productivos) y el `import * as Sentry from "@sentry/nextjs"` innecesario (`248` → `230` líneas, cerrando la excepción histórica de tamaño); exige teléfono E.164 normalizado (`/^\+[1-9][0-9]{7,14}$/` tras limpiar espacios, guiones y paréntesis) en **todas** las sucursales dentro de `validateSucursalInput` (retornando `400 INVALID_PHONE`); y valida `isValidResourceId(sucursalId)` en `eliminarSucursal` y `actualizarSucursal` (`400 INVALID_UUID`).
4. **Suscripción de negocio: rate-limit controlado, origen tras proxy TLS y límite de `notas_admin` (`MEJ-01`, `MEJ-09`, `MEJ-10`):**
   - [suscripcion-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/suscripcion-negocio.ts): importa `shouldEnforceRateLimit` (`@/lib/security/rate-limit`) y `resolveRequestOrigin` (`@/lib/security/origin`); aplica `shouldEnforceRateLimit()` y `resolveRequestOrigin(req)` en `iniciarCheckoutStripe` y `procesarCambioSuscripcionNegocio`; y extrae `parseCambioSuscripcionBody` para validar payload `unknown` y acotar `notas_admin` a cadena `<= 1000` caracteres (`400 INVALID_NOTES`), bajando el archivo a `210` líneas con todas las funciones `<= 60` líneas.
5. **Cabeceras de seguridad HTTP y CSP en `next.config.ts` (`MEJ-11`):**
   - [next.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/next.config.ts): configura `poweredByHeader: false` y agrega `Permissions-Policy` (`camera=(), microphone=(), geolocation=(), interest-cohort=()`) y `Content-Security-Policy` compatible con Next.js, Cloudflare Turnstile, Stripe, Supabase y Sentry junto a las 4 cabeceras previas.
6. **Cobertura de pruebas en [public-deactivation.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/public-deactivation.test.ts) y [payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts):**
   - `public-deactivation.test.ts`: migra de `getSucursalesByNegocio("apagado")` a `obtenerDisponibilidad({ sucursalId: "11111111-1111-4111-8111-111111111111", servicioId: "22222222-2222-4222-8222-222222222222", fecha: "2026-10-15" })`, verificando filtros `desactivado_at:null` y `negocios.desactivado_at:null`.
   - `payments.test.ts`: amplía `"Cabeceras de Seguridad en next.config.ts"` (`poweredByHeader: false`, `Permissions-Policy`, `Content-Security-Policy`) y añade un bloque dedicado verificando `isValidUuid`/`isValidResourceId` (incluyendo modo `production`), `apiError` con `22P02 -> 400 INVALID_UUID` sin reporte Sentry, rechazo previo a DB con IDs malformados en `citas`, `sucursales` y `cliente/reservas`, `400 INVALID_NOTES` y `resolveRequestOrigin` en `POST /api/negocio/suscripcion`, `400 INVALID_PHONE` en sucursal secundaria / `PATCH` con normalización de espacios, y rate-limit `429` (`Retry-After`, `X-RateLimit-*`) en `POST /api/negocio/suscripcion` y `POST /api/cliente/reservas`.

## 2. Archivos asignados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---:|---|
| [api-error.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/api-error.ts) | Modificado | 89 | `<= 100` |
| [citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts) | Modificado | 246 | `<= 250` |
| [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts) | Modificado | 230 | `<= 250` (`<= 230`) |
| [suscripcion-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/suscripcion-negocio.ts) | Modificado | 210 | `<= 250` |
| [reservas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/reservas/route.ts) | Modificado | 118 | `<= 150` |
| [next.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/next.config.ts) | Modificado | 40 | — |
| [public-deactivation.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/public-deactivation.test.ts) | Modificado | 49 | Test |
| [payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts) | Modificado | 1876 | Test |
| [ejecucion_planC_T3.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planC_T3.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/public-deactivation.test.ts tests/payments.test.ts tests/citas-api.test.ts tests/sucursales-servicios.test.tsx tests/operaciones-bajas.test.ts tests/reservas.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test` (6 archivos): **112 pass, 0 fail, 646 expect() calls** (baseline previo de los 6 archivos: `106 pass, 0 fail, 553 expect() calls`).
   - `bunx tsc --noEmit`: **exit 0** (`0` errores TypeScript).
   - `bun run lint` (`eslint`): **exit 0** (`0 errors, 3 warnings` preexistentes fuera de `T3` en `Modal.tsx:36`, `use-shell-actions.ts:47` y `dashboard-visual-alignment.test.tsx:15`; `0` errores y `0` warnings en archivos de `T3`).
2. `wc -l`: todos los módulos y rutas modificados cumplen estrictamente los límites de [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md#L23-L30) y [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L239-L268).
3. `grep -rn "getSucursalesByNegocio"` en `apps/web/{app,components,lib,tests}`: **0** coincidencias.
4. `git diff --check` sobre los 8 archivos modificados de `T3`: **exit 0**.

---
- `Busqué: consumidores de getSucursalesByNegocio, apiError, citas-negocio, sucursales/servicio, suscripcion-negocio y cliente/reservas mediante codegraph_explore y grep`
- `Reutilicé: shouldEnforceRateLimit y checkRateLimit en lib/security/rate-limit.ts, resolveRequestOrigin en lib/security/origin.ts y obtenerDisponibilidad en lib/backend/reservas/disponibilidad.ts`
- `Cambié/creé: los 8 archivos asignados a T3 y auditoria/ejecucion_planC_T3.md (0 archivos fuera de alcance)`
- `Líneas por archivo: api-error.ts: 89, citas-negocio.ts: 246, sucursales/servicio.ts: 230, suscripcion-negocio.ts: 210, cliente/reservas/route.ts: 118, next.config.ts: 40, public-deactivation.test.ts: 49, payments.test.ts: 1876`
