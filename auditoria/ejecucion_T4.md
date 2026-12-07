# Ejecución de Tarea `T4` (Lote 1) — `URG-05` y `URG-23`

## Resumen de cambios implementados

1. **Corrección de eliminación fallida de colaborador (`URG-05`):**
   - En `apps/web/lib/hooks/use-personal-mutations.ts`, se reemplazó el bloque `catch (err: unknown)` de `handleEliminarColaborador` que antes removía falsamente al colaborador del estado local y mostraba `notify.success(...)`. Ahora extrae el mensaje de error y notifica mediante `notify.error("No se pudo eliminar", msg)` sin eliminar al colaborador localmente ni dejar `err` sin usar.

2. **Extracción de `UnifiedColaborador` y tipos compartidos a `lib/types/index.ts` (`URG-23.1`):**
   - En `apps/web/lib/types/index.ts`, se definieron y exportaron:
     - `UnifiedColaborador` (`extends Profesional` con `serviciosIds: string[]`, `rol?`, `hora_inicio?`, `hora_fin?`, `dias_laborables?`, `horarios?`).
     - `AuthMeResponse` (equivalente estructural al de `lib/hooks/use-auth-me.ts`) para desacoplar `lib/utils/dashboard-details.ts`.
     - `ConfirmActionType`, `ConfirmDialogOptions` y `ConfirmDialogProps` (equivalentes estructurales a los de `components/ui/ConfirmDialog.tsx`) para desacoplar `lib/hooks/use-confirm-dialog.ts`.
   - En `apps/web/app/(negocio)/personal/page.tsx`, se actualizó el re-export a `export type { UnifiedColaborador } from "@/lib/types"`.
   - Se actualizaron los **12 archivos** dependientes para importar `UnifiedColaborador` desde `@/lib/types` en lugar de `@/app/(negocio)/personal/page`:
     - `apps/web/lib/utils/personal-colaboradores.ts`
     - `apps/web/lib/hooks/use-personal-mutations.ts`
     - `apps/web/lib/hooks/use-personal-actions.ts`
     - `apps/web/lib/hooks/use-modal-colaborador-edit.ts`
     - `apps/web/components/negocio/modales/ModalEditarColaborador.tsx`
     - `apps/web/components/negocio/personal/PersonalHorarioRow.tsx`
     - `apps/web/components/negocio/personal/PersonalModals.tsx`
     - `apps/web/components/negocio/personal/PersonalColaboradorActions.tsx`
     - `apps/web/components/negocio/personal/PersonalColaboradorCard.tsx`
     - `apps/web/components/negocio/personal/PersonalHorarios.tsx`
     - `apps/web/components/negocio/personal/PersonalDirectorio.tsx`
     - `apps/web/components/negocio/personal/PersonalColaboradorRow.tsx`

3. **Eliminación de auto-imports del barrel `@/lib/hooks` e inversiones de capa (`URG-23.2`):**
   - **Hooks desacoplados del barrel `@/lib/hooks`** (imports relativos directos a módulos vecinos):
     - `apps/web/lib/hooks/use-personal-mutations.ts` → `./use-confirm-dialog`, `./use-negocio-mutations`
     - `apps/web/lib/hooks/use-modal-colaborador-edit.ts` → `./use-negocio-mutations`
     - `apps/web/lib/hooks/use-horarios-especiales-state.ts` → `./use-negocio-horarios`
     - `apps/web/lib/hooks/use-modal-colaborador-create.ts` → `./use-negocio-mutations`
     - `apps/web/lib/hooks/use-modal-servicio-form.ts` → `./use-negocio-mutations`
     - `apps/web/lib/hooks/use-modal-sucursal-form.ts` → `./use-negocio-mutations`
     - `apps/web/lib/hooks/use-onboarding-form.ts` → `./use-auth-me`, `./use-negocio-queries`
     - `apps/web/lib/hooks/use-reportes-filters.ts` → `./use-negocio-queries`
     - `apps/web/lib/hooks/use-shell-actions.ts` → `./use-confirm-dialog`
     - `apps/web/lib/hooks/use-sucursales-mutations.ts` → `./use-negocio-mutations`, `./use-confirm-dialog`
   - **Inversiones de capa resueltas:**
     - `apps/web/lib/hooks/use-personal-actions.ts`: importa `ColaboradorCreadoPayload` desde `@/lib/utils/modal-colaborador-constants` en lugar de `@/components/negocio`.
     - `apps/web/lib/hooks/use-confirm-dialog.ts`: importa `ConfirmActionType`, `ConfirmDialogOptions` y `ConfirmDialogProps` desde `@/lib/types` en lugar de `@/components/ui/ConfirmDialog`, manteniendo sus re-exports públicos.
     - `apps/web/lib/utils/personal-colaboradores.ts`: reemplaza `ReturnType<typeof useProfesionales>` / `useCatalogo` desde `@/lib/hooks` por `{ profesionales?: Profesional[] }` y `{ data?: { profesionales?: Profesional[] } }` usando `Profesional` de `@/lib/types`.
     - `apps/web/lib/utils/dashboard-details.ts`: importa `AuthMeResponse` desde `@/lib/types` en lugar de `@/lib/hooks/use-auth-me`.
     - `apps/web/lib/utils/personal-role.ts`: define `export type RoleBadgeVariant = "grape" | "neutral" | "info"` en lugar de importar `BadgeVariant` desde `@/components/ui/Badge`.
   - **Nota sobre `apps/web/lib/hooks/use-register-brand.ts` (brecha de alcance):**
     - `use-register-brand.ts` (28 líneas) no forma parte de ningún ciclo SCC, pero mantiene `import { useAuthBrand } from "@/components/auth/AuthBrandContext"` porque `AuthBrandContext` es un `createContext` privado no exportado dentro de `apps/web/components/auth/AuthBrandContext.tsx` y `use-register-form.ts` lo invoca sin argumentos de setter (`useRegisterBrand(step)`). Eliminar esa inversión sin romper la actualización de copy en `/register` requiere mover o exponer `AuthBrandContext` en `components/auth/AuthBrandContext.tsx`, `AuthBentoGrid.tsx` y `app/(auth)/layout.tsx`, archivos prohibidos fuera del alcance de `T4`; por ello se dejó intacto para una tarea posterior con alcance sobre auth/context.

## Conteo de líneas (`wc -l`)

Todos los archivos cumplen estrictamente los límites de `REGLAS_FRONTEND.md` (`page.tsx <= 100`, `lib/hooks/* <= 100`, `lib/utils/* <= 100`, `components/* <= 150`):

- `apps/web/lib/types/index.ts`: 317
- `apps/web/app/(negocio)/personal/page.tsx`: 7
- `apps/web/lib/utils/personal-colaboradores.ts`: 75
- `apps/web/lib/utils/dashboard-details.ts`: 38
- `apps/web/lib/utils/personal-role.ts`: 18
- `apps/web/lib/hooks/use-personal-mutations.ts`: 80
- `apps/web/lib/hooks/use-personal-actions.ts`: 48
- `apps/web/lib/hooks/use-modal-colaborador-edit.ts`: 69
- `apps/web/lib/hooks/use-confirm-dialog.ts`: 96
- `apps/web/lib/hooks/use-register-brand.ts`: 28 (sin modificar)
- `apps/web/lib/hooks/use-horarios-especiales-state.ts`: 94
- `apps/web/lib/hooks/use-modal-colaborador-create.ts`: 80
- `apps/web/lib/hooks/use-modal-servicio-form.ts`: 88
- `apps/web/lib/hooks/use-modal-sucursal-form.ts`: 78
- `apps/web/lib/hooks/use-onboarding-form.ts`: 99
- `apps/web/lib/hooks/use-reportes-filters.ts`: 18
- `apps/web/lib/hooks/use-shell-actions.ts`: 59
- `apps/web/lib/hooks/use-sucursales-mutations.ts`: 90
- `apps/web/components/negocio/modales/ModalEditarColaborador.tsx`: 110
- `apps/web/components/negocio/personal/PersonalHorarioRow.tsx`: 38
- `apps/web/components/negocio/personal/PersonalModals.tsx`: 57
- `apps/web/components/negocio/personal/PersonalColaboradorActions.tsx`: 85
- `apps/web/components/negocio/personal/PersonalColaboradorCard.tsx`: 93
- `apps/web/components/negocio/personal/PersonalHorarios.tsx`: 84
- `apps/web/components/negocio/personal/PersonalDirectorio.tsx`: 76
- `apps/web/components/negocio/personal/PersonalColaboradorRow.tsx`: 98

## Salidas de verificación

1. **`grep -rn "@/app/(negocio)/personal/page" /home/localhostdiluk/Escritorio/Agendur/apps/web/lib /home/localhostdiluk/Escritorio/Agendur/apps/web/components`**
   - Resultado: `GREP_EXIT=1` (`0` ocurrencias).
2. **`cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit`**
   - Resultado: `TSC_EXIT=2` debido únicamente a `1` error ajeno a `T4` en `components/security/TurnstileWidget.tsx:4` (`error TS2724: '"@/lib/security/turnstile"' has no exported member named 'TURNSTILE_TEST_SITE_KEY'`, perteneciente a `T2` en Lote 1). `0` errores de TypeScript en todos los archivos de `T4`.
3. **`cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun run lint`**
   - Resultado: `LINT_EXIT=0` (`✖ 9 problems (0 errors, 9 warnings)`). `0` warnings en `use-personal-mutations.ts` y `0` warnings introducidos por `T4` (solo permanece el warning preexistente en `use-shell-actions.ts:47` sobre `window.location.assign()`).
4. **`cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/personal.test.tsx`**
   - Resultado: `TEST_EXIT=0` — `10 pass`, `0 fail`, `29 expect() calls`.
5. **`cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/confirm-dialog.test.tsx tests/query-hooks.test.ts`**
   - Resultado: `36 pass`, `0 fail`, `140 expect() calls`.
6. **Análisis Tarjan SCC del grafo de imports en `apps/web/{app,components,lib}`:**
   - Reducido de `SCC (42)` a `SCC (4)`: `['lib/hooks/index.ts', 'lib/hooks/use-cita-drawer-state.ts', 'lib/hooks/use-cita-manual-form.ts', 'lib/hooks/use-configuracion-form.ts']` (los 3 hooks restantes corresponden a `T9`, `T10` y `T12`), más el `SCC (2)` de `BookingPortal.tsx` (`T12`).
