# Dictamen de Revisión Independiente — Fix `HTTP 402` en `GET /api/negocio/citas` y Sincronización `esta_vencida`

- **Fecha:** `2026-11-23`
- **Plan auditado:** [auditoria/PLAN_FIX_402_SUSCRIPCION.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_FIX_402_SUSCRIPCION.md)
- **Bitácoras auditadas:**
  - [auditoria/ejecucion_fix_402_backend.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_fix_402_backend.md)
  - [auditoria/ejecucion_fix_402_frontend.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_fix_402_frontend.md)
- **Marco normativo:** [AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/AGENTS.md), [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md), [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md), [Design-system.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md) y `/modern-web-guidance` (`color`, `accessibility`, `html`).
- **Dictamen Global:** **APROBADA**

---

## 1. Tabla de Dictamen por Paso

| Paso | Alcance | Archivos Auditados | Evidencia de Cumplimiento | Dictamen |
|---|---|---|---|---|
| **Paso 1** | Permitir lectura (`GET`) en `/api/negocio/citas` manteniendo `assertActiveSubscription` en `POST` y `PATCH` | [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts#L39-L98) | `GET` (línea 41) usa `requireNegocioAccess("appointments:read")` sin `assertActiveSubscription`. `POST` (línea 66) y `PATCH` (línea 86) mantienen `getAuthenticatedNegocio("appointments:write")`, que exige `assertActiveSubscription(access.negocioId)`. | **APROBADA** |
| **Paso 2** | Unificar `esta_vencida` y `dias_restantes` en `getSubscriptionUsage` y completar proyección en `/api/auth/me` | [apps/web/lib/payments/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts#L110-L139), [apps/web/app/api/auth/me/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts#L78-L83) | `getSubscriptionUsage` calcula `finPeriodo` considerando `trial_ends_at` cuando `estado === "trialing"`, delega `estaVencida = !isSubscriptionActive(suscripcion)` y fuerza `diasRestantes = 0` si `estaVencida === true`. `/api/auth/me` proyecta `intervalo` y `trial_ends_at`. | **APROBADA** |
| **Paso 3** | Propagar `estaVencida` a `DashboardBanners` y `DashboardSubscriptionCard` | [apps/web/lib/utils/dashboard-details.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-details.ts#L13-L56), [apps/web/app/(negocio)/dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx#L41-L45), [apps/web/components/negocio/dashboard/DashboardBanners.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardBanners.tsx#L18-L73) | `getDashboardBannerDetails` recibe `estaVencida?: boolean` con fallback determinista `isSuscripcionExpiredFallback(suscripcion)`, `DashboardPage` pasa `suscripcionResponse?.data.esta_vencida` y `DashboardBanners` lo propaga a `DashboardSubscriptionCard`. | **APROBADA** |
| **Paso 4** | Actualizar `DashboardSubscriptionCard.tsx` con estado vencido accesible | [apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx#L22-L116) | `resolveSubscriptionStatus` mapea `estaVencida === true` a `"Prueba vencida"` (`trialing`, `variant="danger"`) o `"Suscripción vencida"` (`variant="danger"`), renderiza `<p role="status">` con tokens `--danger-text` / `bg-danger-soft` / `border-danger/20` y añade `aria-hidden="true"` a `<ArrowUpRight />`. | **APROBADA** |
| **Paso 5** | Actualizar `ConfiguracionForm.tsx` y `ConfiguracionTabSuscripcion.tsx` | [apps/web/components/negocio/configuracion/ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx#L109-L122), [apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx#L31-L127) | `ConfiguracionForm` pasa `estaVencida={suscripcionData?.data.esta_vencida}`. `ConfiguracionTabSuscripcion` resuelve `"Prueba vencida"` / `"Suscripción vencida"` con `variant="danger"`, renderiza aviso `role="status"` y añade `aria-hidden="true"` a `Sparkles`, `CreditCard`, `ExternalLink` y `Check`. | **APROBADA** |
| **Paso 6** | Actualizar y ampliar pruebas unitarias focales | [apps/web/tests/citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts#L293-L305), [apps/web/tests/payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts#L1308-L1394), [apps/web/tests/configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx#L479-L507), [apps/web/tests/dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx#L279-L294) | Cobertura completa de `200 OK` en `GET /api/negocio/citas` con suscripción expirada, `402 SUBSCRIPTION_EXPIRED` en `POST` y `PATCH /api/negocio/citas`, `esta_vencida` + `dias_restantes=0` en `getSubscriptionUsage` y renderizado accesible en Dashboard y Configuración sin alterar tests existentes. | **APROBADA** |

---

## 2. Verificación de Límites de Líneas (`wc -l`) y Funciones (`AGENTS.md §3`)

| Archivo | Categoría | `wc -l` | Límite Máximo | Funciones (`<= 60` líneas) | Estado |
|---|---|---:|---:|---|---|
| [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts) | `route.ts` | `98` | `150` | `GET` (20L), `POST` (15L), `PATCH` (15L) | **CUMPLE** |
| [apps/web/lib/payments/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts) | Módulo backend | `140` | `250` | `getPaymentAdapter` (13L), `countActiveResources` (51L), `getSubscriptionUsage` (51L) | **CUMPLE** |
| [apps/web/app/api/auth/me/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts) | `route.ts` | `143` | `150` | Handler único de ruta (`<= 150`) | **CUMPLE** |
| [apps/web/lib/utils/dashboard-details.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-details.ts) | Utilidad `.ts` | `65` | `100` | `isSuscripcionExpiredFallback` (22L), `getDashboardBannerDetails` (21L), `getDashboardCurrentAppointments` (8L) | **CUMPLE** |
| [apps/web/app/(negocio)/dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx) | `page.tsx` | `92` | `100` | `DashboardPage` (79L composición de vista) | **CUMPLE** |
| [apps/web/components/negocio/dashboard/DashboardBanners.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardBanners.tsx) | Componente `.tsx` | `77` | `150` | `DashboardBanners` (52L) | **CUMPLE** |
| [apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx) | Componente `.tsx` | `117` | `150` | `resolveSubscriptionStatus` (14L), `DashboardSubscriptionCard` (81L JSX) | **CUMPLE** |
| [apps/web/components/negocio/configuracion/ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx) | Componente `.tsx` | `143` | `150` | `ConfiguracionUsuariosConPermiso` (35L), `ConfiguracionForm` (82L JSX) | **CUMPLE** |
| [apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx) | Componente `.tsx` | `139` | `150` | `resolveStatusBadge` (11L), `ConfiguracionTabSuscripcion` (90L JSX) | **CUMPLE** |

---

## 3. Verificación de `/modern-web-guidance` (`color`, `accessibility`, `html`)

1. **`color` (`WCAG 1.4.1 Use of Color`):**
   - El estado de expiración ya no se comunica ni se contradice únicamente por color: cuando `estaVencida === true`, el `<Badge variant="danger">` cambia su etiqueta explícita a `"Prueba vencida"` o `"Suscripción vencida"` y se acompaña de un bloque descriptivo con tokens del Design System (`text-[var(--danger-text)] bg-danger-soft border border-danger/20`).
2. **`accessibility` (`role="status"` y `aria-hidden="true"` en SVGs decorativos):**
   - Los avisos de expiración en `DashboardSubscriptionCard.tsx` (línea 75) y `ConfiguracionTabSuscripcion.tsx` (línea 91) usan `role="status"` (región viva educada que no roba foco).
   - Todos los iconos SVG decorativos en ambos componentes (`ArrowUpRight`, `Sparkles`, `CreditCard`, `ExternalLink`, `Check`) tienen `aria-hidden="true"`.
3. **`html` (Semántica estructural):**
   - La expiración se expresa mediante texto semántico en el badge y en el párrafo `<p role="status">`, mantendo enlaces y botones de acción claros y accesibles.

---

## 4. Resultados de los Checks de Calidad Ejecutados

| Comando / Verificación | Resultado Obtenido | Estado |
|---|---|---|
| `bun run typecheck` | `next typegen && tsc --noEmit` → `✓ Types generated successfully`, **0 errores** (`10.15s`) | **PASS** |
| `bun run lint` | `eslint --max-warnings=0` → **0 errores, 0 warnings** (`18.08s`) | **PASS** |
| `cd apps/web && bun test` (Corrida 1/3) | **623 pass, 0 fail, 3676 `expect()` calls** en 51 archivos (`4.11s`) | **PASS** |
| `cd apps/web && bun test` (Corrida 2/3) | **623 pass, 0 fail, 3676 `expect()` calls** en 51 archivos (`6.79s`) | **PASS** |
| `cd apps/web && bun test` (Corrida 3/3) | **623 pass, 0 fail, 3676 `expect()` calls** en 51 archivos (`4.16s`) | **PASS** |
| `bun run build` (sandbox sin red) | `next build` (Next.js 16.3.4 Turbopack) → **42/42 rutas generadas, 0 errores** (`18.00s`) | **PASS** |
| Ciclos SCC (`apps/web/{app,components,lib}`) | Escaneo Tarjan SCC sobre `426` archivos `.ts`/`.tsx` (runtime + `import type`) → **0 ciclos SCC** | **PASS** |
| Frontera Cliente/Servidor | Escaneo de imports desde `"use client"`, `components/**` y `lib/hooks/**` hacia `lib/supabase/{admin,server}`, `lib/backend/**` y `lib/payments/**` → **0 violaciones** | **PASS** |
| `git diff --check` | Salida vacía (**0 errores de whitespace o conflictos**) | **PASS** |
