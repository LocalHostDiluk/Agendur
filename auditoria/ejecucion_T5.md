# Ejecución de Tarea `T5` (Lote 1) — `URG-22` y `URG-25`

- **Fecha:** 2026-11-19 (UTC 2026-11-20)
- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **Plan de referencia:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L295-L329)

---

## 1. Cambios Realizados

### A. Eliminación de `/cards`, renombre `(beneificios)` → `(beneficios)` y limpieza de comentarios (`URG-22`)

1. **Verificación previa de referencias:**
   - Se leyeron los 4 archivos de `apps/web/app/(beneificios)/` antes de eliminarlos.
   - Se buscó en `apps/web/` (excluyendo `node_modules`, `.next`, `.turbo` y `tsconfig.tsbuildinfo`) cualquier referencia a `beneificios` o `/cards`; no se encontraron imports desde `(beneificios)` ni enlaces a `/cards` en componentes, hooks, páginas o tests.
   - Los enlaces públicos existentes (`Navbar.tsx` y `Footer.tsx`) apuntan a `/beneficios`, que queda preservada bajo `app/(beneficios)/beneficios/page.tsx`.
2. **Archivos eliminados (y directorios vacíos `(beneificios)/cards`, `(beneificios)/beneficios`, `(beneificios)`):**
   - `apps/web/app/(beneificios)/cards/layout.tsx`
   - `apps/web/app/(beneificios)/cards/page.tsx`
   - `apps/web/app/(beneificios)/layout.tsx`
   - `apps/web/app/(beneificios)/beneficios/page.tsx`
3. **Archivos creados:**
   - [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(beneficios)/layout.tsx): traslada `BeneficiosLayout` (`LayoutProps<"/">`) con el contenedor `<div className="w-full flex flex-col">{children}</div>`, sin los comentarios borrador (`// archivo de cards como referencia base de dj, mañana le continuo`, `// layout.`, `//<></>`).
   - [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(beneficios)/beneficios/page.tsx): traslada `metadata` y `BeneficiosPage` (`LandingLanguageProvider`, `Navbar`, `BenefitsSection`, `Footer`), sin los comentarios borrador (`// archivo de cards como referencia base de dj, mañana le continuo`, `// page.tsx`).
4. **Archivo modificado:**
   - [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/beneficios/index.ts): eliminadas las líneas `//DJ say:...` (líneas 1–3 y línea en blanco), conservando únicamente los 5 re-exports (`BenefitCard`, `BenefitsCTA`, `BenefitsGrid`, `BenefitsHeader`, `BenefitsSection`).

### B. Limpieza de contaminación global `mock.module` en `bun:test` (`URG-25`)

1. **Mocks completos de `@sentry/nextjs`:**
   - [processing-overlay.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/processing-overlay.test.tsx#L6-L10): ampliado `mock.module("@sentry/nextjs", ...)` a `{ captureException: mock(), captureMessage: mock(), init: mock() }`.
   - [errors.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/errors.test.tsx#L6-L10): ampliado `mock.module("@sentry/nextjs", ...)` a `{ captureException: mock(), captureMessage: mock(), init: mock() }`.
2. **Unificación de `mock.module("next/navigation", ...)` en los 7 archivos de test:**
   Todos exportan `usePathname` (conservando la ruta/variable propia de cada suite), `useSearchParams: () => new URLSearchParams()`, y `useRouter: () => ({ push: mock(), replace: mock(), prefetch: mock(), back: mock(), forward: mock(), refresh: mock() })`:
   - [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx#L6-L17) (`usePathname: () => "/dashboard"`).
   - [onboarding-ui.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/onboarding-ui.test.tsx#L6-L17) (`usePathname: () => "/onboarding"`).
   - [extended-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/extended-views.test.tsx#L7-L18) (`usePathname: () => "/configuracion"`).
   - [query-infrastructure.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/query-infrastructure.test.ts#L6-L17) (`usePathname: () => "/dashboard"`).
   - [shell.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell.test.ts#L8-L19) (`usePathname: () => currentPathname`).
   - [shell-navigation.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell-navigation.test.tsx#L9-L20) (`usePathname: () => currentPathname`).
   - [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts#L6-L17): ya contaba exactamente con la forma unificada (`usePathname: () => "/"`, `useSearchParams`, y los 6 métodos de `useRouter`), por lo que no requirió edición.

---

## 2. Observación sobre caché `.next/dev/types/`

- En la primera ejecución de `bunx next typegen && bunx tsc --noEmit`, `bunx next typegen` regeneró `.next/types/` sin errores, pero `tsconfig.json` también incluye `.next/dev/types/**/*.ts` y permanecían archivos generados obsoletos de una sesión previa de `next dev` que seguían referenciando `app/(beneificios)` y `/cards` (`TS2307` / `TS2344`).
- Se eliminó únicamente el directorio de caché gitignorado `apps/web/.next/dev/types` y se reejecutó `bunx next typegen && ... && bunx tsc --noEmit`, pasando con `exit 0`.

---

## 3. Verificación Final (tras la última edición)

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx next typegen` → `✓ Types generated successfully` (exit `0`).
2. `bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` → `21 pass, 0 fail`, `94 expect() calls` (exit `0`).
3. `bun test tests/errors.test.tsx tests/realtime.test.ts` → `20 pass, 0 fail`, `102 expect() calls` (exit `0`).
4. `bun test tests/processing-overlay.test.tsx tests/errors.test.tsx tests/query-infrastructure.test.ts tests/realtime.test.ts` → `48 pass, 0 fail`, `189 expect() calls` (exit `0`).
5. `bun test tests/dashboard-views.test.tsx tests/landing.test.ts tests/onboarding-ui.test.tsx tests/extended-views.test.tsx tests/query-infrastructure.test.ts tests/shell.test.ts tests/shell-navigation.test.tsx` → `83 pass, 0 fail`, `434 expect() calls` (exit `0`).
6. `bunx tsc --noEmit` → exit `0` (`0` errores).
7. `bunx eslint` sobre los archivos creados y los 10 archivos modificables de `T5` → exit `0`.
8. Verificación de ausencia de residuos:
   - `ls -la "app/(beneificios)"` → `No existe el archivo o el directorio`.
   - `grep -rn` por `beneificios`, `["']/cards`, `DJ say`, `archivo de cards` en `apps/web/` → `NO_LEFTOVERS`.
   - `git diff --check` sobre los archivos de `T5` → exit `0`.
