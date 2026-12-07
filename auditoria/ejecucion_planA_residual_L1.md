# Ejecución de Ajuste Residual — Plan A (Lote 1: `T1` y `T5`)

- **IDs de auditoría atendidos:** `INC-01` (enlace residual en `DashboardKpis.tsx`), `INC-16` (copy residual `"en tiempo real"` en `DashboardCitasEmpty.tsx`), `INC-11` (suite residual `tests/legal-drafts.test.tsx`)
- **Reportes origen:** [ejecucion_planA_T1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T1.md#L49-L52) y [ejecucion_planA_T5.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T5.md#L54-L57)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

## 1. Cambios implementados

1. **[DashboardKpis.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardKpis.tsx#L1-L69) (`INC-01` residual):**
   - La tarjeta `"Ingresos del mes"` muestra los ingresos calculados a partir de citas confirmadas/completadas (`getDashboardIncomeMetrics`), por lo que no corresponde a suscripción/facturación SaaS (`/configuracion?tab=suscripcion`) ni debe enlazar al módulo simulado deshabilitado `/pagos`.
   - Reemplazado `<Link href="/pagos"><span>Ver ingresos</span><ArrowUpRight ... /></Link>` por `Detalle` junto a `<PendingBadge label="Pronto" tooltip="Detalle de pagos e ingresos en desarrollo" />` (reutilizando [PendingBadge.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/PendingBadge.tsx)) y eliminados los imports sin uso `Link` y `ArrowUpRight`.
2. **[DashboardCitasEmpty.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasEmpty.tsx#L23-L26) (`INC-16` residual):**
   - Retirada la promesa `"en tiempo real"` en el estado vacío sin citas (`"Cuando tus clientes reserven citas a través de tu portal público, aparecerán listadas aquí."`).
3. **[legal-drafts.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/legal-drafts.test.tsx#L14-L49) (`INC-11` residual):**
   - Actualizadas ambas pruebas de `TermsPage` (`/legal/terminos`) y `PrivacyPage` (`/legal/privacidad`) para validar el estado definitivo vigente (`"Versión Vigente v1.0"`, `"Ciudad de México"`, `soporte@agendur.app`, `privacidad@agendur.app`), ausencia de `"Por completar:"`, `"Versión Preliminar"` y `"BORRADOR — NO VIGENTE"`, y metadatos `robots: { index: true, follow: true }`.

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [DashboardKpis.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardKpis.tsx) | Modificado | 127 | `<= 150` |
| [DashboardCitasEmpty.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasEmpty.tsx) | Modificado | 55 | `<= 150` |
| [legal-drafts.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/legal-drafts.test.tsx) | Modificado | 49 | — |
| [ejecucion_planA_residual_L1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_residual_L1.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/legal-drafts.test.tsx tests/landing.test.ts tests/dashboard-views.test.tsx tests/dashboard-visual-alignment.test.tsx && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **52 pass, 0 fail, 326 expect() calls** en 4 archivos (`legal-drafts.test.tsx`: 2 pass; `landing.test.ts`: 19 pass; `dashboard-views.test.tsx`: 12 pass; `dashboard-visual-alignment.test.tsx`: 19 pass).
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint` (`eslint`): **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx:36`, `lib/hooks/use-shell-actions.ts:47` y `tests/dashboard-visual-alignment.test.tsx:15`; 0 errores y 0 warnings en los 3 archivos modificados).

---
- `Busqué: Ver ingresos, /pagos, en tiempo real, DashboardKpis, DashboardCitasEmpty, legal-drafts.test.tsx en apps/web y auditoria/`
- `Reutilicé: components/ui/PendingBadge.tsx, componentes legales definitivos en app/(landing)/legal/{terminos,privacidad}/page.tsx`
- `Creé: auditoria/ejecucion_planA_residual_L1.md — nota de cierre solicitada para el ajuste residual de Lote 1`
- `Líneas por archivo: DashboardKpis.tsx: 127, DashboardCitasEmpty.tsx: 55, legal-drafts.test.tsx: 49`
