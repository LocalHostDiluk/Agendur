# Ejecución de Tarea `T3` (Lote 1)

- **IDs de auditoría resueltos:** `URG-24`, `URG-33` (y scripts `typecheck` / `test:e2e` de `URG-07`)
- **Especificación fuente:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L200-L233)

## 1. Cambios implementados

1. **Variables CSS tipográficas locales (`URG-24`):**
   - En [apps/web/app/globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css#L83-L85), dentro de `:root`, se definieron las variables `--font-bricolage`, `--font-inter` y `--font-space-mono` con sus stacks locales equivalentes (`"Bricolage Grotesque"`, `"Inter"`, `"Space Mono"` y fallbacks del sistema), conservando el mapeo existente en `@theme inline` y `font-size-adjust: from-font`.
2. **Eliminación de `next/font/google` (`URG-24`):**
   - En [apps/web/app/layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx) (36 líneas, `<= 100`), se removieron `import { Bricolage_Grotesque, Inter, Space_Mono } from "next/font/google"` y las inicializaciones `bricolage`, `inter` y `spaceMono`, manteniendo `className="h-full antialiased scroll-smooth"` en `<html>`.
   - En [apps/web/app/global-error.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/global-error.tsx) (72 líneas, `<= 100`), se removieron igualmente el import de `next/font/google` y las inicializaciones de fuentes, manteniendo `className="h-full antialiased"` en `<html>`.
3. **Scripts `typecheck` / `test:e2e`, Turborepo y alineación Bun `1.4.2` (`URG-33`, `URG-07`):**
   - En [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json#L10-L12), se añadieron `"typecheck": "next typegen && tsc --noEmit"` y `"test:e2e": "playwright test"`.
   - En [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json#L13-L20), se añadieron `"typecheck": "turbo run typecheck --filter=web"` y `"test:e2e": "bun --cwd apps/web run test:e2e"`, y se actualizó `"packageManager": "bun@1.4.2"`.
   - En [turbo.json](file:///home/localhostdiluk/Escritorio/Agendur/turbo.json#L11-L13), se añadió la tarea `"typecheck": { "outputs": [] }`.
   - En [.github/workflows/ci.yml](file:///home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml#L15-L20), se actualizó `bun-version: 1.4.2` y se añadió `- run: bun run typecheck` antes de `- run: bun run lint`.

## 2. Archivos modificados y conteo de líneas

| Archivo | Estado | Líneas (`wc -l`) |
|---|---|---|
| [apps/web/app/layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx) | Modificado | 36 |
| [apps/web/app/global-error.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/global-error.tsx) | Modificado | 72 |
| [apps/web/app/globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css) | Modificado | 1530 |
| [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json) | Modificado | 29 |
| [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json) | Modificado | 50 |
| [turbo.json](file:///home/localhostdiluk/Escritorio/Agendur/turbo.json) | Modificado | 26 |
| [.github/workflows/ci.yml](file:///home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml) | Modificado | 20 |
| [auditoria/ejecucion_T3.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_T3.md) | Creado | — |

## 3. Verificaciones ejecutadas y resultados observados

1. **ESLint específico en archivos TS/TSX modificados:**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx eslint app/layout.tsx app/global-error.tsx`
   - Resultado: `exit 0` (`ESLINT_TARGETED_OK`, 0 errores, 0 warnings).
2. **TypeScript directo en `apps/web`:**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit`
   - Resultado: `exit 0` (`TSC_OK`).
3. **Script `bun run typecheck` desde raíz (Turborepo):**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun run typecheck`
   - Resultado: `exit 0` (`web:typecheck`: `next typegen && tsc --noEmit`, `✓ Types generated successfully`, `1 successful, 1 total`, `Time: 9.251s`).
4. **Script `bun run lint` desde raíz (Turborepo):**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun run lint`
   - Resultado: `exit 0` (`0 errors, 5 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-personal-mutations.ts`, `lib/hooks/use-shell-actions.ts`, `tests/dashboard-visual-alignment.test.tsx`, `tests/profesionales-api.test.ts`; sin errores ni warnings en archivos de `T3`).
5. **Tests de páginas de error:**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun --cwd apps/web test tests/errors.test.tsx`
   - Resultado: `exit 0` (`14 pass, 0 fail, 52 expect() calls`).
6. **Build offline con Turbopack (`bun run build`):**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun run build`
   - Resultado: La compilación con Turbopack (`next build`) completó la fase de bundling **100% offline** sin intentos ni errores de descarga de `fonts.googleapis.com` (`✓ Compiled successfully in 12.7s`).
   - El paso posterior `Failed to type check` salió con `exit 1` (`BUILD_EXIT=1`) exclusivamente por archivos residuales en `apps/web/.next/dev/types/validator.ts` que aún referencian `app/(beneificios)/beneficios/page.js`, `app/(beneificios)/cards/page.js`, `app/(beneificios)/cards/layout.js`, `app/(beneificios)/layout.js` y `"/cards"` tras el movimiento/eliminación ejecutado en paralelo por `T5` (`(beneificios)` → `(beneficios)`). No se tocó `.next/` ni ningún archivo fuera del alcance de `T3`.
7. **Integridad de `git status --short` y ausencia de `next/font`:**
   - `apps/web/next-env.d.ts` no presentó modificaciones tras `typegen` ni `build`.
   - No quedan referencias a `next/font` en el código fuente de `apps/web/`.
