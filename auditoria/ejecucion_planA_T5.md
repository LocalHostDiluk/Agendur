# Ejecución de Tarea `T5` — Plan A (Lote 1)

- **ID de auditoría resuelto:** `INC-11`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L278-L319)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios implementados

1. **Fallbacks legales en backend ([apps/web/lib/backend/auth/validar-registro.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/auth/validar-registro.ts#L142-L145)):**
   - Actualizados `termsUrl` y `privacyUrl` por defecto de `"/terminos"` y `"/privacidad"` a `"/legal/terminos"` y `"/legal/privacidad"`, manteniendo `termsVersion` y `privacyVersion` con fallback `"v1"` y validación `isLegalUrl(...) === true`.
2. **Indexación SEO de páginas legales:**
   - En [apps/web/app/(landing)/legal/terminos/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/legal/terminos/page.tsx#L10) y [apps/web/app/(landing)/legal/privacidad/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/legal/privacidad/page.tsx#L15), cambiado `robots: { index: false, follow: false }` a `robots: { index: true, follow: true }`.
3. **Marco legal sin marcadores de borrador ([apps/web/components/landing/LegalDraftShell.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalDraftShell.tsx)):**
   - Eliminado el componente `PendingField` y toda referencia a `"Por completar:"`.
   - Cambiado el valor por defecto `lastUpdated` a `"Versión Vigente v1.0 · Septiembre 2026"` ([línea 12](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalDraftShell.tsx#L12)).
   - Reemplazada la nota del `<aside>` por `"Consultas legales y de privacidad: soporte@agendur.app y privacidad@agendur.app."` ([líneas 99-101](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalDraftShell.tsx#L99-L101)).
4. **Cláusulas definitivas y honestidad operativa en los 6 componentes legales:**
   - [LegalTermsServiceAndPlans.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalTermsServiceAndPlans.tsx): eliminado `PendingField`; §1 completada con operación en Estados Unidos Mexicanos bajo **Agendur** (`agendur.app`), sede operativa en Ciudad de México y domicilio electrónico oficial `soporte@agendur.app`; §2 y §4 actualizadas para describir agenda multi-sucursal, reservas públicas, políticas de cancelación y notificaciones por los canales habilitados en la cuenta (retirando promesas de cobro de anticipos en línea, recordatorios automáticos por WhatsApp, reportes exportables y tiempo real); §4 completada con cláusula de periodos prepagados no reembolsables salvo cobro duplicado o error imputable conforme a la LFPC y emisión de comprobantes fiscales vía `soporte@agendur.app`.
   - [LegalTermsConductAndLaw.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalTermsConductAndLaw.tsx): eliminado `PendingField`; §5 y §6 ajustadas sin afirmar cobro de anticipos en línea ni envío activo por WhatsApp; §7 completada con objetivo de disponibilidad mensual del **99.5%** (excluyendo mantenimientos programados e interrupciones de terceros) y tope de responsabilidad acumulado de **tres (3) meses** previos al evento (y retirando `"en tiempo real"` en monitoreo); §8 fijada en tribunales competentes de la **Ciudad de México**, Estados Unidos Mexicanos.
   - [LegalPrivacyIntroAndRoles.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyIntroAndRoles.tsx): eliminado `PendingField`; §1 completada con identidad del Responsable (**Agendur**, sede operativa en Ciudad de México y canal `privacidad@agendur.app`) y redacción de Encargado ajustada a canales habilitados en la cuenta.
   - [LegalPrivacyDataAndPurposes.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyDataAndPurposes.tsx): retiradas referencias a funcionamiento/sincronización `"en tiempo real"`, registro de anticipos en línea y recordatorios automatizados por WhatsApp/correo, describiendo agenda multi-sucursal, reservas públicas y notificaciones por los canales habilitados en la cuenta.
   - [LegalPrivacyProcessorsAndCookies.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyProcessorsAndCookies.tsx): reemplazada en `SUBPROCESSORS` (Supabase) la frase `"sincronización Realtime de citas y disponibilidad"` por `"almacenamiento seguro de agendas, sucursales y citas"`.
   - [LegalPrivacyArcoAndSecurity.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyArcoAndSecurity.tsx): eliminado `PendingField`; §7 completada con periodo de bloqueo de **12 meses** tras cancelación o baja de cuenta para obligaciones legales, fiscales y de auditoría antes de su supresión o anonimización definitiva.
5. **Pruebas unitarias agregadas ([apps/web/tests/landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts#L257-L345)):**
   - Añadido `describe("10. Documentos Legales (/legal/terminos y /legal/privacidad) y validarPayloadRegistro", ...)` verificando renderizado de `TermsPage` y `PrivacyPage` sin `"Por completar:"` ni `"Versión Preliminar"`, sin afirmaciones de WhatsApp/anticipos en línea/Realtime, `robots: { index: true, follow: true }`, y comportamiento de `validarPayloadRegistro` con los fallbacks `/legal/terminos` y `/legal/privacidad`.

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [apps/web/lib/backend/auth/validar-registro.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/auth/validar-registro.ts) | Modificado | 177 | `<= 250` |
| [apps/web/app/(landing)/legal/terminos/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/legal/terminos/page.tsx) | Modificado | 36 | `<= 100` |
| [apps/web/app/(landing)/legal/privacidad/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/legal/privacidad/page.tsx) | Modificado | 43 | `<= 100` |
| [apps/web/components/landing/LegalDraftShell.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalDraftShell.tsx) | Modificado | 123 | `<= 150` |
| [apps/web/components/landing/LegalTermsServiceAndPlans.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalTermsServiceAndPlans.tsx) | Modificado | 88 | `<= 150` |
| [apps/web/components/landing/LegalTermsConductAndLaw.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalTermsConductAndLaw.tsx) | Modificado | 117 | `<= 150` |
| [apps/web/components/landing/LegalPrivacyIntroAndRoles.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyIntroAndRoles.tsx) | Modificado | 80 | `<= 150` |
| [apps/web/components/landing/LegalPrivacyDataAndPurposes.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyDataAndPurposes.tsx) | Modificado | 135 | `<= 150` |
| [apps/web/components/landing/LegalPrivacyProcessorsAndCookies.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyProcessorsAndCookies.tsx) | Modificado | 129 | `<= 150` |
| [apps/web/components/landing/LegalPrivacyArcoAndSecurity.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyArcoAndSecurity.tsx) | Modificado | 91 | `<= 150` |
| [apps/web/tests/landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts) | Modificado | 347 | — |
| [auditoria/ejecucion_planA_T5.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T5.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/landing.test.ts tests/auth.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **47 pass, 0 fail, 271 expect() calls** (`tests/auth.test.ts`: 28 pass; `tests/landing.test.ts`: 19 pass).
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`).
2. ESLint focalizado en los 11 archivos de `T5`: **exit 0** (`0 errors, 0 warnings`).
3. Búsqueda `grep -rnE` en `legal/*/page.tsx`, `Legal*.tsx` y `validar-registro.ts` para `PendingField`, `Por completar`, `Versión Preliminar`, `Realtime`, `tiempo real`, `WhatsApp`, `anticipos en línea`, `anticipos online`, `"/terminos"`, `"/privacidad"`: **0 coincidencias (`CLEAN`)**.
4. `git diff --check` sobre los 11 archivos de `T5`: **exit 0** (sin problemas de espacios o formato).

## 4. Hallazgo importante fuera del alcance de `T5`

- El archivo preexistente [apps/web/tests/legal-drafts.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/legal-drafts.test.tsx) **no forma parte de la lista de archivos asignados a `T5`** y no fue modificado por prohibición explícita de alcance.
- Al ejecutar `bun test tests/legal-drafts.test.tsx`, sus **2 pruebas fallan** (`0 pass, 2 fail`) porque siguen afirmando el estado anterior de borrador (`expect(html).toContain("Por completar:")` y `robots: { index: false, follow: false }`). El coordinador debe actualizar o retirar ese archivo antes de correr la suite completa (`bun run test`).

---
- `Busqué: PendingField, LegalDraftShell, Por completar, Versión Preliminar, NEXT_PUBLIC_TERMS, NEXT_PUBLIC_PRIVACY, /legal/terminos, /legal/privacidad en apps/web (CodeGraph y grep)`
- `Reutilicé: components/landing/LegalDraftShell.tsx (LegalSectionItem), estilos existentes en LegalTermsServiceAndPlans.tsx y LegalPrivacyIntroAndRoles.tsx, helper renderWithTheme en tests/landing.test.ts`
- `Creé: auditoria/ejecucion_planA_T5.md — nota de cierre de T5 requerida`
- `Líneas por archivo: validar-registro.ts: 177, legal/terminos/page.tsx: 36, legal/privacidad/page.tsx: 43, LegalDraftShell.tsx: 123, LegalTermsServiceAndPlans.tsx: 88, LegalTermsConductAndLaw.tsx: 117, LegalPrivacyIntroAndRoles.tsx: 80, LegalPrivacyDataAndPurposes.tsx: 135, LegalPrivacyProcessorsAndCookies.tsx: 129, LegalPrivacyArcoAndSecurity.tsx: 91, tests/landing.test.ts: 347`
