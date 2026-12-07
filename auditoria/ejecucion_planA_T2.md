# Ejecución de Tarea `T2` — Plan A (Lote 1)

- **IDs de auditoría resueltos:** `INC-01` (navegación), `INC-02` (navegación), `INC-08`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L153-L198)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md), [Design-system.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/dise%C3%B1o/Design-system.md)

## 1. Cambios implementados

1. **Deshabilitación `"Pronto"` de `/pagos` y `/reportes` en navegación:**
   - [shell-navigation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/shell-navigation.ts#L29-L37): marcados `/pagos` y `/reportes` con `disabled: true, badge: "Pronto"` (reemplazando `disabled: false, badge: "Nuevo"`). Añadida interfaz `ShellSearchItem`, atajos rápidos (`Suscripción y facturación` → `/configuracion?tab=suscripcion`, `Horarios semanales` → `/personal`) y función pura `filterShellSearch(query)` (líneas `14-54`).
   - [SidebarNav.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarNav.tsx#L22-L44): agregado `data-href={item.href}` junto con `aria-disabled="true"` en ítems `disabled` (preservando compatibilidad RBAC con `tests/personal.test.tsx`) y `shrink-0` en el badge.
   - [MobileNavigation.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/MobileNavigation.tsx#L35-L71): marcados `"Pagos"` (`/pagos`) y `"Reportes"` (`/reportes`) con `disabled: true, badge: "Pronto"`, renderizando `<div data-href={item.href} aria-disabled="true" aria-label={`${item.name} (${item.badge})`}>` con etiqueta `Pronto` (`text-[9px] font-mono`) sin navegación.
2. **Campana de notificaciones y búsqueda rápida `⌘K` reales (`INC-08`):**
   - [use-shell-header.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-header.ts#L12-L92): cambiado `hasUnreadNotifications` inicial a `useState(false)`; integrado `useRouter()`, `searchResults = filterShellSearch(searchQuery)` (solo secciones activas `!m.disabled` + atajos), guardia IME (`isComposing || keyCode === 229`) en atajo `⌘K`/`Ctrl+K`, y `handleSearchSubmit(href?)` que navega con `router.push(target)` y llama a `closeSearch()`.
   - [Header.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/Header.tsx#L25-L49): pasados `results={searchResults}` y `onSelectResult={handleSearchSubmit}` a `HeaderSearchOverlay` y actualizado el `aria-label` del disparador de escritorio a `"Buscar secciones o atajos (Ctrl+K o ⌘K)"`.
   - [HeaderSearchOverlay.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/HeaderSearchOverlay.tsx#L27-L96): añadido soporte `Enter` con guardia IME para navegar al primer resultado (`onSelectResult(results[0].href)`), lista desplegable `role="listbox"` con botones `<button type="button" onClick={() => onSelectResult?.(item.href)}>` y estado vacío sin coincidencias, con anillos `:focus-visible`.
   - [HeaderNotifications.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/HeaderNotifications.tsx#L18-L26): añadido `aria-expanded={notificationsOpen}` y anillo `:focus-visible` explícito conforme a `REGLAS_FRONTEND.md` §6.
3. **Selector de sucursal multi-sede (`INC-08`):**
   - [use-shell-branch.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-branch.ts#L6-L89): soporta `selectedSucursalId === ""` o `"todas"` cuando `sucursales.length > 1` exponiendo `activeSucursal = undefined` y `activeSucursalName = "Todas las sedes"`, persiste en `localStorage` (`agendur_selected_sucursal_id`) y emite `window.dispatchEvent(new CustomEvent("agendur:branch-change", { detail: { sucursalId: id } }))`.
   - [SidebarBranchDropdown.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarBranchDropdown.tsx#L24-L67): cuando `sucursales.length > 1`, incluye la opción `"Todas las sedes"` al inicio mediante una lista unificada de opciones sin JSX duplicado e indica `"Filtro de sede activo"` cuando existe una sede seleccionada.
   - [SidebarBranchSelector.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarBranchSelector.tsx#L73-L108): diferencia visualmente estado filtrado vs `"Todas las sedes"` en el indicador y `title` manteniendo `145` líneas.
4. **Suites de pruebas actualizadas:**
   - [shell.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell.test.ts): actualizadas aserciones de `"Nuevo"` a `"Pronto"`, `data-href` + `aria-disabled="true"` en `Sidebar` y `MobileNavigation`, ausencia por defecto de `bg-flame`/`"Notificaciones sin leer"` en `Header`, y pruebas directas de `HeaderNotifications` (`hasUnreadNotifications={true}`) y `HeaderSearchOverlay` (resultados y estado vacío).
   - [shell-navigation.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell-navigation.test.tsx): actualizadas pruebas de `Sidebar`, `Header` y `MobileNavigation`, además de pruebas para `filterShellSearch`, `useShellHeader`, `SidebarBranchDropdown` (`"Todas las sedes"`, `"Filtro de sede activo"`) y `useShellBranch` (`CustomEvent("agendur:branch-change")` con `detail.sucursalId`).

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---:|---|
| [shell-navigation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/shell-navigation.ts) | Modificado | 88 | `<= 100` |
| [use-shell-header.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-header.ts) | Modificado | 92 | `<= 100` |
| [use-shell-branch.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-branch.ts) | Modificado | 89 | `<= 100` |
| [HeaderNotifications.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/HeaderNotifications.tsx) | Modificado | 53 | `<= 150` |
| [HeaderSearchOverlay.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/HeaderSearchOverlay.tsx) | Modificado | 97 | `<= 150` |
| [Header.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/Header.tsx) | Modificado | 139 | `<= 150` |
| [MobileNavigation.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/MobileNavigation.tsx) | Modificado | 116 | `<= 150` |
| [SidebarBranchDropdown.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarBranchDropdown.tsx) | Modificado | 146 | `<= 150` |
| [SidebarBranchSelector.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarBranchSelector.tsx) | Modificado | 145 | `<= 150` |
| [SidebarNav.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarNav.tsx) | Modificado | 124 | `<= 150` |
| [shell.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell.test.ts) | Modificado | 307 | — |
| [shell-navigation.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell-navigation.test.tsx) | Modificado | 334 | — |
| [ejecucion_planA_T2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T2.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/shell.test.ts tests/shell-navigation.test.tsx && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **26 pass, 0 fail, 173 expect() calls** en 2 archivos.
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`; 0 errores y 0 warnings en archivos de `T2`).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/onboarding-ui.test.tsx tests/query-infrastructure.test.ts`:
   - `bun test`: **20 pass, 0 fail, 62 expect() calls** en 2 archivos.
3. `wc -l` de `shell-navigation.ts` (`88`), `use-shell-header.ts` (`92`), `use-shell-branch.ts` (`89`) todos `<= 100` líneas; y `components/negocio/shell/*.tsx` (`HeaderNotifications.tsx`: `53`, `HeaderSearchOverlay.tsx`: `97`, `Header.tsx`: `139`, `MobileNavigation.tsx`: `116`, `SidebarBranchDropdown.tsx`: `146`, `SidebarBranchSelector.tsx`: `145`, `SidebarFooter.tsx`: `140`, `SidebarHeader.tsx`: `79`, `SidebarNav.tsx`: `124`, `Sidebar.tsx`: `132`) todos `<= 150` líneas.
4. `git diff --check` sobre los 12 archivos modificados: **exit 0** (sin errores de formato ni espacios finales).

## 4. Alcance y compatibilidad

- `tests/personal.test.tsx` no fue ejecutado ni modificado en `T2` por estar asignado en paralelo a `T6`; `SidebarNav.tsx` preserva `data-href={item.href}` en elementos `disabled` para mantener intactas sus aserciones RBAC.
- La propagación de `agendur_selected_sucursal_id` y `agendur:branch-change` hacia los filtros de datos por vista/hook queda fuera de los archivos asignados a `T2`.

---
- `Busqué: SidebarNav, MobileNavigation, useShellHeader, HeaderSearchOverlay, HeaderNotifications, useShellBranch, SidebarBranchSelector, SidebarBranchDropdown en apps/web`
- `Reutilicé: lib/utils/shell-navigation.ts, components/negocio/shell/{Header,SidebarBranchSelector,SidebarBranchDropdown,SidebarNav}.tsx`
- `Creé: auditoria/ejecucion_planA_T2.md — nota de ejecución de T2`
- `Líneas por archivo: shell-navigation.ts: 88, use-shell-header.ts: 92, use-shell-branch.ts: 89, HeaderNotifications.tsx: 53, HeaderSearchOverlay.tsx: 97, Header.tsx: 139, MobileNavigation.tsx: 116, SidebarBranchDropdown.tsx: 146, SidebarBranchSelector.tsx: 145, SidebarNav.tsx: 124`
