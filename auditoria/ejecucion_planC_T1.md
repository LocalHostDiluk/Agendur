# Ejecución de Tarea `T1` — Plan C (Lote 1)

- **IDs de auditoría resueltos:** `MEJ-01`, `MEJ-10`, `MEJ-16` (parcial: comentario JSDoc en `callback/route.ts:7`)
- **Especificación fuente:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L125-L183)
- **Reglas aplicables:** [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios implementados

1. **Helper de origen confiable y soporte de reverse proxy TLS (`MEJ-10`):**
   - `[NEW]` [origin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/origin.ts#L1-L60) (`60` líneas):
     - `resolveRequestOrigin(request)`: lee `x-forwarded-host` (primer host antes de `,`, validado con `/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/` y sin `.` inicial) y `x-forwarded-proto` (`https`/`http`) únicamente cuando `TRUST_PROXY_HEADERS === "true"` o `TRUST_CF_HEADERS === "true"`; en otro caso o ante host inválido devuelve `new URL(request.url).origin`.
     - `isTrustedOrigin(request, options)`: compara `Origin` contra `resolveRequestOrigin(request)` o `new URL(request.url).origin`; si falta `Origin`, exige cabecera cuando `requireOriginHeader: true`, o valida `Sec-Fetch-Site` (`"same-origin"` o `"none"`).
     - `assertTrustedOrigin(request, options)`: devuelve `null` si `!request` o si el origen es confiable; en caso contrario retorna `apiError("Origen no permitido.", undefined, { status: 403, code, capture: false })` (con `code: "ORIGIN_MISMATCH"` por defecto y `code: null` opcional).
2. **Banderas controladas para Rate Limiting y Turnstile (`MEJ-01`):**
   - [rate-limit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/rate-limit.ts#L212-L225): exporta `shouldEnforceRateLimit()` (`process.env.NODE_ENV !== "test" || process.env.AGENDUR_ENFORCE_RATE_LIMIT === "true"`) y la utiliza en `enforceRateLimitResponse`.
   - [turnstile.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/turnstile.ts#L19-L22): exporta `shouldEnforceTurnstile()` (`process.env.NODE_ENV !== "test" || process.env.AGENDUR_ENFORCE_TURNSTILE === "true"`).
   - [register-validation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/register-validation.ts#L72-L76): `validateRegisterStep3` exige `turnstileToken` en tests cuando `AGENDUR_ENFORCE_TURNSTILE === "true"` manteniendo la comprobación pura en cliente sin importar módulos de secretos del servidor.
3. **Aplicación en Route Handlers de `apps/web/app/api/auth/*` (`MEJ-01`, `MEJ-10`, `MEJ-16`):**
   - [register/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/register/route.ts#L38-L80): usa `shouldEnforceRateLimit()`, `shouldEnforceTurnstile()` y construye `callbackUrl` con `resolveRequestOrigin(request)`.
   - [login/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/login/route.ts#L13): usa `shouldEnforceRateLimit()`.
   - [account/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/account/route.ts#L8-L13): aplica `assertTrustedOrigin(request, { requireOriginHeader: true })` (responde `403 ORIGIN_MISMATCH`) y `shouldEnforceRateLimit()`.
   - [business/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/business/route.ts#L7-L10): aplica `assertTrustedOrigin(request, { requireOriginHeader: true, code: null })`. Se conserva la omisión de `code` en el `403` de `business` porque [route-handlers-coverage.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/route-handlers-coverage.test.ts#L235-L239) (fuera de alcance de `T1`) exige igualdad exacta `.toEqual({ success: false, ok: false, error: "Origen no permitido." })`.
   - [profile/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/profile/route.ts#L5-L7): aplica `assertTrustedOrigin(request)` al inicio de `PUT`.
   - [logout/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/logout/route.ts#L6-L8): cambia la firma a `POST(request?: Request)` y aplica `assertTrustedOrigin(request)` manteniendo compatibilidad con llamadas sin argumentos.
   - [callback/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/callback/route.ts#L7): actualiza el JSDoc retirando la mención obsoleta a Resend por `"enviado por el servicio de correo configurado en Supabase Auth"`.
4. **Cobertura determinista en [auth.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/auth.test.ts):**
   - Mantiene `0` ocurrencias de `[401, 500]` o `[200, 500]` en `apps/web/tests/`.
   - Mockea `supabaseServer.createClient` (`exchangeCodeForSession` devolviendo `Error("invalid grant")`) en la prueba de `GET /api/auth/callback` con código inválido para eliminar cualquier intento de red hacia `https://test.supabase.co`.
   - Agrega el bloque `MEJ-01`: pruebas `400` (token ausente y `invalid-input-response`), `503` (HTTP `500` de `siteverify`) y `429` (`Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `RATE_LIMITED`) en `register`, `login`, `account` y `validateRegisterStep3`.
   - Agrega el bloque `MEJ-10`: pruebas de `resolveRequestOrigin`, `callbackUrl` de `register` tras proxy TLS, `DELETE /api/auth/account` y `POST /api/auth/business` detrás de proxy TLS (`401` con proxy confiable y `403` ante `origin` cruzado), y rechazo `403 ORIGIN_MISMATCH` cross-site (`Origin` y `Sec-Fetch-Site`) en `PUT /api/auth/profile` y `POST /api/auth/logout`.

## 2. Archivos asignados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---:|---|
| [origin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/origin.ts) | Creado | 60 | `<= 60` |
| [rate-limit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/rate-limit.ts) | Modificado | 240 | `<= 250` |
| [turnstile.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/turnstile.ts) | Modificado | 97 | `<= 250` |
| [register-validation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/register-validation.ts) | Modificado | 85 | `<= 100` |
| [register/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/register/route.ts) | Modificado | 93 | `<= 150` |
| [login/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/login/route.ts) | Modificado | 126 | `<= 150` |
| [account/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/account/route.ts) | Modificado | 66 | `<= 150` |
| [business/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/business/route.ts) | Modificado | 24 | `<= 150` |
| [profile/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/profile/route.ts) | Modificado | 41 | `<= 150` |
| [logout/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/logout/route.ts) | Modificado | 60 | `<= 150` |
| [callback/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/callback/route.ts) | Modificado | 49 | `<= 150` |
| [auth.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/auth.test.ts) | Modificado | 1301 | Test |
| [ejecucion_planC_T1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planC_T1.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/auth.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test tests/auth.test.ts`: **35 pass, 0 fail, 201 expect() calls** (1 archivo).
   - `bunx tsc --noEmit`: **exit 0** (`0` errores TypeScript).
   - `bun run lint` (`eslint`): **exit 0** (`0 errors, 3 warnings` preexistentes fuera de `T1` en `Modal.tsx:36`, `use-shell-actions.ts:47` y `dashboard-visual-alignment.test.tsx:15`; `0` errores y `0` warnings en archivos de `T1`).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/route-handlers-coverage.test.ts tests/account-deletion.test.ts tests/identity-onboarding.test.ts tests/security.test.ts`:
   - **46 pass, 0 fail, 248 expect() calls** (4 archivos).
3. `grep -rn "401, 500\|200, 500" /home/localhostdiluk/Escritorio/Agendur/apps/web/tests/`: **0** coincidencias.
4. `git diff --check`: **exit 0**.

---
- `Busqué: resolveRequestOrigin, assertTrustedOrigin, shouldEnforceRateLimit, shouldEnforceTurnstile, rutas auth y pruebas asociadas con codegraph_explore y grep`
- `Reutilicé: apiError en lib/utils/api-error.ts, checkRateLimit/getClientIp en lib/security/rate-limit.ts, verifyTurnstileToken en lib/security/turnstile.ts`
- `Creé: apps/web/lib/security/origin.ts y auditoria/ejecucion_planC_T1.md`
- `Líneas por archivo: origin.ts: 60, rate-limit.ts: 240, turnstile.ts: 97, register-validation.ts: 85, register: 93, login: 126, account: 66, business: 24, profile: 41, logout: 60, callback: 49, auth.test.ts: 1301`
