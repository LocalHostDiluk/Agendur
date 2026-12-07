# Ejecución de Tarea `T3` — Plan A (Lote 1)

- **ID de auditoría resuelto:** `INC-09`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L201-L235)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [Design-system.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md)

## 1. Cambios implementados

1. **Hook `useLoginForm` ([apps/web/lib/hooks/use-login-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts)):**
   - Añadidos estados `emailError`, `passwordError`, `resetMessage` y `resetLoading` ([líneas 18-21](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts#L18-L21)).
   - Wrappers `setEmail` y `setPassword` limpian `emailError` y `passwordError` respectivamente al editar ([líneas 33-34](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts#L33-L34)).
   - En `handleSubmit` ([líneas 36-64](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts#L36-L64)): validación previa al `fetch` para correo (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) y contraseña (mínimo 6 caracteres), además de asignar `passwordError` ante respuestas `400`/`401` del endpoint `/api/auth/login` junto con `notify.error`.
   - Añadido `handleForgotPassword` ([líneas 66-89](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts#L66-L89)): valida correo (`notify.warning` + `emailError` si falta o es inválido) e invoca `createClient().auth.resetPasswordForEmail(...)` hacia `/api/auth/callback?next=/configuracion` dentro de `try/catch/finally`, mostrando siempre el mensaje orientativo con `soporte@agendur.app` (`resetMessage` + `notify.info`) incluso sin variables Supabase de navegador configuradas.
2. **Componente `LoginFormFields` ([apps/web/components/auth/LoginFormFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/auth/LoginFormFields.tsx)):**
   - Extendida `LoginFormFieldsProps` con `onForgotPassword`, `resetLoading` y `resetMessage` ([línea 12](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/auth/LoginFormFields.tsx#L12)).
   - Agregado `noValidate` al `<form>` para que la validación inline (`emailError`/`passwordError`) no sea bloqueada por tooltips nativos del navegador, y asignación condicional de `aria-invalid={... ? true : undefined}` ([líneas 34, 45, 71](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/auth/LoginFormFields.tsx#L34-L71)).
   - Reemplazado el `<span>` inerte `"¿Olvidaste tu contraseña?"` por `<button type="button" onClick={onForgotPassword} disabled={resetLoading} ...>` con anillo `:focus-visible` ([líneas 59-64](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/auth/LoginFormFields.tsx#L59-L64)).
   - Renderizado de `<p role="status" className="text-[12px] text-text-secondary bg-surface-alt border border-border rounded-md p-2.5">{resetMessage}</p>` cuando `resetMessage` está presente ([líneas 87-91](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/auth/LoginFormFields.tsx#L87-L91)).
3. **Página de login ([apps/web/app/(auth)/login/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(auth)/login/page.tsx)):**
   - Conectados `emailError`, `passwordError`, `onForgotPassword={handleForgotPassword}`, `resetLoading` y `resetMessage` hacia `<LoginFormFields />` ([líneas 26-40](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(auth)/login/page.tsx#L26-L40)).
   - Deshabilitado el botón `"Continuar con Google"` con `disabled`, `aria-disabled="true"`, `opacity-60 cursor-not-allowed` y `<PendingBadge label="Próximamente" tooltip="Inicio de sesión con Google próximamente disponible" />` ([líneas 51-68](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(auth)/login/page.tsx#L51-L68)).
4. **Suite de pruebas ([apps/web/tests/login-ui.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/login-ui.test.tsx)):**
   - Verifica botón Google deshabilitado con `"Próximamente"`, `"¿Olvidaste tu contraseña?"` como `<button type="button">` interactivo, renderizado accesible de `emailError`, `passwordError` (`aria-invalid="true"`, `aria-describedby`), `resetMessage` (`role="status"`), validación inline previa al `fetch`, manejo de `401` y flujo `handleForgotPassword` (incluido fallback sin env Supabase browser).

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [apps/web/app/(auth)/login/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(auth)/login/page.tsx) | Modificado | 80 | `<= 100` |
| [apps/web/components/auth/LoginFormFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/auth/LoginFormFields.tsx) | Modificado | 101 | `<= 150` |
| [apps/web/lib/hooks/use-login-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts) | Modificado | 96 | `<= 100` |
| [apps/web/tests/login-ui.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/login-ui.test.tsx) | Creado | 344 | — |
| [auditoria/ejecucion_planA_T3.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T3.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/login-ui.test.tsx tests/auth.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **33 pass, 0 fail, 179 expect() calls** (`tests/login-ui.test.tsx`: 5 pass; `tests/auth.test.ts`: 28 pass).
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`; 0 errores y 0 warnings en archivos de `T3`).
2. ESLint focalizado (`bunx eslint "app/(auth)/login/page.tsx" components/auth/LoginFormFields.tsx lib/hooks/use-login-form.ts tests/login-ui.test.tsx`): **exit 0** (sin errores ni warnings).

---
- `Busqué: login, PendingBadge, useLoginForm, LoginFormFields en apps/web/components y apps/web/lib`
- `Reutilicé: components/ui/PendingBadge.tsx, lib/supabase/client.ts, lib/utils/toast.ts, lib/utils.ts`
- `Creé: apps/web/tests/login-ui.test.tsx, auditoria/ejecucion_planA_T3.md — porque no existía equivalente de pruebas UI de login ni nota de cierre de T3`
- `Líneas por archivo: app/(auth)/login/page.tsx: 80, components/auth/LoginFormFields.tsx: 101, lib/hooks/use-login-form.ts: 96, tests/login-ui.test.tsx: 344`
