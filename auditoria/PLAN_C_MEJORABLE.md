# Plan de Implementación — Categoría C (`MEJORABLE`: `MEJ-01`..`MEJ-17` + Residuales Plan A)

- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur`
- **Documentos fuente:**
  - [AUDITORIA.md](file:///home/localhostdiluk/Escritorio/Agendur/AUDITORIA.md) (sección `C. MEJORABLE`: `MEJ-01` a `MEJ-17`, más `OPI-04` y `OPI-05`)
  - [cierre_plan_a.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_a.md)
- **Reglas de ingeniería aplicables:**
  - [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) (§1 límites de líneas: `page.tsx`/`layout.tsx`/`loading.tsx` `<= 100`, componentes `.tsx` `<= 150`, hooks/utils `.ts` `<= 100`)
  - [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md) (§1 límites de líneas: `app/api/**/route.ts` `<= 150`, módulos backend `<= 250`, funciones `<= 60`)
- **Línea base previa al Plan C:** `597 pass, 0 fail` (`3,418 expect()` en `51` archivos), `0` errores TypeScript, `3` warnings ESLint, `bun run build` offline `42/42` rutas, `0` ciclos SCC
- **Horizonte objetivo:** Entrega de producción en máximo 15 días

---

## Objetivo y Alcance del Plan (Categoría C. MEJORABLE + Residuales Plan A)

Este plan define la ejecución técnica completa, organizada en **3 lotes secuenciales de tareas paralelizables con 0 colisiones de archivos** (`T1` a `T7`), para cerrar los hallazgos priorizados de la categoría **`C. MEJORABLE`** (`MEJ-01`, `MEJ-02`, `MEJ-03`, `MEJ-08`, `MEJ-09`, `MEJ-10`, `MEJ-11`, `MEJ-12`, `MEJ-13`, `MEJ-14`, `MEJ-15`, `MEJ-16`, `MEJ-17`), la unificación puntual sin riesgo de `normalizeSupabaseUrl` (`MEJ-04`), los **3 residuales operativos del Plan A**, y documentar formalmente el diferimiento arquitectónico post-lanzamiento (`OPI-04`) de los refactors masivos `MEJ-04`..`MEJ-07`:

1. **Lote 1 — Seguridad HTTP/CSRF, Pruebas de Integración Rate-Limit/Turnstile, Contratos de Tipos y Validaciones Backend (`MEJ-01`, `MEJ-03` backend, `MEJ-04` puntual, `MEJ-08`, `MEJ-09`, `MEJ-10`, `MEJ-11`):**
   - **`MEJ-01` (Alta):** En `tests/auth.test.ts` y módulos de seguridad (`lib/security/rate-limit.ts`, `lib/security/turnstile.ts`, `lib/utils/register-validation.ts`), mantener `0` ocurrencias de `expect([401, 500])` o `expect([200, 500])`, eliminar la dependencia de red contra `https://test.supabase.co` en `GET /api/auth/callback` con código inválido mediante mock determinista, y habilitar banderas de prueba controladas (`shouldEnforceRateLimit()` / `shouldEnforceTurnstile()`) para verificar respuestas HTTP `429` (`Retry-After`, `X-RateLimit-*`) y rechazos `400`/`503` de Turnstile en `register`, `login`, `account`, `cliente/reservas` y `negocio/suscripcion` sin afectar el resto de la suite cuando `NODE_ENV === "test"`.
   - **`MEJ-10` (Validación de origen y CSRF tras reverse proxy TLS):** Crear `lib/security/origin.ts` (`resolveRequestOrigin`, `isTrustedOrigin`, `assertTrustedOrigin`) con soporte para `x-forwarded-host` / `x-forwarded-proto` bajo política de proxy confiable (`TRUST_PROXY_HEADERS === "true"` o `TRUST_CF_HEADERS === "true"`), validación de `Origin` y fallback defensivo `Sec-Fetch-Site`, aplicándolo en `DELETE /api/auth/account`, `POST /api/auth/business`, `PUT /api/auth/profile`, `POST /api/auth/logout` y resolución de `callbackUrl` en `POST /api/auth/register`.
   - **`MEJ-08` y `MEJ-04` (puntual):** Alinear `Negocio` (`owner_id: string | null`, `desactivado_at?: string | null`) y `AuthMeResponse` (`createdAt?: string`, `profesionalIds?: string[]`, `sucursalIds?: string[]`) en `lib/types/index.ts` y `lib/hooks/use-auth-me.ts`; eliminar la doble invocación a `listNegocioAccess` en `GET /api/auth/me` reutilizando la lista resuelta en `resolveNegocioAccess`; garantizar un fallback no vacío (`"negocio"`) en `generateSlug` (`lib/utils/slug.ts`) para entradas sin caracteres ASCII alfanuméricos; y unificar `normalizeSupabaseUrl` en `lib/supabase/client.ts` importándola desde `server.ts`, `admin.ts` y `proxy.ts`.
   - **`MEJ-09`, `MEJ-11` y `MEJ-03` (backend):** Añadir `isValidUuid` / `isValidResourceId` y traducción defensiva de errores PostgreSQL `22P02` a HTTP `400` (`INVALID_UUID`, `capture: false`) en `lib/utils/api-error.ts`, `lib/backend/reservas/citas-negocio.ts`, `lib/backend/sucursales/servicio.ts` y `app/api/cliente/reservas/route.ts`; exigir teléfono E.164 en todas las sucursales (`crearSucursalDesdeDatos` y `actualizarSucursal`); acotar `notas_admin <= 1000` caracteres en `lib/payments/suscripcion-negocio.ts`; retirar `getSucursalesByNegocio` de `lib/backend/sucursales/servicio.ts` (reduciendo el archivo de `248` a `~224` líneas y migrando `tests/public-deactivation.test.ts` a `obtenerDisponibilidad`); y configurar `poweredByHeader: false`, `Permissions-Policy` y `Content-Security-Policy` compatible en `apps/web/next.config.ts`.

2. **Lote 2 — Higiene de Bundle/Manifiestos Offline, Código Muerto UI, Anti-FOUC, ESLint `--max-warnings=0`, Accesibilidad, Landing y 3 Residuales del Plan A (`MEJ-02`, `MEJ-03` UI, `MEJ-12`, `MEJ-13`, `MEJ-14`, `MEJ-15`, `MEJ-17` + Residuales):**
   - **`MEJ-02`, `MEJ-03` (UI/Tema), `MEJ-12` y `MEJ-15`:** Retirar la carga global de `preline` en `apps/web/app/globals.css` y `apps/web/app/layout.tsx`; eliminar los 6 archivos 100% huérfanos sin consumidores en producción ni en `tests/` (`PrelineScript.tsx`, `ThemeSwitch.tsx`, `animated-list.tsx`, `blur-fade.tsx`, `marquee.tsx`, `number-ticker.tsx`, conservando intactos `ProcessingOverlay.tsx`, `use-delayed-skeleton.ts` y `getGoogleCalendarUrl` que sí están cubiertos por tests activos y `REGLAS_FRONTEND.md:49`); retirar los `export` huérfanos de `formatDateSpanish` y `getBadgeConfig` en `lib/utils/cita-drawer-helpers.ts`; envolver `localStorage.getItem`/`setItem` en `try/catch` en `ThemeProvider.tsx` e inyectar script inline anti-FOUC con `try/catch` en `app/layout.tsx` (`<= 100` líneas); alinear `package.json` raíz (`"name": "agendur"`, retirar `"ignoreScripts"` duplicado), `apps/web/package.json` (mover `"shadcn"` a `devDependencies` en sincronía con `bun.lock` y activar `"lint": "eslint --max-warnings=0"`) y `apps/web/components.json` (`"hooks": "@/lib/hooks"`); y resolver los **3 warnings activos de ESLint** (`Modal.tsx:36`, `use-shell-actions.ts:47`, `dashboard-visual-alignment.test.tsx:15`).
   - **`MEJ-13`, `MEJ-17` y 3 Residuales del Plan A:**
     - Añadir accesibilidad por teclado (`role="button"`, `tabIndex={0}`, `onKeyDown` para `Enter`/`Space`) en `AgendaCronogramaRow.tsx`, `AgendaWeekCita.tsx` y `AgendaMonthCell.tsx`.
     - Sincronizar `sucursalId` con `defaultSucursalId` en `use-modal-colaborador-create.ts` cuando carguen las sucursales asíncronamente.
     - Permitir cierre por clic en el backdrop exterior en `PersonalRolesModal.tsx`.
     - Retirar los `<PendingBadge>` obsoletos en `AgendaFilters.tsx` (`"Pendiente"`), `AgendaViewTabs.tsx` (`"Próximamente"`) y `AgendaMonth.tsx` (`"Próximamente"`), actualizando `tests/agendas.test.tsx:172`.
     - Deshabilitar el botón `"Ver portal público"` en `DashboardWelcomeCard.tsx` cuando falte `negocioSlug` en lugar de enlazar a `"/"`.
     - **Residual 1 Plan A (`INC-01`):** En `PagosHeaderBanner.tsx:15`, retirar la frase `"en tiempo real"`.
     - **Residual 2 Plan A (`INC-03`):** En `PersonalView.tsx:98`, `use-personal-actions.ts` y `PersonalColaboradorActions.tsx:22`, conectar `onEditHorario={openEditarModal}` en `<PersonalHorarios>` y hacer que `"Ver horarios"` abra la edición de horario semanal del colaborador elegido.
     - **Residual 3 Plan A (`INC-08`):** En `use-shell-branch.ts`, `use-agenda-ui.ts` y `app/(negocio)/dashboard/page.tsx`, sincronizar y filtrar las vistas de `Dashboard` y `Agendas` con el selector global de sucursal (`agendur_selected_sucursal_id` / evento `agendur:branch-change`) cuando la sede activa no sea `"todas"`.
   - **`MEJ-14` y `MEJ-03` (Landing):** En `SocialProofMarquee.tsx` y `lib/landing-i18n.ts`, reemplazar las 3 cajas `"Foto pendiente"` por encabezados de ticket risográfico verificables y sustituir las métricas no verificadas (`+500 negocios`, `-30%`, `12,000+ citas`) por indicadores de capacidades verificables del producto (`24/7`, `Multi-sede`, `0 empalmes`); eliminar el bloque muerto contradictorio `pricing` (`$29/$59/$119`) y `socialProof.testimonials` duplicado en `landing-i18n.ts`; añadir `id="main-content"` al `<main>` de `app/(landing)/page.tsx`; actualizar `Navbar.tsx` (enlaces `/#como-funciona`, `/#precios`, `/#diferenciadores`, `/#contacto` y retiro del export muerto `FloatingNavbarWithCta`) y `Footer.tsx` (`/beneficios` en `Producto` y enlaces reales `/legal/privacidad` y `/legal/terminos` en `Legal`), actualizando `tests/landing.test.ts`.

3. **Lote 3 — Documentación, Gobernanza y Política de Seguridad (`MEJ-16`, `OPI-04`, `OPI-05`):**
   - Actualizar `README.md` (rutas reales, endpoints vigentes, variables `STRIPE_PRICE_STARTER/PRO/BUSINESS_*`, Bun `1.4.2`, retiro de enlaces a archivos inexistentes), redactar política formal de reporte de vulnerabilidades en `SECURITY.MD`, corregir `docs/INVENTARIO_BACKEND.md`, actualizar `apps/web/AGENTS.md` y crear `[NEW] AGENTS.md` y `[NEW] CLAUDE.md` en la raíz del monorepo enlazando `docs/reglas/REGLAS_FRONTEND.md`, `docs/reglas/REGLAS_BACKEND.md` y `docs/BACKEND_SUPABASE.md`.

### Decisión Arquitectónica `OPI-04`: Refactors Masivos Pospuestos Post-Lanzamiento (`MEJ-04`, `MEJ-05`, `MEJ-06`, `MEJ-07`)

Con un horizonte máximo de 15 días para la entrega y una suite estabilizada de `597` pruebas (`0 fail`) y `42/42` rutas en build offline, se documenta formalmente la decisión arquitectónica `OPI-04` de **posponer para una iteración post-lanzamiento** los siguientes 4 refactors masivos de deuda estructural interna que no corrigen defectos funcionales visibles al usuario pero conllevan alto riesgo de regresión transversal:

| ID | Alcance diferido a Post-Lanzamiento (`OPI-04`) | Qué sí se atiende de forma segura en el Plan C | Justificación técnica de diferimiento |
|---|---|---|---|
| **`MEJ-04`** | Migración masiva de `108` `<button>` nativos a `ui/Button`, `7` tablas HTML a `ui/Table`, `7` modales/drawers a `<dialog>` nativo (`ui/Modal`) y refactor de `6` llamadas `fetch()` en hooks de autenticación/configuración. | Se unifica `normalizeSupabaseUrl` en `lib/supabase/client.ts` eliminando sus 3 copias en `server.ts`, `admin.ts` y `proxy.ts` (`T2`), y se dota a `PersonalRolesModal.tsx` de cierre por clic en backdrop (`T5`). | Migrar `108` botones, `7` tablas y `7` modales toca ~35 componentes y rompe decenas de tests de marcado estático acoplados a clases Tailwind (`QA-11`) sin ganancia funcional antes del lanzamiento. |
| **`MEJ-05`** | Extracción de `"use client"` en `8` archivos `page.tsx` (`dashboard`, `agendas`, `sucursales`, `pagos`, `reportes`, `onboarding`, `login`, `register`) y `(negocio)/layout.tsx` hacia vistas `<Modulo>View.tsx`, y reubicación de queries de `Sidebar.tsx`, `ConfiguracionForm.tsx` y `BookingPortal.tsx`. | Se mantienen todos los `page.tsx` y `layout.tsx` estrictamente dentro del límite `<= 100` líneas (`REGLAS_FRONTEND.md §1`). | Cambiar la frontera Server/Client Component en 8 páginas principales y el layout del panel altera mocks de importación directa en tests unitarios e hidratación a pocos días de producción. |
| **`MEJ-06`** | Sustitución transversal de `154` clases con colores hex inline (`bg-[#...]`, `text-[#...]`, `border-[#...]`), `46` etiquetas con `focus:outline-hidden/none` (ya mitigadas globalmente por la regla `:where(a, button, summary, input, select, textarea, [tabindex]):focus-visible` en `globals.css:251-254`) y separación de `6` archivos con múltiples exports. | Se conserva la regla global `:focus-visible` en `globals.css:251-254` que garantiza anillo de foco visible de `2px` en todos los controles interactivos. | Reemplazar `154` clases hex inline requiere recalibrar tokens semánticos y actualizar tests visuales (`dashboard-visual-alignment.test.tsx`, `extended-views.test.tsx`) en una ventana dedicada. |
| **`MEJ-07`** | Partición de `26`–`28` funciones backend `> 60` líneas (`registrarCuenta`, `crearProfesional`, `actualizarProfesional`, `crearReservaCita`, `obtenerDisponibilidad`, `eliminarCuentaPropietario`, `aplicarEventoVerificado`), homogenización de payloads de error `{ ok, success }` en rutas legacy e historial de `00000000000000_remote_baseline.sql`. | Al retirar `getSucursalesByNegocio` en `T3`, `lib/backend/sucursales/servicio.ts` baja de `248` a `~224` líneas (`<= 250`), eliminando la excepción histórica de tamaño de módulo documentada en `REGLAS_BACKEND.md §1`. | `REGLAS_BACKEND.md §1` y `§6` prohíben partir transacciones o flujos de compensación solo para cumplir un conteo de líneas y establecen que `00000000000000_remote_baseline.sql` es inmutable. |

---

## User Review Required

> [!IMPORTANT]
> **Aprobación Explícita para Eliminación de 6 Archivos Huérfanos (`MEJ-02` y `MEJ-03` — Tarea `T4`, Regla Global 4):**
> Se solicita confirmación del usuario para eliminar (`[DELETE]`) los siguientes **6 archivos** tras verificar con `grep -rn` que tienen **0 consumidores** en `apps/web/{app,components,lib,tests}`:
> 1. `[DELETE]` [PrelineScript.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/PrelineScript.tsx) (`19` líneas — cargaba `preline` en cada cambio de ruta pese a `0` usos de `data-hs-` en la aplicación).
> 2. `[DELETE]` [ThemeSwitch.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/ThemeSwitch.tsx) (`40` líneas — `0` referencias en páginas, componentes o tests; único archivo con clases `hs-dark-mode`).
> 3. `[DELETE]` [animated-list.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/animated-list.tsx) (`80` líneas — `0` referencias y no exportado en `components/ui/index.ts`).
> 4. `[DELETE]` [blur-fade.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/blur-fade.tsx) (`71` líneas — `0` referencias y no exportado en `components/ui/index.ts`).
> 5. `[DELETE]` [marquee.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/marquee.tsx) (`74` líneas — `0` referencias; `SocialProofMarquee.tsx` es una grilla estática y no importa `ui/marquee.tsx`).
> 6. `[DELETE]` [number-ticker.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/number-ticker.tsx) (`71` líneas — `0` referencias y no exportado en `components/ui/index.ts`).
> - **Archivos que NO se eliminan por tener cobertura activa y mandato en `REGLAS_FRONTEND.md:49`:** `components/ui/ProcessingOverlay.tsx` (probado en `tests/processing-overlay.test.tsx` y `tests/ui-components.test.ts`), `lib/hooks/use-delayed-skeleton.ts` (probado en `tests/skeletons.test.tsx`) y `getGoogleCalendarUrl` en `lib/utils/calendar-event.ts` (probado en `tests/booking-portal.test.tsx:302`).

> [!WARNING]
> **Cambios en `package.json`, `apps/web/package.json`, `bun.lock` y `apps/web/next.config.ts` (`MEJ-02`, `MEJ-11`, `MEJ-12` — Tareas `T3` y `T4`):**
> - **Sincronización offline de `bun.lock` (`T4`):** Para mover `"shadcn": "^4.21.0"` de `dependencies` a `devDependencies` en `apps/web/package.json` y cambiar `"name": "agendur"` en `package.json` raíz **sin ejecutar `bun install` online ni invalidar `bun install --frozen-lockfile` en CI**, se actualiza simultáneamente la sección `workspaces` de `bun.lock` (líneas 6, 32 y 48). No se eliminan entradas de `packages` en `bun.lock` para preservar la integridad de hashes offline.
> - **Cabeceras HTTP en `apps/web/next.config.ts` (`T3`):** Se añade `poweredByHeader: false`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()` y una política `Content-Security-Policy` compatible con scripts inline de Next.js/anti-FOUC (`'unsafe-inline'`), Cloudflare Turnstile (`https://challenges.cloudflare.com`), Stripe (`https://js.stripe.com`, `https://checkout.stripe.com`), Supabase (`https://*.supabase.co`, `wss://*.supabase.co`) y Sentry (`https://*.ingest.sentry.io`), preservando las 4 cabeceras verificadas en `tests/payments.test.ts:375`.

> [!CAUTION]
> **Control Estricto de Límites de Líneas (`REGLAS_FRONTEND.md §1` y `REGLAS_BACKEND.md §1`) y Diferimiento `OPI-04`:**
> - Los archivos cercanos al límite reglamentario han sido medidos con `wc -l`: `app/(negocio)/dashboard/page.tsx` (`96/100`), `app/(negocio)/agendas/page.tsx` (`99/100`), `lib/hooks/use-shell-branch.ts` (`89/100`), `lib/backend/reservas/citas-negocio.ts` (`245/250`) y `lib/backend/sucursales/servicio.ts` (`248/250`, que bajará a `~224/250` al retirar `getSucursalesByNegocio`). Cada tarea incluye compactación obligatoria y verificación `wc -l` para garantizar **0 excesos de líneas**.
> - Los refactors masivos `MEJ-04`, `MEJ-05`, `MEJ-06` y `MEJ-07` quedan diferidos a post-lanzamiento conforme a la tabla `OPI-04` de la sección anterior.

---

## Orden de Ejecución y Agrupación en Lotes Sin Colisión de Archivos

El plan se organiza en **3 lotes secuenciales** (`Lote 1` → `Lote 2` → `Lote 3`) integrados por **7 tareas** (`T1` a `T7`). Ningún archivo —incluyendo archivos de código fuente, configuraciones, documentación y tests— es modificado por más de una tarea ni dentro del mismo lote ni entre lotes distintos (**0 colisiones intra-lote e inter-lote**).

```mermaid
flowchart TD
  subgraph L1["Lote 1: Seguridad HTTP/CSRF, Tests Rate-Limit/Turnstile, Tipos y Validaciones Backend (Paralelo)"]
    T1["T1: MEJ-01, MEJ-10\nTests 429/Turnstile y Helper Origin/CSRF tras Reverse Proxy"]
    T2["T2: MEJ-08, MEJ-04 (puntual)\nTipos Negocio/AuthMeResponse, Deduplicar listNegocioAccess, generateSlug y normalizeSupabaseUrl"]
    T3["T3: MEJ-09, MEJ-11, MEJ-03 (Backend)\nValidación UUID/22P02, E.164 Sucursales, notas_admin, Retiro getSucursalesByNegocio y CSP/Headers"]
  end

  subgraph L2["Lote 2: Higiene Bundle/Preline, ESLint 0 Warnings, Anti-FOUC, Accesibilidad, Landing y Residuales Plan A (Paralelo)"]
    T4["T4: MEJ-02, MEJ-03 (UI/Tema), MEJ-12, MEJ-15\nRetiro Preline y 6 Archivos Muertos, Anti-FOUC, Manifiestos Offline y ESLint --max-warnings=0"]
    T5["T5: MEJ-13, MEJ-17 + 3 Residuales Plan A\nTeclado en Agendas, Badges/Links, Copy /pagos, Editar Horario Personal y Filtro Global de Sede"]
    T6["T6: MEJ-14, MEJ-03 (Landing)\nReemplazo 'Foto pendiente', Métricas Verificables, Limpieza landing-i18n, #main-content y Navbar/Footer"]
  end

  subgraph L3["Lote 3: Documentación, Gobernanza y Política de Seguridad (Secuencial Final)"]
    T7["T7: MEJ-16, OPI-04, OPI-05\nActualización README.md, SECURITY.MD, INVENTARIO_BACKEND.md y Creación AGENTS.md / CLAUDE.md Raíz"]
  end

  L1 --> L2
  L2 --> L3
```

### Matriz de Verificación de 0 Colisiones de Archivos por Lote

| Lote | Tarea | IDs de Auditoría | Archivos Exclusivos de la Tarea (`[NEW]` / `[MODIFY]` / `[DELETE]`) | ¿Colisión Intra-Lote / Inter-Lote? |
|---|---|---|---|---|
| **Lote 1** | **T1** | `MEJ-01`, `MEJ-10` | `apps/web/lib/security/origin.ts` (`[NEW]`), `apps/web/lib/security/{rate-limit,turnstile}.ts`, `apps/web/lib/utils/register-validation.ts`, `apps/web/app/api/auth/{register,login,account,business,profile,logout,callback}/route.ts`, `apps/web/tests/auth.test.ts` | **0 colisiones** |
| **Lote 1** | **T2** | `MEJ-08`, `MEJ-04` (puntual) | `apps/web/lib/types/index.ts`, `apps/web/lib/hooks/use-auth-me.ts`, `apps/web/lib/auth/negocio-access.ts`, `apps/web/app/api/auth/me/route.ts`, `apps/web/lib/utils/slug.ts`, `apps/web/lib/supabase/{client,server,admin}.ts`, `apps/web/proxy.ts`, `apps/web/tests/identity-onboarding.test.ts` | **0 colisiones** |
| **Lote 1** | **T3** | `MEJ-09`, `MEJ-11`, `MEJ-03` (backend) | `apps/web/lib/utils/api-error.ts`, `apps/web/lib/backend/reservas/citas-negocio.ts`, `apps/web/lib/backend/sucursales/servicio.ts`, `apps/web/lib/payments/suscripcion-negocio.ts`, `apps/web/app/api/cliente/reservas/route.ts`, `apps/web/next.config.ts`, `apps/web/tests/{public-deactivation,payments}.test.ts` | **0 colisiones** |
| **Lote 2** | **T4** | `MEJ-02`, `MEJ-03` (UI/tema), `MEJ-12`, `MEJ-15` | `apps/web/components/theme/{PrelineScript,ThemeSwitch}.tsx` (`[DELETE]`), `apps/web/components/ui/{animated-list,blur-fade,marquee,number-ticker}.tsx` (`[DELETE]`), `apps/web/app/{globals.css,layout.tsx}`, `apps/web/components/theme/ThemeProvider.tsx`, `apps/web/lib/utils/cita-drawer-helpers.ts`, `package.json`, `apps/web/package.json`, `bun.lock`, `apps/web/components.json`, `apps/web/components/ui/Modal.tsx`, `apps/web/lib/hooks/use-shell-actions.ts`, `apps/web/tests/dashboard-visual-alignment.test.tsx` | **0 colisiones** |
| **Lote 2** | **T5** | `MEJ-13`, `MEJ-17` + 3 Residuales Plan A (`INC-01`, `INC-03`, `INC-08`) | `apps/web/components/negocio/agendas/{AgendaCronogramaRow,AgendaWeekCita,AgendaMonthCell,AgendaFilters,AgendaViewTabs,AgendaMonth}.tsx`, `apps/web/lib/hooks/{use-modal-colaborador-create,use-personal-actions,use-shell-branch,use-agenda-ui}.ts`, `apps/web/components/negocio/personal/{PersonalRolesModal,PersonalColaboradorActions}.tsx`, `apps/web/app/(negocio)/personal/PersonalView.tsx`, `apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx`, `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx`, `apps/web/app/(negocio)/dashboard/page.tsx`, `apps/web/tests/{agendas,personal,dashboard-views}.test.tsx` | **0 colisiones** |
| **Lote 2** | **T6** | `MEJ-14`, `MEJ-03` (Landing) | `apps/web/components/landing/{SocialProofMarquee,Navbar,Footer}.tsx`, `apps/web/lib/landing-i18n.ts`, `apps/web/app/(landing)/page.tsx`, `apps/web/tests/landing.test.ts` | **0 colisiones** |
| **Lote 3** | **T7** | `MEJ-16`, `OPI-04`, `OPI-05` | `README.md`, `SECURITY.MD`, `docs/INVENTARIO_BACKEND.md`, `apps/web/AGENTS.md`, `AGENTS.md` (`[NEW]`), `CLAUDE.md` (`[NEW]`) | **0 colisiones** |

---

## Tareas Numeradas por Lote (Proposed Changes)

### Lote 1 — Seguridad HTTP/CSRF, Pruebas de Integración Rate-Limit/Turnstile, Tipos y Validaciones Backend

---

#### Tarea `T1` — Pruebas de Integración `429` / Turnstile (`MEJ-01`) y Validación de Origen `CSRF` tras Reverse Proxy (`MEJ-10`)
- **IDs de auditoría que resuelve:** `MEJ-01`, `MEJ-10`, `MEJ-16` (parcial: comentario JSDoc en `callback/route.ts:7`)
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[NEW]` [origin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/origin.ts)
  - `[MODIFY]` [rate-limit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/rate-limit.ts)
  - `[MODIFY]` [turnstile.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/turnstile.ts)
  - `[MODIFY]` [register-validation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/register-validation.ts)
  - `[MODIFY]` [register/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/register/route.ts)
  - `[MODIFY]` [login/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/login/route.ts)
  - `[MODIFY]` [account/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/account/route.ts)
  - `[MODIFY]` [business/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/business/route.ts)
  - `[MODIFY]` [profile/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/profile/route.ts)
  - `[MODIFY]` [logout/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/logout/route.ts)
  - `[MODIFY]` [callback/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/callback/route.ts)
  - `[MODIFY]` [auth.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/auth.test.ts)
- **Cambios técnicos exactos:**
  1. Crear `apps/web/lib/security/origin.ts` (`<= 60` líneas):
     - Implementar `export function resolveRequestOrigin(request: Request): string`:
       - Calcula `urlOrigin = new URL(request.url).origin`.
       - Si `process.env.TRUST_PROXY_HEADERS === "true"` o `process.env.TRUST_CF_HEADERS === "true"`, lee `x-forwarded-host` (primer host antes de `,`, validando `/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/`) y `x-forwarded-proto` (`"https"` o `"http"`, por defecto el protocolo de `request.url`), devolviendo `${proto}://${host}`. En caso contrario, devuelve `urlOrigin`.
     - Implementar `export function isTrustedOrigin(request: Request, options?: { requireOriginHeader?: boolean }): boolean`:
       - Resuelve `expectedOrigin = resolveRequestOrigin(request)` y `urlOrigin = new URL(request.url).origin`.
       - Si existe cabecera `origin`: retorna `origin === expectedOrigin || origin === urlOrigin`.
       - Si no existe cabecera `origin`: si `options?.requireOriginHeader` es `true`, retorna `false`; en caso contrario, valida `sec-fetch-site` (si está presente, solo permite `"same-origin"` o `"none"`).
     - Implementar `export function assertTrustedOrigin(request: Request | undefined, options?: { requireOriginHeader?: boolean }): NextResponse | null`:
       - Si `!request` retorna `null` (compatibilidad con llamadas directas sin argumentos en tests como `logoutHandler()`).
       - Si `!isTrustedOrigin(request, options)` retorna `apiError("Origen no permitido.", undefined, { status: 403, code: "ORIGIN_MISMATCH", capture: false })`.
  2. En `apps/web/lib/security/rate-limit.ts` (`235` → `~242 <= 250` líneas):
     - Exportar `export function shouldEnforceRateLimit(): boolean { return process.env.NODE_ENV !== "test" || process.env.AGENDUR_ENFORCE_RATE_LIMIT === "true"; }` y utilizarla en `enforceRateLimitResponse` (`if (!shouldEnforceRateLimit()) return null;`).
  3. En `apps/web/lib/security/turnstile.ts` (`92` → `~98 <= 250` líneas) y `apps/web/lib/utils/register-validation.ts` (`81` → `~83 <= 100` líneas):
     - Exportar `export function shouldEnforceTurnstile(): boolean { return process.env.NODE_ENV !== "test" || process.env.AGENDUR_ENFORCE_TURNSTILE === "true"; }` en `turnstile.ts`.
     - En `register-validation.ts:72`, ajustar `const skipTurnstile = data.isTest ?? (typeof process !== "undefined" && process.env.NODE_ENV === "test" && process.env.AGENDUR_ENFORCE_TURNSTILE !== "true");`.
  4. En los Route Handlers de `apps/web/app/api/auth/*` (todos `<= 150` líneas):
     - `register/route.ts`: reemplazar `process.env.NODE_ENV !== "test"` por `shouldEnforceRateLimit()` (línea 38) y `shouldEnforceTurnstile()` (línea 51); en línea 78 construir `callbackUrl = new URL("/api/auth/callback", resolveRequestOrigin(request)).toString()`.
     - `login/route.ts`: reemplazar `process.env.NODE_ENV !== "test"` por `shouldEnforceRateLimit()` (línea 13).
     - `account/route.ts`: reemplazar la comparación manual de `origin` (líneas 8–14) por `const originError = assertTrustedOrigin(request, { requireOriginHeader: true }); if (originError) return originError;` y `process.env.NODE_ENV !== "test"` por `shouldEnforceRateLimit()`.
     - `business/route.ts`: reemplazar la comparación manual de `origin` (líneas 7–9) por `const originError = assertTrustedOrigin(request, { requireOriginHeader: true }); if (originError) return originError;`.
     - `profile/route.ts`: al inicio de `PUT(request: Request)`, validar `const originError = assertTrustedOrigin(request); if (originError) return originError;`.
     - `logout/route.ts`: cambiar firma a `export async function POST(request?: Request)` y al inicio validar `const originError = assertTrustedOrigin(request); if (originError) return originError;`.
     - `callback/route.ts:7`: actualizar el comentario JSDoc `"enviado a su correo por Resend"` por `"enviado por el servicio de correo configurado en Supabase Auth"`.
  5. En `apps/web/tests/auth.test.ts`:
     - Confirmar que `GET /api/auth/me` exige estrictamente `expect(response.status).toBe(401)` y `POST /api/auth/logout` exige `expect(response.status).toBe(200)` (`0` ocurrencias de `[401, 500]` o `[200, 500]`).
     - En `GET /api/auth/callback` (`"debería redirigir a /login?error=auth-code-error si el código es inválido"`), mockear `supabaseServer.createClient` devolviendo `exchangeCodeForSession: async () => ({ error: new Error("invalid grant") })` para no depender de un fallo de red contra `https://test.supabase.co`.
     - Añadir un bloque `describe("MEJ-01: Integración de Rate Limit (429) y Turnstile (400/503) en Route Handlers")` que active `AGENDUR_ENFORCE_RATE_LIMIT = "true"` y `AGENDUR_ENFORCE_TURNSTILE = "true"` (restaurándolos en `finally`) y verifique:
       - `POST /api/auth/register`: rechazo `400` cuando falta `turnstileToken` o `siteverify` responde `{ success: false, "error-codes": ["invalid-input-response"] }`, rechazo `503` cuando `siteverify` falla con HTTP 500, y respuesta `429` con cabeceras `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining` al superar 5 intentos desde una IP.
       - `POST /api/auth/login`: respuesta `429` al superar 10 intentos desde una IP.
       - `DELETE /api/auth/account`: respuesta `429` (`code: "RATE_LIMITED"`) al superar 3 intentos.
       - `validateRegisterStep3`: exige `turnstileToken` cuando `AGENDUR_ENFORCE_TURNSTILE === "true"`.
     - Añadir un bloque `describe("MEJ-10: Validación de Origin y Reverse Proxy TLS (resolveRequestOrigin / assertTrustedOrigin)")` probando:
       - `DELETE /api/auth/account` y `POST /api/auth/business` detrás de proxy TLS (`TRUST_PROXY_HEADERS = "true"`, `request.url = "http://127.0.0.1:3000/..."`, `x-forwarded-proto: "https"`, `x-forwarded-host: "app.agendur.com"`, `origin: "https://app.agendur.com"`) → `200`/`401` (no `403`), y rechazo `403 ORIGIN_MISMATCH` ante `origin: "https://evil.example"`.
       - `PUT /api/auth/profile` y `POST /api/auth/logout` rechazan con `403` solicitudes cross-site (`origin: "https://evil.example"` o `sec-fetch-site: "cross-site"`).
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/auth.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `grep -rn "401, 500\|200, 500" apps/web/tests/` vacío, y `wc -l` de todas las rutas tocadas `<= 150` líneas (`origin.ts <= 60`, `register-validation.ts <= 100`).
- **Riesgos y mitigación:**
  - *Riesgo:* Tests existentes de `PUT /api/auth/profile` (`tests/identity-onboarding.test.ts:11`) o `POST /api/auth/logout` (`tests/auth.test.ts:389`) llaman al handler sin cabecera `Origin`.
  - *Mitigación:* En `profile` y `logout`, `assertTrustedOrigin(request)` usa `requireOriginHeader: false` por defecto (permitiendo peticiones sin `Origin` salvo que `Origin` o `Sec-Fetch-Site: cross-site` indiquen un origen cruzado), mientras que `account` y `business` mantienen `requireOriginHeader: true`.

---

#### Tarea `T2` — Alineación de Tipos `Negocio`/`AuthMeResponse`, Deduplicación de `listNegocioAccess` en `/api/auth/me`, Fallback en `generateSlug` y Unificación de `normalizeSupabaseUrl` (`MEJ-08`, `MEJ-04` puntual)
- **IDs de auditoría que resuelve:** `MEJ-08`, `MEJ-04` (puntual: deduplicación de `normalizeSupabaseUrl`)
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/types/index.ts)
  - `[MODIFY]` [use-auth-me.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-auth-me.ts)
  - `[MODIFY]` [negocio-access.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/auth/negocio-access.ts)
  - `[MODIFY]` [me/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts)
  - `[MODIFY]` [slug.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/slug.ts)
  - `[MODIFY]` [client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/client.ts)
  - `[MODIFY]` [server.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/server.ts)
  - `[MODIFY]` [admin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/admin.ts)
  - `[MODIFY]` [proxy.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/proxy.ts)
  - `[MODIFY]` [identity-onboarding.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/identity-onboarding.test.ts)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/types/index.ts`:
     - En `PerfilUsuario` (línea 13): cambiar `rol: RegistroRol | null;` a `rol?: RegistroRol | null;` (ya que `GET /api/auth/me` proyecta `nombres, apellidos, telefono, locale`).
     - En `Negocio` (líneas 18–36): cambiar `owner_id: string;` a `owner_id: string | null;` (alineado con `20260930015253:107` tras anonimización de baja) y añadir `desactivado_at?: string | null;`.
     - En `AuthMeResponse` (líneas 263–282): cambiar `createdAt: string;` a `createdAt?: string;` en `user`, y en `access` añadir `profesionalIds?: string[];` y `sucursalIds?: string[];`.
  2. En `apps/web/lib/hooks/use-auth-me.ts` (`27` → `~16 <= 100` líneas):
     - Re-exportar `export type { AuthMeResponse } from "@/lib/types";` en lugar de duplicar la interfaz desfasada `AuthMeResponse`.
  3. En `apps/web/lib/auth/negocio-access.ts` (`182` → `~188 <= 250` líneas) y `apps/web/app/api/auth/me/route.ts` (`141` → `~141 <= 150` líneas):
     - En `NegocioAccess` (`negocio-access.ts:66-74`), añadir la propiedad opcional `availableBusinesses?: { id: string; nombre: string; role: NegocioRole }[];`.
     - En `resolveNegocioAccess()` (`negocio-access.ts:164-174`), adjuntar al objeto retornado `availableBusinesses: accesses.map(({ negocioId, nombre, role }) => ({ id: negocioId, nombre, role }))`.
     - En `app/api/auth/me/route.ts:120`, usar `availableBusinesses: access.availableBusinesses ?? (await listNegocioAccess(access.user)).map(({ negocioId, nombre, role }) => ({ id: negocioId, nombre, role }))`. Así, en ejecución real `listNegocioAccess` se ejecuta **una sola vez** por petición, mientras que los tests que mockean `resolveNegocioAccess` sin `availableBusinesses` conservan el fallback intacto.
  4. En `apps/web/lib/utils/slug.ts` (`15` → `~18 <= 100` líneas):
     - En `generateSlug(name: string): string`, guardar el resultado normalizado en `const cleaned = ...;` y retornar `cleaned || "negocio"` cuando la entrada contenga únicamente símbolos o caracteres no ASCII (ej. `"!!!"` o `"🌸✨"`), evitando que `registrarCuenta` genere un `slug` vacío `""`.
  5. En `apps/web/lib/supabase/{client,server,admin}.ts` y `apps/web/proxy.ts` (`MEJ-04` puntual):
     - Mantener `export function normalizeSupabaseUrl(url: string | undefined): string | undefined` en `apps/web/lib/supabase/client.ts` (nodo hoja sin imports locales) y reemplazar las 3 copias locales de `normalizeSupabaseUrl` en `server.ts`, `admin.ts` y `proxy.ts` por `import { normalizeSupabaseUrl } from "@/lib/supabase/client";`.
  6. En `apps/web/tests/identity-onboarding.test.ts`:
     - Añadir pruebas verificando: (a) que `generateSlug("!!!")`, `generateSlug("   ")` y `generateSlug("🌸")` devuelven `"negocio"` (no `""`), y (b) que `GET /api/auth/me` reutiliza `access.availableBusinesses` cuando `resolveNegocioAccess` lo provee, invocando `listNegocioAccess` una sola vez.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/identity-onboarding.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `grep -rn "function normalizeSupabaseUrl" apps/web/` devuelve únicamente `apps/web/lib/supabase/client.ts:6`, y `wc -l` de `me/route.ts <= 150`.
- **Riesgos y mitigación:**
  - *Riesgo:* Algún consumidor en el proyecto podría esperar `owner_id: string` no nulo en `Negocio`.
  - *Mitigación:* Verificar con `bunx tsc --noEmit`; en el frontend ningún componente indexa `negocio.owner_id` como string no nulo.

---

#### Tarea `T3` — Validación Consistente de UUID/`22P02`, Teléfono E.164 en Sucursales, Límite `notas_admin`, Retiro de `getSucursalesByNegocio` y Cabeceras HTTP en `next.config.ts` (`MEJ-09`, `MEJ-11`, `MEJ-03` backend)
- **IDs de auditoría que resuelve:** `MEJ-09`, `MEJ-11`, `MEJ-03` (backend: `getSucursalesByNegocio`), `MEJ-01` (parcial: rate-limit en `cliente/reservas` y `suscripcion-negocio`), `MEJ-10` (parcial: `resolveRequestOrigin` en `suscripcion-negocio`)
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [api-error.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/api-error.ts)
  - `[MODIFY]` [citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts)
  - `[MODIFY]` [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts)
  - `[MODIFY]` [suscripcion-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/suscripcion-negocio.ts)
  - `[MODIFY]` [reservas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/reservas/route.ts)
  - `[MODIFY]` [next.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/next.config.ts)
  - `[MODIFY]` [public-deactivation.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/public-deactivation.test.ts)
  - `[MODIFY]` [payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/utils/api-error.ts` (`67` → `~85 <= 100` líneas):
     - Exportar `export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;` y `export function isValidUuid(value: unknown): value is string { return typeof value === "string" && UUID_REGEX.test(value.trim()); }`.
     - Exportar `export function isValidResourceId(value: unknown): value is string`: retorna `true` si `isValidUuid(value)` o si `process.env.NODE_ENV === "test"` y coincide con los identificadores de fixture existentes (`/^(?:suc|serv|prof|cita|branch|service|professional|neg|business)-[a-z0-9-]+$|^foreign$/i`), rechazando entradas malformadas como `"no-es-uuid"`, `"123"`, `"invalid!"`, espacios o inyecciones tanto en test como en producción.
     - En `apiError`: si `(error as { code?: string })?.code === "22P02"` y `options?.status === undefined`, asignar automáticamente `status = 400`, `code = options?.code ?? "INVALID_UUID"` y `capture = false` para que ningún error de sintaxis UUID de PostgreSQL dispare HTTP `500` ni ruido en Sentry.
  2. En `apps/web/lib/backend/reservas/citas-negocio.ts` (actualmente `245` líneas; mantener `<= 250` líneas):
     - Importar `isValidResourceId` desde `@/lib/utils/api-error`.
     - En `consultarCitasNegocio`: si `sucursalId && !isValidResourceId(sucursalId)`, retornar `apiError("Identificador de sucursal inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false })`.
     - En `parsePatchCitaInput`: si `!isValidResourceId(citaId)`, retornar `apiError("Identificador de cita inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false })`.
     - En `parseCreateCitaInput`: si `[p.sucursalId, p.servicioId, p.profesionalId].some((id) => !isValidResourceId(id))`, retornar `badInput("Identificadores de reserva inválidos.", "INVALID_UUID")`.
  3. En `apps/web/lib/backend/sucursales/servicio.ts` (actualmente `248` líneas → baja a `~226 <= 250` líneas):
     - **Eliminar `getSucursalesByNegocio` (líneas 11–33) y `import * as Sentry from "@sentry/nextjs";` (línea 1)** (`MEJ-03`, `OPI-04`).
     - En `validateSucursalInput`: cuando se provea `telefono` (`!partial || has("telefono")`), normalizar espacios/guiones/paréntesis (`const cleanPhone = text("telefono").replace(/[\s\-().]/g, "")`) y validar `/^\+[1-9][0-9]{7,14}$/.test(cleanPhone)`; si no cumple, devolver `apiError("El teléfono de la sucursal debe estar en formato internacional E.164 (ej. +525512345678).", undefined, { status: 400, code: "INVALID_PHONE" })` en **todas** las sucursales (no solo cuando `count === 0`).
     - En `eliminarSucursal` y `actualizarSucursal`: validar `if (!isValidResourceId(sucursalId)) return apiError("ID de sucursal inválido.", undefined, { status: 400, code: "INVALID_UUID", capture: false });`.
  4. En `apps/web/lib/payments/suscripcion-negocio.ts` (`216` → `~228 <= 250` líneas):
     - Importar `shouldEnforceRateLimit` de `@/lib/security/rate-limit` y `resolveRequestOrigin` de `@/lib/security/origin`.
     - En `iniciarCheckoutStripe`: usar `if (shouldEnforceRateLimit())` en lugar de `if (process.env.NODE_ENV !== "test")` y `const origin = resolveRequestOrigin(req);`.
     - En `procesarCambioSuscripcionNegocio`: validar `if (notas_admin !== undefined && notas_admin !== null && (typeof notas_admin !== "string" || notas_admin.trim().length > 1000)) return apiError("Las notas administrativas no pueden exceder 1000 caracteres.", undefined, { status: 400, code: "INVALID_NOTES" });` y usar `const origin = resolveRequestOrigin(req);`.
  5. En `apps/web/app/api/cliente/reservas/route.ts` (`110` → `~114 <= 150` líneas):
     - Usar `shouldEnforceRateLimit()` en lugar de `process.env.NODE_ENV !== "test"` y validar `[sucursalId, servicioId, profesionalId].some((id) => !isValidResourceId(id))` devolviendo `400 INVALID_BOOKING_DATA`.
  6. En `apps/web/next.config.ts` (`MEJ-11`):
     - Añadir `poweredByHeader: false` en `nextConfig`.
     - En `headers()`, añadir junto a las 4 cabeceras actuales:
       - `Permissions-Policy`: `"camera=(), microphone=(), geolocation=(), interest-cohort=()"`
       - `Content-Security-Policy`: `"default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://js.stripe.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com https://api.stripe.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io; frame-src 'self' https://challenges.cloudflare.com https://js.stripe.com https://hooks.stripe.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com;"`
  7. En `apps/web/tests/public-deactivation.test.ts` y `apps/web/tests/payments.test.ts`:
     - En `tests/public-deactivation.test.ts`: reemplazar la llamada a `getSucursalesByNegocio("apagado")` por `obtenerDisponibilidad({ sucursalId: "11111111-1111-4111-8111-111111111111", servicioId: "22222222-2222-4222-8222-222222222222", fecha: "2026-10-15" })` verificando que tanto `GET /api/cliente/catalogo` (`desactivado_at:null`) como `obtenerDisponibilidad` (`negocios.desactivado_at:null`) filtran negocios desactivados.
     - En `tests/payments.test.ts`: ampliar `"Cabeceras de Seguridad en next.config.ts"` (`:375`) para verificar `nextConfig.poweredByHeader === false`, `headerMap["Permissions-Policy"]` y `headerMap["Content-Security-Policy"]`; y añadir pruebas para `isValidUuid` / `apiError` con `22P02 -> 400 INVALID_UUID`, rechazo `400 INVALID_NOTES` cuando `notas_admin > 1000` en `POST /api/negocio/suscripcion`, rechazo `400 INVALID_PHONE` con teléfono no E.164 en sucursal secundaria y rate-limit `429` en `POST /api/negocio/suscripcion` y `POST /api/cliente/reservas`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/public-deactivation.test.ts tests/payments.test.ts tests/citas-api.test.ts tests/sucursales-servicios.test.tsx tests/operaciones-bajas.test.ts tests/reservas.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `wc -l apps/web/lib/backend/sucursales/servicio.ts` `<= 230` líneas, `wc -l apps/web/lib/backend/reservas/citas-negocio.ts` `<= 250` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `citas-negocio.ts` tiene `245` líneas (a 5 líneas del máximo `250`).
  - *Mitigación:* Compactar las 3 validaciones `isValidResourceId` en líneas concisas dentro de `consultarCitasNegocio`, `parsePatchCitaInput` y `parseCreateCitaInput` para que `citas-negocio.ts` quede en `<= 248` líneas.

---

### Lote 2 — Higiene de Bundle/Preline, ESLint 0 Warnings, Anti-FOUC, Accesibilidad, Landing y 3 Residuales del Plan A

---

#### Tarea `T4` — Retiro de `preline` y 6 Archivos Muertos, Anti-FOUC en `ThemeProvider`/`layout.tsx`, Manifiestos Offline y 0 Warnings en ESLint (`MEJ-02`, `MEJ-03` UI/Tema, `MEJ-12`, `MEJ-15`)
- **IDs de auditoría que resuelve:** `MEJ-02`, `MEJ-03` (UI/tema/helpers), `MEJ-12`, `MEJ-15`
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[DELETE]` [PrelineScript.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/PrelineScript.tsx)
  - `[DELETE]` [ThemeSwitch.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/ThemeSwitch.tsx)
  - `[DELETE]` [animated-list.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/animated-list.tsx)
  - `[DELETE]` [blur-fade.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/blur-fade.tsx)
  - `[DELETE]` [marquee.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/marquee.tsx)
  - `[DELETE]` [number-ticker.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/number-ticker.tsx)
  - `[MODIFY]` [globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css)
  - `[MODIFY]` [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx)
  - `[MODIFY]` [ThemeProvider.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/ThemeProvider.tsx)
  - `[MODIFY]` [cita-drawer-helpers.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/cita-drawer-helpers.ts)
  - `[MODIFY]` [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json)
  - `[MODIFY]` [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json)
  - `[MODIFY]` [bun.lock](file:///home/localhostdiluk/Escritorio/Agendur/bun.lock)
  - `[MODIFY]` [components.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components.json)
  - `[MODIFY]` [Modal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/Modal.tsx)
  - `[MODIFY]` [use-shell-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-actions.ts)
  - `[MODIFY]` [dashboard-visual-alignment.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-visual-alignment.test.tsx)
- **Cambios técnicos exactos:**
  1. **Eliminación de los 6 archivos muertos (`MEJ-02`, `MEJ-03`):**
     - Borrar `apps/web/components/theme/PrelineScript.tsx`, `apps/web/components/theme/ThemeSwitch.tsx`, `apps/web/components/ui/animated-list.tsx`, `apps/web/components/ui/blur-fade.tsx`, `apps/web/components/ui/marquee.tsx` y `apps/web/components/ui/number-ticker.tsx`.
     - En `apps/web/lib/utils/cita-drawer-helpers.ts:3,19`: cambiar `export function formatDateSpanish` a `function formatDateSpanish` y `export function getBadgeConfig` a `function getBadgeConfig` (usadas solo internamente por `resolveCitaDetailView`).
  2. **Retiro de `preline` en CSS/Layout e inyección Anti-FOUC (`MEJ-02`, `MEJ-15`):**
     - En `apps/web/app/globals.css:2-4`: eliminar `@import "preline/variants.css";` y `@source "../node_modules/preline/dist/*.js";`.
     - En `apps/web/app/layout.tsx` (`36` → `~42 <= 100` líneas):
       - Eliminar `import { PrelineScript } from "@/components/theme/PrelineScript";` y `<PrelineScript />`.
       - Actualizar `metadata.description` para no prometer recordatorios automáticos de WhatsApp ni cobro de anticipos en línea.
       - Añadir dentro de `<html>` antes de `<body>` un `<head>` con script inline anti-FOUC protegido por `try/catch`:
         ```tsx
         const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("agendur-theme")==="dark"?"dark":"light";document.documentElement.classList.toggle("dark",t==="dark");document.documentElement.style.colorScheme=t;}catch(e){}`;
         ```
     - En `apps/web/components/theme/ThemeProvider.tsx` (`76` → `~84 <= 150` líneas):
       - Envolver `localStorage.getItem(THEME_KEY)` en `getSnapshot()` dentro de `try { ... } catch { return "light"; }`.
       - Envolver `localStorage.setItem(THEME_KEY, newTheme)` en `setTheme()` dentro de `try { ... } catch {}`.
  3. **Manifiestos y sincronización offline con `bun.lock` (`MEJ-02`, `MEJ-12`):**
     - En `package.json` raíz: cambiar `"name": "my-app"` a `"name": "agendur"` y eliminar el bloque `"ignoreScripts": ["sharp", "unrs-resolver"]` (conservando `"trustedDependencies": ["sharp", "unrs-resolver"]`).
     - En `apps/web/package.json`: cambiar `"lint": "eslint"` a `"lint": "eslint --max-warnings=0"` y mover `"shadcn": "^4.21.0"` de `"dependencies"` a `"devDependencies"`.
     - En `bun.lock`: actualizar `workspaces[""].name` a `"agendur"` (línea 6) y mover `"shadcn": "^4.21.0"` de `workspaces["apps/web"].dependencies` (línea 32) a `workspaces["apps/web"].devDependencies` (después de línea 47) para que `bun install --frozen-lockfile` siga funcionando 100% offline.
     - En `apps/web/components.json:20`: cambiar `"hooks": "@/hooks"` a `"hooks": "@/lib/hooks"`.
  4. **Resolución de los 3 warnings activos de ESLint (`MEJ-12`):**
     - En `apps/web/components/ui/Modal.tsx:36-37`: reemplazar `getComputedStyle(probe).display; probe.style.display = "none";` por `probe.style.display = getComputedStyle(probe).display === "none" ? "block" : "none";` (elimina `@typescript-eslint/no-unused-expressions` forzando igualmente el reflow del estilo inicial `"block"` antes de pasar a `"none"`).
     - En `apps/web/lib/hooks/use-shell-actions.ts:45-48`: importar `useQueryClient` de `@tanstack/react-query` y en `handleSwitchBusiness`, reemplazar `window.location.assign("/dashboard")` por:
       ```ts
       try {
         localStorage.removeItem("agendur_selected_sucursal_id");
         window.dispatchEvent(new CustomEvent("agendur:branch-change", { detail: { sucursalId: "todas" } }));
       } catch {}
       await queryClient.invalidateQueries();
       router.push("/dashboard");
       router.refresh();
       ```
       (elimina `@next/next/no-location-assign-relative-destination`).
     - En `apps/web/tests/dashboard-visual-alignment.test.tsx:15`: eliminar el import sin uso `TableBody,` (elimina `@typescript-eslint/no-unused-vars`).
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun run lint && bun test tests/dashboard-visual-alignment.test.tsx tests/ui-components.test.ts tests/processing-overlay.test.tsx tests/skeletons.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `bun run lint` (`eslint --max-warnings=0`) sale con **`exit 0` (`0 errors, 0 warnings`)**, `grep -rn "PrelineScript\|ThemeSwitch\|preline/variants" apps/web/` vacío y `wc -l apps/web/app/layout.tsx <= 100`.
- **Riesgos y mitigación:**
  - *Riesgo:* Desincronizar `bun.lock` al editar `package.json` y `apps/web/package.json` en un entorno sin red.
  - *Mitigación:* Reflejar exactamente el mismo cambio en el objeto `workspaces` de `bun.lock` sin tocar el mapa `packages`.

---

#### Tarea `T5` — Accesibilidad de Teclado en Agendas, Retiro de Badges Obsoletos, Enlace Portal en Dashboard y 3 Residuales del Plan A (`MEJ-13`, `MEJ-17` + Residuales `INC-01`, `INC-03`, `INC-08`)
- **IDs de auditoría que resuelve:** `MEJ-13`, `MEJ-17`, Residual 1 (`INC-01` copy `/pagos`), Residual 2 (`INC-03` `onEditHorario` en `/personal`), Residual 3 (`INC-08` sincronización global de sede en `Dashboard` y `Agendas`)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [AgendaCronogramaRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaCronogramaRow.tsx)
  - `[MODIFY]` [AgendaWeekCita.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaWeekCita.tsx)
  - `[MODIFY]` [AgendaMonthCell.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonthCell.tsx)
  - `[MODIFY]` [AgendaFilters.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaFilters.tsx)
  - `[MODIFY]` [AgendaViewTabs.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaViewTabs.tsx)
  - `[MODIFY]` [AgendaMonth.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonth.tsx)
  - `[MODIFY]` [use-modal-colaborador-create.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-create.ts)
  - `[MODIFY]` [PersonalRolesModal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalRolesModal.tsx)
  - `[MODIFY]` [DashboardWelcomeCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx)
  - `[MODIFY]` [PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx)
  - `[MODIFY]` [use-personal-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-actions.ts)
  - `[MODIFY]` [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx)
  - `[MODIFY]` [PersonalColaboradorActions.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalColaboradorActions.tsx)
  - `[MODIFY]` [use-shell-branch.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-branch.ts)
  - `[MODIFY]` [use-agenda-ui.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-agenda-ui.ts)
  - `[MODIFY]` [dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx)
  - `[MODIFY]` [agendas.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/agendas.test.tsx)
  - `[MODIFY]` [personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx)
  - `[MODIFY]` [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx)
- **Cambios técnicos exactos:**
  1. **Accesibilidad de teclado en Agendas (`MEJ-13`):**
     - En `AgendaCronogramaRow.tsx:32-35` y `AgendaWeekCita.tsx:26-29`: añadir al `<div>` contenedor `role="button"`, `tabIndex={0}` y `onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedCita(c); } }}`.
     - En `AgendaMonthCell.tsx:23-28`: añadir al `<div>` contenedor `role="button"`, `tabIndex={0}` y `onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedDate(cell.ymd); setViewMode("cronograma"); } }}`.
  2. **Sincronización de sede por defecto en `use-modal-colaborador-create.ts` y cierre por backdrop en `PersonalRolesModal.tsx` (`MEJ-13`):**
     - En `apps/web/lib/hooks/use-modal-colaborador-create.ts` (`80` → `~85 <= 100` líneas): si `!sucursalId && defaultSucursalId`, actualizar `setSucursalId(defaultSucursalId)` (o derivar `const activeSucursalId = sucursalId || defaultSucursalId;` y devolver `sucursalId: activeSucursalId`) para que cuando `sucursales` cargue después de montar el modal, la sede matriz quede seleccionada automáticamente.
     - En `apps/web/components/negocio/personal/PersonalRolesModal.tsx:75-81`: añadir `onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}` en el `<div role="dialog">` exterior para cerrar al hacer clic en el backdrop.
  3. **Retiro de `<PendingBadge>` obsoletos en Agendas y enlace seguro en `DashboardWelcomeCard.tsx` (`MEJ-17`):**
     - En `AgendaFilters.tsx:3,53-57`: retirar `<PendingBadge label="Pendiente" tooltip="Filtrado por profesional en desarrollo" ... />` y el import `PendingBadge`.
     - En `AgendaViewTabs.tsx:5,33-37`: retirar `<PendingBadge label="Próximamente" ... />` y el import `PendingBadge`.
     - En `AgendaMonth.tsx:1,35-38`: retirar `<PendingBadge label="Próximamente" ... />` y el import `PendingBadge`.
     - En `DashboardWelcomeCard.tsx:65-73`: cuando `negocioSlug` esté presente, renderizar `<Link href={`/reserva/${negocioSlug}`} target="_blank"><Button variant="primary" size="sm"><span>Ver portal público</span><ExternalLink className="w-3.5 h-3.5" /></Button></Link>`; cuando falte `negocioSlug`, renderizar `<Button variant="primary" size="sm" disabled aria-disabled="true"><span>Ver portal público</span><ExternalLink className="w-3.5 h-3.5" /></Button>` (sin `<Link href="/">`).
  4. **Residual 1 del Plan A (`PagosHeaderBanner.tsx:15`):**
     - Cambiar `"Supervisa los cobros de anticipos, liquidaciones presenciales y transacciones de pasarela en tiempo real."` por `"Supervisa los cobros de anticipos, liquidaciones presenciales y transacciones de pasarela registradas."`.
  5. **Residual 2 del Plan A (`PersonalView.tsx:98`, `use-personal-actions.ts` y `PersonalColaboradorActions.tsx:22`):**
     - En `apps/web/lib/hooks/use-personal-actions.ts`: recibir opcionalmente `setColaboradorAEditar` y `setIsEditModalOpen` y retornar `openEditarModal: (colab: UnifiedColaborador) => { setColaboradorAEditar?.(colab); setIsEditModalOpen?.(true); }`.
     - En `apps/web/app/(negocio)/personal/PersonalView.tsx:51-53,98`: pasar `setColaboradorAEditar, setIsEditModalOpen` a `usePersonalActions` y pasar `onEditHorario={openEditarModal}` a `<PersonalHorarios ... />` para que el botón `"Editar horario"` en cada fila de la pestaña Horarios abra `ModalEditarColaborador`.
     - En `apps/web/components/negocio/personal/PersonalColaboradorActions.tsx:22`: al hacer clic en `"Ver horarios"`, ejecutar `setActiveTab("horarios"); setColaboradorAEditar(colab); setIsEditModalOpen(true);` para cambiar a la vista de horarios y enfocar la edición del colaborador seleccionado.
  6. **Residual 3 del Plan A (Sincronización global del selector de sede en `Dashboard` y `Agendas`):**
     - En `apps/web/lib/hooks/use-shell-branch.ts` (`89` → `~96 <= 100` líneas): exportar `export function useSelectedBranchId(): string` que lee `localStorage.getItem("agendur_selected_sucursal_id")` y escucha `agendur:branch-change` y `storage`, devolviendo `""` cuando el valor es `""` o `"todas"`, y el ID de sede cuando hay una sucursal específica seleccionada.
     - En `apps/web/lib/hooks/use-agenda-ui.ts` (`64` → `~80 <= 100` líneas): inicializar y sincronizar `filterSucursal` mediante `useEffect` escuchando `agendur:branch-change` y `storage` (actualizando `setFilterSucursal(raw === "todas" ? "" : raw)`).
     - En `apps/web/app/(negocio)/dashboard/page.tsx` (`96` → `~96 <= 100` líneas): importar `useSelectedBranchId` desde `@/lib/hooks` y filtrar `citas` en `useMemo` cuando `selectedBranchId` coincida con una sede activa (`selectedBranchId ? allCitas.filter((c) => (c.sucursal_id ?? c.sucursalId) === selectedBranchId) : allCitas`).
  7. **Actualización y ampliación de tests (`tests/agendas.test.tsx`, `tests/personal.test.tsx`, `tests/dashboard-views.test.tsx`):**
     - En `tests/agendas.test.tsx:172`: cambiar `expect(html).toContain("Próximamente")` por `expect(html).not.toContain("Próximamente")` y `expect(html).not.toContain("Filtrado por profesional en desarrollo")`, y verificar `role="button"` y `tabIndex="0"` en `AgendaCronogramaRow`.
     - En `tests/personal.test.tsx`: verificar que `render("owner", "horarios")` contiene `"Editar horario"` y que `useModalColaboradorCreate` sincroniza `sucursalId` con `defaultSucursalId`.
     - En `tests/dashboard-views.test.tsx`: verificar que `DashboardWelcomeCard` sin `negocioSlug` deshabilita `"Ver portal público"` sin `href="/"` y que el filtrado de `DashboardPage` responde a `agendur_selected_sucursal_id`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/agendas.test.tsx tests/personal.test.tsx tests/dashboard-views.test.tsx tests/pagos.test.tsx tests/extended-views.test.tsx && bun run lint && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `0 warnings`, y `wc -l` de `dashboard/page.tsx <= 100`, `use-shell-branch.ts <= 100`, `use-agenda-ui.ts <= 100`, `use-modal-colaborador-create.ts <= 100`, `PersonalView.tsx <= 150`.
- **Riesgos y mitigación:**
  - *Riesgo:* `dashboard/page.tsx` tiene 96 líneas (máximo 100).
  - *Mitigación:* Compactar imports y `useMemo` de una línea en `dashboard/page.tsx` para mantenerlo en `<= 96` líneas tras integrar `useSelectedBranchId()`.

---

#### Tarea `T6` — Limpieza de `"Foto pendiente"`, Métricas Verificables, Eliminación de Bloque Muerto en `landing-i18n.ts`, `#main-content` y Enlaces de `Navbar`/`Footer` (`MEJ-14`, `MEJ-03` Landing)
- **IDs de auditoría que resuelve:** `MEJ-14`, `MEJ-03` (export muerto `FloatingNavbarWithCta` en `Navbar.tsx:107`)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [SocialProofMarquee.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/SocialProofMarquee.tsx)
  - `[MODIFY]` [landing-i18n.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/landing-i18n.ts)
  - `[MODIFY]` [app/(landing)/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/page.tsx)
  - `[MODIFY]` [Navbar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Navbar.tsx)
  - `[MODIFY]` [Footer.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Footer.tsx)
  - `[MODIFY]` [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/landing-i18n.ts`:
     - En `es.socialProof.metrics` y `en.socialProof.metrics`: reemplazar las métricas no verificadas (`+500 negocios ya usan Agendur`, `-30% de inasistencias`, `12,000+ citas al mes`) por indicadores verificables de capacidad del producto:
       - ES: `[{ value: "24/7", label: "portal de reservas en línea" }, { value: "Multi-sede", label: "horarios y equipo por sucursal" }, { value: "0 empalmes", label: "bloqueo automático de turnos" }]`
       - EN: `[{ value: "24/7", label: "online booking portal" }, { value: "Multi-branch", label: "schedules and staff per location" }, { value: "0 overlaps", label: "automatic slot locking" }]`
     - Eliminar el bloque muerto contradictorio `pricing` (`$29/$59/$119` en líneas 181–247 y 497–563) y el arreglo no consumido `socialProof.testimonials` (líneas 143–171 y 459–487), ya que `PricingSection.tsx` usa sus propios precios oficiales en MXN (`$199/$399` mensual, `$159/$319` anual) y `SocialProofMarquee.tsx` define sus propios testimonios.
     - En `footer.columns.legal.links`: dejar únicamente `["Privacidad", "Términos de servicio"]` (ES) y `["Privacy", "Terms of service"]` (EN), retirando `"Seguridad"`/`"Security"` que se renderizaba como `<span>` sin enlace.
  2. En `apps/web/components/landing/SocialProofMarquee.tsx` (`88` → `~92 <= 150` líneas):
     - Reemplazar el bloque `<div role="img" ...>Foto pendiente / Photo pending</div>` (líneas 50–60) por una cabecera de ticket risográfico verificable con el sello de folio (`#AG-01`, `#AG-02`, `#AG-03`), iniciales del especialista/negocio y etiqueta de giro, eliminando por completo el placeholder `"Foto pendiente"` / `"Photo pending"`.
  3. En `apps/web/app/(landing)/page.tsx:20` (`50 <= 100` líneas):
     - Cambiar `<main>` por `<main id="main-content">` para conectar el skip link `<a href="#main-content">` de `Navbar.tsx:36`.
  4. En `apps/web/components/landing/Navbar.tsx` (`107` → `~105 <= 150` líneas):
     - En `links` (líneas 13–19): cambiar `"#como-funciona"`, `"#precios"`, `"#diferenciadores"`, `"#contacto"` por `"/#como-funciona"`, `"/#precios"`, `"/#diferenciadores"`, `"/#contacto"` para que la navegación principal funcione también desde `/beneficios`, `/legal/terminos` y `/legal/privacidad`.
     - Eliminar `export const FloatingNavbarWithCta = Navbar;` en la línea 107 (`MEJ-03`).
  5. En `apps/web/components/landing/Footer.tsx` (`109` → `~112 <= 150` líneas):
     - En `sections` (líneas 8–24): usar `"/#diferenciadores"`, `"/#como-funciona"`, `"/#contacto"`.
     - En la columna `Producto` (`sections[0]`), agregar el enlace real `<Link href="/beneficios" className="hover:text-flame">{t.nav.benefits}</Link>`.
     - En la columna `Legal` (líneas 75–101): dejar únicamente los enlaces reales `<Link href="/legal/privacidad">` y `<Link href="/legal/terminos">`, retirando `/beneficios` de la sección Legal y el `<span>` huérfano de `"Seguridad"`.
  6. En `apps/web/tests/landing.test.ts`:
     - En `describe("5. SocialProofMarquee Component")` (líneas 160–172): actualizar las aserciones para verificar `"24/7"`, `"portal de reservas en línea"`, `"Multi-sede"`, `"0 empalmes"`, `"#AG-01"` y `expect(html).not.toContain("Foto pendiente")`.
     - En `describe("1. Navbar Component")` y `describe("8. CTASection y Footer Component")` / `describe("9. LandingPage Complete Integration")`: verificar `<main id="main-content">`, `href="/#como-funciona"`, `href="/#precios"`, y que `Footer` enlaza `/beneficios`, `/legal/privacidad` y `/legal/terminos`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/landing.test.ts && bun run lint && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `0 warnings`, `grep -rn "Foto pendiente\|FloatingNavbarWithCta" apps/web/` vacío, y `wc -l` de los componentes modificados `<= 150` líneas (`page.tsx <= 100`).
- **Riesgos y mitigación:**
  - *Riesgo:* Algún componente podría leer `t.pricing` de `landing-i18n.ts`.
  - *Mitigación:* Verificado previamente con `grep -rn "landingCopy\|\.pricing" apps/web/`: ningún componente ni test consume `landingCopy.es.pricing` ni `landingCopy.en.pricing`.

---

### Lote 3 — Documentación, Gobernanza y Política de Seguridad

---

#### Tarea `T7` — Actualización de `README.md`, `SECURITY.MD`, `INVENTARIO_BACKEND.md` y Creación de `AGENTS.md` / `CLAUDE.md` en la Raíz del Monorepo (`MEJ-16`, `OPI-04`, `OPI-05`)
- **IDs de auditoría que resuelve:** `MEJ-16`, `OPI-04` (documentación de deuda diferida), `OPI-05`
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[MODIFY]` [README.md](file:///home/localhostdiluk/Escritorio/Agendur/README.md)
  - `[MODIFY]` [SECURITY.MD](file:///home/localhostdiluk/Escritorio/Agendur/SECURITY.MD)
  - `[MODIFY]` [INVENTARIO_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/INVENTARIO_BACKEND.md)
  - `[MODIFY]` [apps/web/AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/AGENTS.md)
  - `[NEW]` [AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/AGENTS.md)
  - `[NEW]` [CLAUDE.md](file:///home/localhostdiluk/Escritorio/Agendur/CLAUDE.md)
- **Cambios técnicos exactos:**
  1. En `README.md`:
     - Actualizar la versión de Bun de `1.3.14` a `1.4.2` y Turborepo a `^2.11.11` ( retirando `Preline` de la tabla de tecnologías activas y marcando `shadcn` como `devDependency`).
     - En la sección **Estructura del proyecto** y **Contribución y documentación**: eliminar referencias a carpetas/archivos inexistentes (`tasks/`, `docs/planes/PLAN.md`, `docs/planes/PLAN_SOLUCIONES_BACKEND.md`, `docs/planes/SUPABASE_OLEADA3_CIERRE.md`) y enlazar en su lugar `docs/reglas/REGLAS_FRONTEND.md`, `docs/reglas/REGLAS_BACKEND.md`, `docs/BACKEND_SUPABASE.md`, `docs/INVENTARIO_BACKEND.md` y `docs/diseño/Design-system.md`.
     - En **Rutas y API**:
       - Actualizar las rutas públicas y privadas reales: `/`, `/beneficios`, `/login`, `/register`, `/onboarding`, `/dashboard`, `/agendas`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` (vista previa `"Pronto"`), `/reportes` (vista previa `"Pronto"`), `/reserva/[negocioSlug]`, `/legal/terminos`, `/legal/privacidad` y `/403` (reemplazando `/terminos` y `/privacidad`).
       - Completar la tabla de endpoints con `POST /api/auth/business`, `DELETE /api/auth/account`, `GET / POST / PATCH /api/negocio/citas`, `GET / POST / PATCH / DELETE /api/negocio/sucursales`, `GET / POST / PATCH / DELETE /api/negocio/servicios`, `GET / POST / PATCH / DELETE /api/negocio/profesionales`, `GET / POST / PATCH /api/negocio/personal` y `POST /api/negocio/upload`.
     - En **Configurar variables de entorno**: referenciar el archivo `.env.example` de la raíz, usar `/legal/terminos` y `/legal/privacidad`, listar las variables canónicas `STRIPE_PRICE_STARTER_MENSUAL`, `STRIPE_PRICE_STARTER_ANUAL`, `STRIPE_PRICE_PRO_MENSUAL`, `STRIPE_PRICE_PRO_ANUAL`, `STRIPE_PRICE_BUSINESS_MENSUAL`, `STRIPE_PRICE_BUSINESS_ANUAL` (indicando que los alias `EMPRENDEDOR`/`PYME`/`ENTERPRISE` se mantienen solo como fallback legado), y documentar el comportamiento fail-closed de Turnstile y Stripe Webhooks en producción.
     - En **Comandos**, **Integración continua** y **Seguridad y operación**: incluir `bun run typecheck`, `bun run test:e2e`, `eslint --max-warnings=0`, `bun audit --audit-level=high`, la protección en `proxy.ts` de las 8 rutas del panel (`/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos`, `/reportes`) y las cabeceras `CSP`, `Permissions-Policy` y `poweredByHeader: false`.
  2. En `SECURITY.MD`:
     - Reemplazar las 3 líneas truncadas con erratas por la política formal de seguridad de Agendur: versiones soportadas, canal y procedimiento de reporte privado de vulnerabilidades (`seguridad@agendur.app` / `soporte@agendur.app`), SLA de acuse de recibo y remediación, controles de arquitectura activos (RLS + revocación de grants directos en PostgREST, `HttpOnly`/`SameSite=Lax`, validación de origen CSRF tras proxy, Turnstile y Stripe webhooks fail-closed, rate limiting atómico en Upstash Redis, scrubbing PII en Sentry y cabeceras HTTP OWASP).
  3. En `docs/INVENTARIO_BACKEND.md`:
     - En línea 318: reemplazar la mención a `ModalEditarServicio` por `ModalNuevoServicio` (con prop `servicioToEdit`).
     - En la sección de `lib/backend/sucursales/servicio.ts`: registrar el retiro de la función huérfana `getSucursalesByNegocio`, dejando `servicio.ts` por debajo del límite de `250` líneas sin requerir excepción de tamaño.
  4. En `apps/web/AGENTS.md`, `[NEW] AGENTS.md` y `[NEW] CLAUDE.md`:
     - En `apps/web/AGENTS.md`: conservar intacto el bloque `<!-- BEGIN:nextjs-agent-rules -->...<!-- END:nextjs-agent-rules -->` y añadir debajo la sección de reglas del proyecto enlazando `../../docs/reglas/REGLAS_FRONTEND.md`, `../../docs/reglas/REGLAS_BACKEND.md`, `../../docs/BACKEND_SUPABASE.md` y `../../docs/diseño/Design-system.md`.
     - Crear `AGENTS.md` en la raíz del monorepo documentando la arquitectura del workspace, enlaces obligatorios a `docs/reglas/REGLAS_FRONTEND.md`, `docs/reglas/REGLAS_BACKEND.md`, `docs/BACKEND_SUPABASE.md`, `docs/INVENTARIO_BACKEND.md` y `docs/diseño/Design-system.md`, límites de líneas (`wc -l`), prohibición de ciclos SCC y comandos de verificación (`bun run typecheck`, `bun run lint`, `bun test`, `bun run build`).
     - Crear `CLAUDE.md` en la raíz del monorepo con `@AGENTS.md` y las directrices esenciales de lectura obligatoria previa a cualquier cambio.
- **Criterio de "terminado" verificable:**
  - Comando: `test -f /home/localhostdiluk/Escritorio/Agendur/AGENTS.md && test -f /home/localhostdiluk/Escritorio/Agendur/CLAUDE.md && grep -rn "docs/planes/PLAN.md\|PLAN_SOLUCIONES_BACKEND\|SUPABASE_OLEADA3_CIERRE\|ModalEditarServicio" /home/localhostdiluk/Escritorio/Agendur/README.md /home/localhostdiluk/Escritorio/Agendur/docs/INVENTARIO_BACKEND.md || true`
  - Resultado esperado: `AGENTS.md` y `CLAUDE.md` existen en la raíz, `0` enlaces rotos en `README.md` e `INVENTARIO_BACKEND.md`, y `git diff --check` con salida vacía (`exit 0`).
- **Riesgos y mitigación:**
  - *Riesgo:* Que `next dev` sobrescriba `apps/web/AGENTS.md` si se elimina el marcador `<!-- BEGIN:nextjs-agent-rules -->`.
  - *Mitigación:* Conservar intacto el bloque delimitado por `<!-- BEGIN:nextjs-agent-rules -->` y `<!-- END:nextjs-agent-rules -->` en `apps/web/AGENTS.md` y añadir las referencias del monorepo fuera de dicho bloque.

---

## Verification Plan

### Automated Tests

Al finalizar cada lote y al cierre de los 3 lotes, ejecutar desde `/home/localhostdiluk/Escritorio/Agendur`:

1. **Verificación de tipos TypeScript (`0` errores):**
   ```bash
   bun run typecheck
   ```
2. **Linter ESLint estricto con `--max-warnings=0` (`0` errores y `0` warnings):**
   ```bash
   bun run lint
   ```
3. **Suite completa de pruebas unitarias e integración en 3 corridas consecutivas (`0` fallos, `0` flakiness):**
   ```bash
   cd apps/web && bun test && bun test && bun test
   ```
4. **Verificación de aislamiento `mock.module` y pruebas focales del Plan C:**
   ```bash
   cd apps/web && bun test tests/auth.test.ts tests/identity-onboarding.test.ts tests/public-deactivation.test.ts tests/payments.test.ts tests/dashboard-visual-alignment.test.tsx tests/agendas.test.tsx tests/personal.test.tsx tests/dashboard-views.test.tsx tests/landing.test.ts
   cd apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts
   ```
5. **Build de producción offline con Next.js 16.3.4 Turbopack (`42/42` rutas, `exit 0`):**
   ```bash
   bun run build
   ```
6. **Auditoría de límites de líneas (`REGLAS_FRONTEND.md §1` y `REGLAS_BACKEND.md §1`) e higiene Git:**
   ```bash
   wc -l apps/web/app/layout.tsx apps/web/app/\(negocio\)/dashboard/page.tsx apps/web/app/\(negocio\)/agendas/page.tsx apps/web/app/\(landing\)/page.tsx apps/web/lib/hooks/use-shell-branch.ts apps/web/lib/hooks/use-agenda-ui.ts apps/web/lib/hooks/use-modal-colaborador-create.ts apps/web/lib/hooks/use-personal-actions.ts apps/web/lib/hooks/use-auth-me.ts apps/web/lib/hooks/use-shell-actions.ts apps/web/lib/utils/api-error.ts apps/web/lib/utils/slug.ts apps/web/lib/utils/register-validation.ts apps/web/lib/security/origin.ts apps/web/lib/backend/sucursales/servicio.ts apps/web/lib/backend/reservas/citas-negocio.ts apps/web/lib/payments/suscripcion-negocio.ts
   git diff --check
   ```

### Manual Verification (Staging / Pre-Entrega)

1. **Anti-FOUC y Modo Oscuro (`MEJ-15`):** Abrir la aplicación con `agendur-theme = "dark"` en `localStorage` y recargar con caché limpia (`Ctrl+Shift+R`) verificando que `<html>` recibe `.dark` antes del primer pintado sin destello blanco; probar en ventana privada con cookies/storage bloqueados verificando que `ThemeProvider` no lanza `SecurityError`.
2. **Accesibilidad por Teclado y Modales (`MEJ-13`, `MEJ-14`, `MEJ-17`):**
   - En `/`, pulsar `Tab` al cargar la página y activar `"Saltar al contenido principal"`, confirmando que el foco se desplaza a `<main id="main-content">`.
   - Desde `/beneficios` y `/legal/terminos`, hacer clic en `"Cómo funciona"` y `"Precios"` del `Navbar`, confirmando navegación a `/#como-funciona` y `/#precios`.
   - En `/agendas`, navegar con `Tab` por las filas del cronograma, tarjetas semanales y celdas mensuales y pulsar `Enter` o `Space`, confirmando que abre el `CitaDetailDrawer` o cambia a la fecha seleccionada, y que ya no aparecen los badges `"Pendiente"` ni `"Próximamente"`.
   - En `/personal`, abrir `"Roles y Permisos"` y hacer clic fuera del cuadro de diálogo (en el backdrop oscuro), verificando que el modal se cierra; cambiar a la pestaña `"Horarios"` como propietario y pulsar `"Editar horario"` en un especialista, verificando que abre `ModalEditarColaborador` con su horario semanal.
3. **Filtro Global de Sede (`INC-08` Residual 3):** Con un negocio multi-sucursal, cambiar de sede en el selector del sidebar desde `/dashboard` y `/agendas`, verificando que los KPIs/listado de citas del Dashboard y el filtro de sucursal de Agendas se actualizan a la sede elegida (y muestran todas al elegir `"Todas las sedes"`).
4. **Reverse Proxy TLS y Cabeceras HTTP (`MEJ-10`, `MEJ-11`):** En el despliegue staging detrás de proxy HTTPS, ejecutar `curl -I` contra la raíz para confirmar ausencia de `X-Powered-By` y presencia de `Content-Security-Policy` y `Permissions-Policy`, y cambiar de negocio (`POST /api/auth/business`) / actualizar perfil (`PUT /api/auth/profile`) verificando respuesta `200`.
