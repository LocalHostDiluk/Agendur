# Ejecución de Ajuste Puntual — `HeroSection.tsx` (ID duplicado `main-content`)

- **Origen:** Nota observacional de [ejecucion_planC_T6.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planC_T6.md#L27) tras agregar `id="main-content"` en `<main>` dentro de [app/(landing)/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/page.tsx#L20).

## 1. Hallazgo y cambio realizado

- En [HeroSection.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/HeroSection.tsx#L30-L32), el elemento `<section>` ya conservaba `id="top"` (línea 24) y era el `<h1>` quien mantenía `id="main-content"` junto con `tabIndex={-1}`, provocando dos elementos con `id="main-content"` en el DOM de la landing.
- Verificado en [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts#L90-L113) y el resto de `apps/web/` que ningún selector ni prueba depende de `id="main-content"`, `id="inicio"` o `tabIndex={-1}` en `HeroSection`.
- Retirados `id="main-content"` y `tabIndex={-1}` del `<h1>` en [HeroSection.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/HeroSection.tsx#L30-L32) (`87` → `83` líneas, dentro del límite `<= 150`).

## 2. Verificaciones ejecutadas tras la edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/landing.test.ts && bunx tsc --noEmit && bun run lint`: **exit 0** (`19 pass, 0 fail, 162 expect() calls`; `tsc --noEmit` sin errores; `eslint --max-warnings=0` sin errores ni warnings).
2. `grep -rn --exclude-dir=.next --exclude-dir=node_modules --exclude-dir=.turbo --exclude="*.tsbuildinfo" 'id="main-content"' /home/localhostdiluk/Escritorio/Agendur/apps/web/`: aparece únicamente en `app/(landing)/page.tsx:20` (`<main id="main-content">`) y en la aserción correspondiente de `tests/landing.test.ts:278` (nota: el directorio local `.next/server/app/index.html` de compilación previa aún contiene HTML cacheado previo a `T6`).
