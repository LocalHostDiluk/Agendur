# Bitácora de Ejecución — Ejecutor 2 (Frontend Suscripción Vencida y Accesibilidad)

- **Fecha:** `2026-11-22`
- **Plan de referencia:** [auditoria/PLAN_FIX_402_SUSCRIPCION.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_FIX_402_SUSCRIPCION.md) (Pasos 3, 4, 5 y Paso 6 Frontend)
- **Marco normativo verificado:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md), [Design-system.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md) y `modern-web-guidance` (`color`, `accessibility`, `html`).

---

## 1. Cambios Realizados

### Paso 3 — Propagación de `estaVencida` hacia Dashboard
1. **[apps/web/lib/utils/dashboard-details.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-details.ts)** (`65` líneas `<= 100`):
   - Se agregó `estaVencida?: boolean;` a `DashboardBannerDetailsOptions`.
   - Se implementó `isSuscripcionExpiredFallback(suscripcion)` como respaldo determinista cuando `options.estaVencida` no viene booleano (verificando `canceled`, `past_due`, `paused`, `trialing` con `trial_ends_at < Date.now()` o `current_period_end < Date.now()`).
   - Se retorna `estaVencida: resolvedEstaVencida` en `getDashboardBannerDetails`.
2. **[apps/web/app/(negocio)/dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx)** (`92` líneas `<= 100`):
   - Se pasa `estaVencida: suscripcionResponse?.data.esta_vencida` a `getDashboardBannerDetails`.
3. **[apps/web/components/negocio/dashboard/DashboardBanners.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardBanners.tsx)** (`77` líneas `<= 150`):
   - Se añadió `estaVencida?: boolean;` a `DashboardBannersProps` y se propagó a `<DashboardSubscriptionCard estaVencida={estaVencida} ... />`.

### Paso 4 — Estado vencido accesible en `DashboardSubscriptionCard.tsx`
4. **[apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx)** (`117` líneas `<= 150`):
   - Se añadió `estaVencida?: boolean;` a `DashboardSubscriptionCardProps`.
   - Se creó `resolveSubscriptionStatus(estado?: string, estaVencida?: boolean)` que prioriza `estaVencida === true` (`"trialing"` → `"Prueba vencida"` `danger`, `"canceled"` → `"Cancelado"` `neutral`, `"paused"` → `"En pausa"` `warning`, otros → `"Suscripción vencida"` `danger`) y preserva `SUBSCRIPTION_STATUS_MAP` cuando `!estaVencida`.
   - Se renderiza el aviso accesible `<p role="status" className="text-xs text-[var(--danger-text)] bg-danger-soft border border-danger/20 rounded-lg px-2.5 py-1.5">Tu periodo de prueba o plan venció. Renueva para agendar o editar citas.</p>` cuando `estaVencida === true`.
   - Se añadió `aria-hidden="true"` al icono SVG decorativo `ArrowUpRight`.

### Paso 5 — Estado vencido accesible en `ConfiguracionForm.tsx` y `ConfiguracionTabSuscripcion.tsx`
5. **[apps/web/components/negocio/configuracion/ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx)** (`143` líneas `<= 150`):
   - Se pasa `estaVencida={suscripcionData?.data.esta_vencida}` a `<ConfiguracionTabSuscripcion ... />`.
6. **[apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx)** (`139` líneas `<= 150`):
   - Se añadió `estaVencida?: boolean;` a `ConfiguracionTabSuscripcionProps`.
   - Se creó `resolveStatusBadge(estadoSuscripcion, estaVencida)` que devuelve `{ label: "Prueba vencida", variant: "danger" }` para `trialing` vencido y `{ label: "Suscripción vencida", variant: "danger" }` para `active` / `activa` / `past_due` vencidos, conservando intacto `SUBSCRIPTION_STATUS_BADGE` cuando `!estaVencida`.
   - Se renderiza aviso contextual accesible con `role="status"` y clases semánticas (`text-[var(--danger-text)] bg-danger-soft border border-danger/20`) cuando `estaVencida === true`.
   - Se añadió `aria-hidden="true"` a los iconos SVG decorativos (`Sparkles`, `CreditCard`, `ExternalLink`, `Check`).

### Paso 6 (Frontend) — Pruebas Unitarias
7. **[apps/web/tests/configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx)** (`791` líneas):
   - Se agregaron aserciones para `ConfiguracionTabSuscripcion` con `estaVencida={true}` y `estadoSuscripcion="trialing"` (`"Prueba vencida"`, `role="status"`) y `estadoSuscripcion="active"` (`"Suscripción vencida"`, `role="status"`), manteniendo intactas todas las pruebas y limpieza de timers/React Query existentes.
8. **[apps/web/tests/dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx)** (`559` líneas):
   - Se agregó prueba unitaria para `DashboardSubscriptionCard` con `estaVencida={true}` y `estado="trialing"`, verificando `"Prueba vencida"` y el aviso `role="status"`.

---

## 2. Verificación de Límites `wc -l` y Tests

| Archivo | `wc -l` | Límite | Estado |
|---|---:|---:|---|
| `apps/web/lib/utils/dashboard-details.ts` | `65` | `<= 100` | OK |
| `apps/web/app/(negocio)/dashboard/page.tsx` | `92` | `<= 100` | OK |
| `apps/web/components/negocio/dashboard/DashboardBanners.tsx` | `77` | `<= 150` | OK |
| `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx` | `117` | `<= 150` | OK |
| `apps/web/components/negocio/configuracion/ConfiguracionForm.tsx` | `143` | `<= 150` | OK |
| `apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx` | `139` | `<= 150` | OK |

- Ejecución de `bun test tests/configuracion.test.tsx tests/dashboard-views.test.tsx` en `apps/web`: **`32 pass, 0 fail, 192 expect() calls`**.

### Modern Web Guidance

- **`color`**: Reemplacé el estado ambiguo donde un trial o plan expirado conservaba un badge de éxito/informativo por la variante semántica `danger` acompañada de etiquetas explícitas (`"Prueba vencida"` / `"Suscripción vencida"`) y un párrafo descriptivo, evitando depender solo del color (`"Do not denote success/errors ONLY with color. Use icons or text (WCAG 1.4.1 Use of Color)."`).
- **`accessibility`**: Oculté del árbol de accesibilidad los iconos SVG decorativos (`ArrowUpRight`, `Sparkles`, `CreditCard`, `ExternalLink`, `Check`) mediante `aria-hidden="true"` y expuse el aviso contextual de expiración con `role="status"` (`"Apply aria-hidden="true" to decorative <svg> elements to prevent screen readers from announcing them."`).
- **`html`**: Estructuré las tarjetas de suscripción de Dashboard y Configuración para que tanto el texto del badge como el bloque de estado comuniquen semánticamente la expiración sin depender únicamente del estilo visual (`"DON'T convey state, interaction, or information using color alone."`).
