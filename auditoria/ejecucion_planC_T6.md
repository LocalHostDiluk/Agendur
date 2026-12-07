# Ejecución de Tarea `T6` — Plan C (Lote 2)

- **IDs de auditoría resueltos:** `MEJ-14`, `MEJ-03` (Landing: export muerto `FloatingNavbarWithCta` y bloques muertos `pricing` / `socialProof.testimonials` en `landing-i18n.ts`)
- **Especificación fuente:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L402-L439)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [Design-system.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/dise%C3%B1o/Design-system.md)

## 1. Verificación previa de solo lectura

- [legal-drafts.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/legal-drafts.test.tsx) (`49` líneas): verificado sin referencias a `FloatingNavbarWithCta`, `landingCopy.es.pricing`, `landingCopy.en.pricing`, `socialProof.testimonials` ni `"Foto pendiente"`.
- `apps/web/components/landing/index.ts`: no existe en el repositorio (`grep -rn` en `apps/web/` confirmó cero consumidores externos de `FloatingNavbarWithCta`, `landingCopy.*.pricing` y `landingCopy.*.socialProof.testimonials`).

## 2. Cambios implementados

1. **Capacidades verificables y limpieza de diccionario muerto en [landing-i18n.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/landing-i18n.ts) (`635` → `443` líneas):**
   - En `es.socialProof.metrics` y `en.socialProof.metrics`: sustituidas las métricas sin respaldo (`+500`, `-30%`, `12,000+`) por capacidades verificables del producto:
     - `es`: `24/7` (`"portal de reservas en línea"`), `Multi-sede` (`"horarios y equipo por sucursal"`), `0 empalmes` (`"bloqueo automático de turnos"`).
     - `en`: `24/7` (`"online booking portal"`), `Multi-branch` (`"schedules and staff per location"`), `0 overlaps` (`"automatic slot locking"`).
   - Eliminado el bloque muerto contradictorio `pricing` (`$29/$59/$119`) y el arreglo no consumido `socialProof.testimonials` tanto en `es` como en `en` (manteniendo `priceTitle`, consumido por `PricingSection.tsx`).
   - En `footer.columns.legal.links`: dejados únicamente `["Privacidad", "Términos de servicio"]` (`es`) y `["Privacy", "Terms of service"]` (`en`), retirando `"Seguridad"` / `"Security"`.

2. **Cabeceras de ticket risográfico en [SocialProofMarquee.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/SocialProofMarquee.tsx#L1-L100) (`88` → `100 <= 150` líneas):**
   - Reemplazado el bloque `<div role="img">Foto pendiente / Photo pending</div>` en las 3 tarjetas por una cabecera tipográfica de ticket risográfico con sello de folio (`#AG-01`, `#AG-02`, `#AG-03`), monograma de iniciales (`MT`, `IS`, `SM`) en tokens oficiales (`bg-grape text-paper`, `bg-flame text-ink`, `bg-mint text-ink`) y etiqueta de giro (`Estudio & salón`, `Clínica`, `Multi-sede` y sus equivalentes en inglés).
   - Ajustado el padding de cabecera (`px-7 pt-7 pb-5`) para evitar recortes por las muescas diagonales de `28px` en las esquinas superiores.

3. **Ancla del skip link en [app/(landing)/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/page.tsx#L20) (`50 <= 100` líneas):**
   - Cambiado `<main>` por `<main id="main-content">` para conectar el skip link `<a href="#main-content">` de `Navbar.tsx`.
   - *Nota observacional fuera de alcance:* [HeroSection.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/HeroSection.tsx#L31) (archivo no asignado a `T6`) también conserva `id="main-content"` en su `<h1>`; se deja intacto para respetar el aislamiento de archivos del Lote 2.

4. **Navegación multi-ruta y retiro de export muerto en [Navbar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Navbar.tsx#L13-L99) (`107` → `99 <= 150` líneas):**
   - Actualizados los enlaces de sección a `/#como-funciona`, `/#precios`, `/#diferenciadores` y `/#contacto` (junto a `/beneficios`) usando `next/link` para que funcionen desde rutas secundarias (`/beneficios`, `/legal/terminos`, `/legal/privacidad`) y pasen `@next/next/no-html-link-for-pages`.
   - Eliminado `export const FloatingNavbarWithCta = Navbar;` (`MEJ-03`).

5. **Reorganización de columnas y rutas en [Footer.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Footer.tsx#L8-L106) (`109` → `106 <= 150` líneas):**
   - Actualizadas las anclas de `sections` a `/#diferenciadores`, `/#como-funciona` y `/#contacto` usando `<Link>`.
   - Incorporado `<Link href="/beneficios" className="hover:text-flame">{t.nav.benefits}</Link>` dentro de la columna `Producto` (`sections[0]`).
   - En la columna `Legal`, conservados únicamente `<Link href="/legal/privacidad">` y `<Link href="/legal/terminos">`, retirando `/beneficios` de Legal y el `<span>` huérfano de `"Seguridad"`.

6. **Actualización de pruebas en [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts):**
   - Actualizado `1. Navbar Component` para verificar `href="#main-content"`, `href="/#como-funciona"`, `href="/#precios"`, `href="/beneficios"`, `href="/#diferenciadores"`, `href="/#contacto"` y la ausencia de `FloatingNavbarWithCta` en `Navbar.tsx`.
   - Actualizado `5. SocialProofMarquee Component` para validar `24/7`, `portal de reservas en línea`, `Multi-sede`, `horarios y equipo por sucursal`, `0 empalmes`, `bloqueo automático de turnos`, `#AG-01`..`#AG-03`, las métricas EN (`Multi-branch`, `0 overlaps`), la ausencia de `+500`, `-30%`, `12,000+`, `"Foto pendiente"` / `"Photo pending"`, y la eliminación de `pricing` y `socialProof.testimonials` en `landingCopy`.
   - Actualizados `8. CTASection y Footer Component` y `9. LandingPage Complete Integration` para verificar `<main id="main-content">`, enlaces `/#...`, `/beneficios` en `Producto` (antes de `Legal`), `/legal/privacidad`, `/legal/terminos` y la ausencia de `"Seguridad"` y `"Foto pendiente"`.

## 3. Conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---:|---|
| [SocialProofMarquee.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/SocialProofMarquee.tsx) | Modificado | 100 | `<= 150` |
| [Navbar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Navbar.tsx) | Modificado | 99 | `<= 150` |
| [Footer.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Footer.tsx) | Modificado | 106 | `<= 150` |
| [app/(landing)/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/page.tsx) | Modificado | 50 | `<= 100` |
| [landing-i18n.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/landing-i18n.ts) | Modificado | 443 | — |
| [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts) | Modificado | 390 | Test |
| [ejecucion_planC_T6.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planC_T6.md) | Creado | — | — |

## 4. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/landing.test.ts tests/legal-drafts.test.tsx`: **21 pass, 0 fail, 189 expect() calls** (2 archivos).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit`: **exit 0** (`0` errores).
3. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx eslint --max-warnings=0 components/landing/ lib/landing-i18n.ts "app/(landing)/page.tsx" tests/landing.test.ts`: **exit 0** (`0` errores, `0` warnings).
4. `grep -rn --exclude-dir=.next --exclude-dir=node_modules "Foto pendiente\|Photo pending\|FloatingNavbarWithCta" /home/localhostdiluk/Escritorio/Agendur/apps/web/`: únicamente aserciones negativas (`not.toContain`) dentro de `tests/landing.test.ts`.

---
- `Busqué: FloatingNavbarWithCta, Foto pendiente, Photo pending, landingCopy, main-content y consumidores en apps/web/`
- `Reutilicé: tokens risográficos y clases de globals.css, LandingLanguageContext, NavbarMobileDrawer y next/link`
- `Creé: auditoria/ejecucion_planC_T6.md — nota de ejecución de la tarea T6`
- `Líneas por archivo: SocialProofMarquee.tsx: 100, Navbar.tsx: 99, Footer.tsx: 106, app/(landing)/page.tsx: 50, landing-i18n.ts: 443, tests/landing.test.ts: 390`
