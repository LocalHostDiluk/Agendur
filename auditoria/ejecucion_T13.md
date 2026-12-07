# Nota de Ejecución — Tarea `T13` (Lote 3)

- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **IDs de auditoría resueltos:** `URG-30` (`URG-30.1`, `URG-30.2`, `URG-30.3`, `URG-30.5`)
- **Especificación seguida:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L642-L674) y [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

---

## 1. Cambios Realizados (Exclusivamente Alcance `T13`)

1. [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx) (`106` líneas, `<= 150`)
   - Eliminada la declaración local duplicada de `UnifiedColaborador` y reemplazado el import por `type { UnifiedColaborador } from "@/lib/types"`.
   - Reemplazado el `<p>` plano de acceso denegado por una tarjeta estructurada (`role="alert"`, `bg-surface border border-border rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-3`) con icono `ShieldAlert`, título `"Acceso restringido"`, copy exacto `"No tienes permiso para consultar el directorio del personal."` y enlace `"Volver al dashboard"` (`href="/dashboard"`).
   - Actualizado `<PersonalHorarios ... canWrite={canWriteStaff} />` (en lugar de `branches:write`).

2. [ConfiguracionView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/configuracion/ConfiguracionView.tsx) (`102` líneas, `<= 150`)
   - Reemplazado el `<p>` plano de acceso denegado por la tarjeta estructurada (`role="alert"`, `bg-surface border border-border rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-3`) con copy exacto `"No tienes permiso para administrar la configuración."` y enlace `"Volver al dashboard"` (`href="/dashboard"`).

3. Módulo `/sucursales` (`URG-30.2`):
   - [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/sucursales/page.tsx) (`87` líneas, `<= 100`): evalúa `hasCapabilities = Array.isArray(auth?.access?.capabilities)` para derivar `canWriteBranches` (`"branches:write"`) y `canWriteServices` (`"services:write"`), manteniendo `true` por defecto cuando no hay arreglo `capabilities` en tests estáticos; pasa los flags a `SucursalesHeader`, `SucursalesBranchList`, `SucursalesServiceCatalog` y protege la apertura en `SucursalesModals`.
   - [SucursalesHeader.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesHeader.tsx) (`62` líneas, `<= 150`): props opcionales `canWriteBranches = true` y `canWriteServices = true` para ocultar `"Agregar Sucursal"` / `"Agregar Servicio"` cuando falta permiso de escritura.
   - [SucursalesBranchList.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchList.tsx) (`139` líneas, `<= 150`) y [SucursalesBranchRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchRow.tsx) (`110` líneas, `<= 150`): prop `canWriteBranches` / `canWrite` (default `true`) para ocultar `"Eliminar"` en filas desktop y renderizar estado vacío / tarjeta móvil de solo lectura sin acciones de escritura cuando `!canWriteBranches` (sin modificar `SucursalesBranchCard.tsx` ni `SucursalesEmpty.tsx`, fuera del alcance de `T13`).
   - [SucursalesServiceCatalog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCatalog.tsx) (`133` líneas, `<= 150`) y [SucursalesServiceRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceRow.tsx) (`97` líneas, `<= 150`): prop `canWriteServices` / `canWrite` (default `true`) para ocultar `"Pausar"`, `"Activar"` y `"Eliminar"` en filas desktop y renderizar estado vacío / tarjeta móvil de solo lectura cuando `!canWriteServices` (sin modificar `SucursalesServiceCard.tsx`).

4. Navegación RBAC (`URG-30.3`):
   - [shell-navigation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/shell-navigation.ts) (`90` líneas, `<= 100`): agregada `requiredCapability?: string` en `NavModuleItem` (`/personal` → `"staff:read"`, `/pagos` → `"billing:read"`, `/configuracion` → `"config:read"`) y helper puro `filterNavModules(modules, capabilities)` que preserva todos los módulos si `capabilities` no es arreglo.
   - [SidebarNav.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarNav.tsx) (`123` líneas, `<= 150`): acepta prop opcional `capabilities?: string[]`; cuando no se pasa por prop y existe `QueryClientContext`, consulta `useAuthMe()` mediante `SidebarNavWithAuth` sin romper renders estáticos sin provider ni alterar `Sidebar.tsx`.

5. Tests actualizados:
   - [personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx) (`342` líneas): pruebas de tarjetas de acceso denegado en `PersonalView` y `ConfiguracionView`, paso de `canWrite={canWriteStaff}` a `PersonalHorarios`, y filtrado RBAC en `SidebarNav` / `filterNavModules` (por prop, vía `useAuthMe` y sin `capabilities`).
   - [sucursales-servicios.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sucursales-servicios.test.tsx) (`299` líneas): pruebas para ocultar controles de escritura de sucursales (`receptionist`, `professional`, estado vacío) y servicios (`canWriteServices={false}`) manteniendo visibles los controles cuando hay permiso (`owner`, `manager`, `canWriteServices={true}`).

---

## 2. Verificación (tras la última edición de código)

1. **Suite principal `T13` + `tsc` + `lint`:**
   `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/personal.test.tsx tests/sucursales-servicios.test.tsx tests/shell.test.ts tests/shell-navigation.test.tsx tests/extended-views.test.tsx && bunx tsc --noEmit && bun run lint`
   - **Exit code:** `0`
   - **`bun test` (5 archivos):** `59 pass`, `0 fail`, `337 expect() calls`
   - **`bunx tsc --noEmit`:** exit `0` (`0` errores)
   - **`bun run lint` (`eslint`):** exit `0`, `✖ 3 problems (0 errors, 3 warnings)` (`0` errores y `0` warnings en los archivos de `T13`; los 3 warnings son preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`).
2. **Regresión adicional previa sobre el mismo estado final de código (`task-130`, incluyendo `tests/configuracion.test.tsx`):**
   - `70 pass`, `0 fail`, `412 expect() calls` (6 archivos).
3. **Límites de líneas (`wc -l`):** todos los archivos dentro de sus límites (`sucursales/page.tsx`: `87 <= 100`, `shell-navigation.ts`: `90 <= 100`, componentes/vistas: `62–139 <= 150`).
