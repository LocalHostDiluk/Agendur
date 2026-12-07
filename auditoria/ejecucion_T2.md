# Nota de Ejecución — Tarea `T2` (Lote 1: `URG-02`, `URG-04`, `URG-21`)

## Resumen de Cambios

### 1. Blindaje de Cloudflare Turnstile y separación cliente/servidor (`URG-02`)
- **`apps/web/lib/security/turnstile.ts`** (`92` líneas):
  - Se eliminó `TURNSTILE_TEST_SITE_KEY` del módulo servidor y se extrajo `resolveTurnstileSecretKey()` para restringir el fallback a `TURNSTILE_TEST_SECRET_KEY` únicamente cuando `process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test"`.
  - En cualquier otro entorno (incluido `production`), la ausencia de `CLOUDFLARE_TURNSTILE_SECRET_KEY` hace que `verifyTurnstileToken` falle cerrado retornando `{ success: false, error: "Servicio de verificación anti-spam no disponible temporalmente." }`.
  - Se añadió `signal: AbortSignal.timeout(5000)` al `fetch` contra `https://challenges.cloudflare.com/turnstile/v0/siteverify`.
- **`apps/web/components/security/TurnstileWidget.tsx`** (`136` líneas):
  - Se eliminó `import { TURNSTILE_TEST_SITE_KEY } from "@/lib/security/turnstile"` y se definió localmente `TURNSTILE_DEV_SITE_KEY = "1x00000000000000000000AA"`.
  - El fallback a `TURNSTILE_DEV_SITE_KEY` aplica únicamente si `process.env.NODE_ENV !== "production"`.
  - En producción sin `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`, el componente invoca `onError?.("Configuración anti-spam no disponible")` y renderiza un aviso accesible (`role="alert"`).
  - Se estabilizaron callbacks con `callbacksRef` y se unificó la limpieza de intervalo y widget en el desmontaje.
- **`apps/web/app/api/auth/register/route.ts`** (`92` líneas):
  - Se extrajo `enforceRegisterRateLimit()` para mantener `POST` por debajo de 60 líneas.
  - Se validó el tipo de `turnstileToken`, devolviendo `503` cuando el servicio anti-spam no está disponible o falla la comunicación y `400` ante token inválido/ausente, y se añadió `ok: false` en el manejo de errores `500`.

### 2. Protección de las 8 rutas privadas en `proxy.ts` y guard en `(negocio)/layout.tsx` (`URG-04`)
- **`apps/web/proxy.ts`** (`136` líneas):
  - Se amplió `PROTECTED_ROUTES` mediante `isProtectedPath()` para cubrir los 8 segmentos bajo `app/(negocio)/`: `/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` y `/reportes`.
  - Se cerró el comportamiento *fail-open*: cuando falta `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_ANON_KEY`, las peticiones a rutas protegidas redirigen inmediatamente vía `buildLoginRedirect()` a `/login?redirectTo=${encodeURIComponent(pathname)}` limpiando cookies huérfanas de sesión (`sb-*` / `*auth*`).
  - Se extrajo `createProxySupabase()` para mantener `proxy()` compacto y debajo de 60 líneas.
- **`apps/web/app/(negocio)/layout.tsx`** (`93` líneas):
  - `NegocioShell` ahora consulta `useAuthMe()`, `usePathname()` y `useRouter()`; cuando `authError` es `ApiClientError` con `status === 401`, redirige al cliente hacia `/login`.
  - Se encapsuló el consumo de `useSucursales()` y `useServicios()` dentro de `NegocioAppointmentModal`, montándolo solo cuando `Boolean(authData?.user) && !isOnboarding`, evitando disparos de catálogo en `/onboarding` o sin sesión activa.

### 3. Limpieza de cookie `agendur_business` y fallback seguro (`URG-21`)
- **`apps/web/app/api/auth/logout/route.ts`** (`57` líneas):
  - Se incluyó `cookie.name === "agendur_business"` en el bucle de borrado y se expiró explícitamente `"agendur_business"` sobre `response.cookies.set(...)` con `maxAge: 0`, `expires: new Date(0)`, `path: "/"`, `httpOnly: true`, `secure: process.env.NODE_ENV === "production"`, `sameSite: "lax"`.
- **`apps/web/app/api/auth/callback/route.ts`** (`49` líneas):
  - Se añadió `!rawNext.startsWith("/\\")` a la validación anti open-redirect de `next`.
  - Tras intercambiar el código PKCE con éxito, se construye `redirectResponse = NextResponse.redirect(...)` y se expira la cookie `"agendur_business"` antes de retornarla.
- **`apps/web/lib/auth/negocio-access.ts`** (`182` líneas):
  - En `resolveNegocioAccess()`, se actualizó la resolución a `const access = (selected ? accesses.find((a) => a.negocioId === selected) : undefined) ?? accesses[0];` para hacer fallback seguro al primer negocio accesible del usuario autenticado cuando `agendur_business` conserva un ID obsoleto.

### 4. Pruebas (`apps/web/tests/auth.test.ts`)
- Se reemplazaron aserciones permisivas `expect([401, 500])` y `expect([200, 500])` en `GET /api/auth/me` y `POST /api/auth/logout` por `expect(response.status).toBe(401)` y `expect(response.status).toBe(200)`.
- Se añadieron pruebas para: expiración de `agendur_business` en `logout` y `callback`, rechazo de `next=/\evil.com`, redirección de `/personal`, `/configuracion`, `/pagos` y `/reportes` en `proxy.ts`, *fail-closed* de `proxy.ts` sin variables Supabase en `production`, *fail-closed* de `verifyTurnstileToken` y `POST /api/auth/register` en `production` sin secret key, adjunción de `AbortSignal` al `fetch` de `siteverify`, renderizado accesible de `TurnstileWidget` sin site key en producción y fallback seguro de `resolveNegocioAccess`.

---

## Archivos Modificados (Solo Alcance `T2`)

- `apps/web/lib/security/turnstile.ts` (`92` líneas)
- `apps/web/components/security/TurnstileWidget.tsx` (`136` líneas)
- `apps/web/app/api/auth/register/route.ts` (`92` líneas)
- `apps/web/proxy.ts` (`136` líneas)
- `apps/web/app/(negocio)/layout.tsx` (`93` líneas)
- `apps/web/app/api/auth/logout/route.ts` (`57` líneas)
- `apps/web/app/api/auth/callback/route.ts` (`49` líneas)
- `apps/web/lib/auth/negocio-access.ts` (`182` líneas)
- `apps/web/tests/auth.test.ts`
- `auditoria/ejecucion_T2.md` (esta nota)

---

## Verificación Tras la Última Edición

1. **Comando obligatorio de `T2`:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/auth.test.ts tests/negocio-access.test.ts && bunx tsc --noEmit && bun run lint
   ```
   - `bun test tests/auth.test.ts tests/negocio-access.test.ts`: **`32 pass`, `0 fail`, `166 expect()`** en 2 archivos (`946.00ms`).
   - `bunx tsc --noEmit`: **exit code `0`** (sin errores de tipos).
   - `bun run lint`: **exit code `0`**, `0 errors`, `4 warnings` preexistentes fuera de `T2` (`components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts`, `tests/dashboard-visual-alignment.test.tsx`, `tests/profesionales-api.test.ts`).

2. **Suite ampliada de seguridad y shell relacionada:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/auth.test.ts tests/negocio-access.test.ts tests/security.test.ts tests/shell.test.ts tests/shell-navigation.test.tsx tests/query-infrastructure.test.ts
   ```
   - **`74 pass`, `0 fail`, `352 expect()`** en 6 archivos (`1.77s`).

3. **Conteos y aserciones estructurales:**
   - `wc -l "/home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/layout.tsx"` → **`93`** (`<= 100`).
   - `grep -n "@/lib/security/turnstile" apps/web/components/security/TurnstileWidget.tsx` → **0 coincidencias**.
   - `git diff --check` → **exit code `0`**.
