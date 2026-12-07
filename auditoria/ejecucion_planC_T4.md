# Ejecución de Tarea `T4` — Plan C (Lote 2)

- **IDs de auditoría resueltos:** `MEJ-02`, `MEJ-03` (UI/tema/helpers), `MEJ-12`, `MEJ-15`
- **Especificación fuente:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L279-L341)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

## 1. Cambios implementados

1. **Eliminación de 6 archivos muertos y retiro de `export` huérfanos (`MEJ-02`, `MEJ-03`):**
   - Verificado con `grep -rn` en `apps/web/` (excluyendo `.next`, `.turbo`, `node_modules`) que ninguno de los 6 archivos tenía importadores activos en producción ni en `tests/`, salvo `PrelineScript` en `app/layout.tsx`.
   - Eliminados (`rm`):
     - `apps/web/components/theme/PrelineScript.tsx`
     - `apps/web/components/theme/ThemeSwitch.tsx`
     - `apps/web/components/ui/animated-list.tsx`
     - `apps/web/components/ui/blur-fade.tsx`
     - `apps/web/components/ui/marquee.tsx`
     - `apps/web/components/ui/number-ticker.tsx`
   - Conservados sin modificar `ProcessingOverlay.tsx`, `use-delayed-skeleton.ts` y `calendar-event.ts` según especificación.
   - En [cita-drawer-helpers.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/cita-drawer-helpers.ts#L3-L31): retirado `export` de `formatDateSpanish` y `getBadgeConfig` tras comprobar que no tienen importadores externos y solo son consumidos internamente por `resolveCitaDetailView`.

2. **Retiro de `preline` en CSS/Layout e inyección Anti-FOUC (`MEJ-02`, `MEJ-15`):**
   - En [globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css#L1-L3): eliminados `@import "preline/variants.css";` y `@source "../node_modules/preline/dist/*.js";`.
   - En [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx#L1-L39):
     - Eliminada la importación y el render de `<PrelineScript />`.
     - Actualizada `metadata.description` a `"Organiza agendas, sucursales, profesionales y reservas en línea 24/7 para tu negocio desde un solo panel."` sin prometer recordatorios automáticos de WhatsApp ni cobro de anticipos en línea.
     - Inyectado `<head>` con `<script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />` previo a `<body>` para aplicar `.dark` y `colorScheme` antes del primer pintado bajo `try/catch`.
   - En [ThemeProvider.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/ThemeProvider.tsx#L28-L62): envueltos `localStorage.getItem(THEME_KEY)` en `getSnapshot()` (`catch { return "light"; }`) y `localStorage.setItem(THEME_KEY, newTheme)` en `setTheme()` (`catch {}`) para resistir bloqueos de almacenamiento sin `SecurityError`.

3. **Manifiestos y sincronización offline con `bun.lock` (`MEJ-02`, `MEJ-12`):**
   - En [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json#L1-L24): actualizado `"name": "agendur"` y eliminado el bloque duplicado `"ignoreScripts": ["sharp", "unrs-resolver"]`, manteniendo `"trustedDependencies"`.
   - En [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json#L9-L49): actualizado `"lint": "eslint --max-warnings=0"` y movido `"shadcn": "^4.21.0"` de `"dependencies"` a `"devDependencies"`.
   - En [bun.lock](file:///home/localhostdiluk/Escritorio/Agendur/bun.lock#L4-L50): actualizado `workspaces[""].name` a `"agendur"` y movido `"shadcn": "^4.21.0"` de `workspaces["apps/web"].dependencies` a `workspaces["apps/web"].devDependencies` respetando sintaxis JSONC sin tocar `packages`.
   - En [components.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components.json#L20): actualizado `"hooks": "@/lib/hooks"`.

4. **Resolución de los 3 warnings activos de ESLint (`MEJ-12`):**
   - [Modal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/Modal.tsx#L35-L38): reemplazada la expresión suelta `getComputedStyle(probe).display;` por `probe.style.display = getComputedStyle(probe).display === "none" ? "block" : "none";` (mantiene el reflow del estilo inicial `"block"` antes de pasar a `"none"`, eliminando `@typescript-eslint/no-unused-expressions`).
   - [use-shell-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-actions.ts#L5-L60): importado `useQueryClient` de `@tanstack/react-query`; en `handleSwitchBusiness`, reemplazada la navegación con `window.location.assign("/dashboard")` por limpieza protegida de `agendur_selected_sucursal_id`, emisión de `agendur:branch-change` con `detail: { sucursalId: "todas" }`, `await queryClient.invalidateQueries()`, `router.push("/dashboard")` y `router.refresh()` (elimina `@next/next/no-location-assign-relative-destination`).
   - [dashboard-visual-alignment.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-visual-alignment.test.tsx#L12-L18): eliminado el import sin uso `TableBody` (elimina `@typescript-eslint/no-unused-vars`).

## 2. Archivos asignados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite (`REGLAS_FRONTEND.md §1`) |
|---|---|---:|---|
| `apps/web/components/theme/PrelineScript.tsx` | Eliminado | — | — |
| `apps/web/components/theme/ThemeSwitch.tsx` | Eliminado | — | — |
| `apps/web/components/ui/animated-list.tsx` | Eliminado | — | — |
| `apps/web/components/ui/blur-fade.tsx` | Eliminado | — | — |
| `apps/web/components/ui/marquee.tsx` | Eliminado | — | — |
| `apps/web/components/ui/number-ticker.tsx` | Eliminado | — | — |
| [globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css) | Modificado | 1527 | CSS global |
| [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx) | Modificado | 39 | `<= 100` |
| [ThemeProvider.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/ThemeProvider.tsx) | Modificado | 82 | `<= 150` |
| [cita-drawer-helpers.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/cita-drawer-helpers.ts) | Modificado | 87 | `<= 100` |
| [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json) | Modificado | 25 | Manifiesto raíz |
| [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json) | Modificado | 50 | Manifiesto app |
| [bun.lock](file:///home/localhostdiluk/Escritorio/Agendur/bun.lock) | Modificado | 1857 | Lockfile JSONC |
| [components.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components.json) | Modificado | 27 | Configuración shadcn |
| [Modal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/Modal.tsx) | Modificado | 226 | Exento (`components/ui/**`) |
| [use-shell-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-actions.ts) | Modificado | 70 | `<= 100` |
| [dashboard-visual-alignment.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-visual-alignment.test.tsx) | Modificado | 357 | Test |
| [ejecucion_planC_T4.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planC_T4.md) | Creado | — | Nota de ejecución |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun run lint && bun test tests/dashboard-visual-alignment.test.tsx tests/ui-components.test.ts tests/processing-overlay.test.tsx tests/skeletons.test.tsx tests/shell.test.ts && bunx tsc --noEmit`:
   - `bun run lint` (`eslint --max-warnings=0`): **exit 0 (`0 errors, 0 warnings`)**.
   - `bun test` (5 archivos indicados): **78 pass, 0 fail, 439 expect() calls**.
   - `bunx tsc --noEmit`: **exit 0 (`0` errores TypeScript)**.
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/shell-navigation.test.tsx tests/cita-detail-drawer.test.tsx tests/onboarding-ui.test.tsx`:
   - **29 pass, 0 fail, 192 expect() calls** en 3 archivos adicionales vinculados a `use-shell-actions.ts` y `cita-drawer-helpers.ts`.
3. Validación de manifiestos y `bun.lock`:
   - `JSON.parse` en `package.json`, `apps/web/package.json` y `apps/web/components.json` + `Bun.JSONC.parse` en `bun.lock`: válido (`root name: agendur`, `web devDeps shadcn: ^4.21.0`, `web deps shadcn: undefined`).
   - `bun install --frozen-lockfile --dry-run --cwd /home/localhostdiluk/Escritorio/Agendur`: **exit 0** en `18.00ms`.
4. `grep -rn --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=node_modules --exclude="*.tsbuildinfo" -E "PrelineScript|ThemeSwitch|preline/variants|animated-list|blur-fade|number-ticker" /home/localhostdiluk/Escritorio/Agendur/apps/web`:
   - **0 coincidencias**.
5. `git diff --check` sobre los archivos modificados de `T4`: **exit 0**.

---
- `Busqué: PrelineScript, ThemeSwitch, animated-list, blur-fade, marquee, number-ticker, formatDateSpanish, getBadgeConfig, useShellActions con codegraph_explore y grep en apps/web`
- `Reutilicé: useQueryClient (@tanstack/react-query), evento agendur:branch-change (use-shell-branch.ts), ThemeProvider`
- `Creé: auditoria/ejecucion_planC_T4.md — nota de ejecución de T4 del Plan C`
- `Líneas por archivo: layout.tsx: 39, ThemeProvider.tsx: 82, use-shell-actions.ts: 70, cita-drawer-helpers.ts: 87, Modal.tsx: 226, globals.css: 1527`
