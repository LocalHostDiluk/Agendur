# Revisión Independiente — Plan C (`C. MEJORABLE`: `T1`–`T7`), Ronda 1

- **Revisor:** Revisor Independiente NUEVO (Ronda 1)
- **Fecha de revisión:** 2026-11-22
- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **Base comparada:** `backup-pre-plan-c-mejorable` (`5e73256a03c5f78e1a98a65bd6152be8d78ccc3f`)
- **Documento de referencia:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md)
- **Restricción aplicada:** Revisión en modo solo lectura sobre código, tests, manifiestos y documentación del repositorio (sin consultar notas de ejecutores `ejecucion_planC_*.md`).

---

## 1. Resumen Ejecutivo

| Métrica | Resultado |
|---|---|
| **Tareas evaluadas** | `7` (`T1`–`T7`) |
| **Tareas `APROBADA`** | **`7`** (`T1`, `T2`, `T3`, `T4`, `T5`, `T6`, `T7`) |
| **Tareas `RECHAZADA`** | **`0`** |
| **TypeScript (`bun run typecheck`)** | `exit 0` (`next typegen && tsc --noEmit`, 0 errores) |
| **ESLint (`bun run lint`)** | `exit 0` (`eslint --max-warnings=0`, 0 errores, 0 warnings) |
| **Suite completa (`bun test` x3)** | 3 corridas consecutivas idénticas: `620 pass, 0 fail, 3656 expect()` en `51` archivos (`7.53s`, `6.53s`, `5.45s`) |
| **Aislamiento `mock.module`** | `processing-overlay + realtime`: `21 pass, 0 fail` (`94 expect()`); `errors + realtime`: `20 pass, 0 fail` (`102 expect()`) |
| **Build de producción (`bun run build`)** | `exit 0` (`next build`, Turbopack, `42/42` rutas generadas, `Proxy (Middleware)` activo) |
| **Ciclos Tarjan SCC (`apps/web/{app,components,lib}`)** | `0` ciclos en `426` archivos `.ts`/`.tsx` |
| **Frontera cliente/servidor** | `0` fugas en `297` raíces cliente/hook/componente |
| **Lockfile offline (`bun install --frozen-lockfile --dry-run`)** | `exit 0` (`19.00ms`) |
| **Higiene Git (`git diff --check`)** | `exit 0` (salida vacía) |

---

## 2. Veredicto por Tarea (`T1`–`T7`)

### `T1` — Pruebas `429`/Turnstile (`MEJ-01`) y Helper `Origin`/CSRF tras Reverse Proxy (`MEJ-10`) — **`APROBADA`**

**Evidencia verificada:**
- [origin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/origin.ts) (`60` líneas `<= 60`):
  - `resolveRequestOrigin` (`L12-L33`): solo interpreta `x-forwarded-host` (validando `!startsWith(".")` y `FORWARDED_HOST_PATTERN` en `L4`) y `x-forwarded-proto` (`"https"`/`"http"`) cuando `TRUST_PROXY_HEADERS === "true"` o `TRUST_CF_HEADERS === "true"`, cayendo a `new URL(request.url).origin` en cualquier otro caso.
  - `isTrustedOrigin` (`L36-L46`): compara `Origin` contra `resolveRequestOrigin(request)` o `new URL(request.url).origin`; si falta `Origin`, rechaza cuando `requireOriginHeader: true` y valida `Sec-Fetch-Site` (`"same-origin"` o `"none"`) en caso contrario.
  - `assertTrustedOrigin` (`L49-L60`): soporta `request === undefined` (compatibilidad de tests existentes de `logout`), retorna `403` con `ORIGIN_MISMATCH` por defecto y permite `code: null` para preservar el payload exacto esperado por `tests/route-handlers-coverage.test.ts:235`.
- [rate-limit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/rate-limit.ts) (`240` líneas `<= 250`): exporta `shouldEnforceRateLimit()` (`L213-L215`) y la usa en `enforceRateLimitResponse` (`L223`).
- [turnstile.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/turnstile.ts) (`97` líneas `<= 250`): exporta `shouldEnforceTurnstile()` (`L20-L22`).
- [register-validation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/register-validation.ts) (`85` líneas `<= 100`): respeta `AGENDUR_ENFORCE_TURNSTILE !== "true"` en `skipTurnstile` (`L72-L76`).
- Route Handlers `/api/auth/*` (todos `<= 150` líneas):
  - [register/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/register/route.ts) (`93` líneas): usa `shouldEnforceRateLimit()` (`L39`), `shouldEnforceTurnstile()` (`L52`) y `resolveRequestOrigin(request)` para `callbackUrl` (`L79`).
  - [login/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/login/route.ts) (`126` líneas): usa `shouldEnforceRateLimit()` (`L13`).
  - [account/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/account/route.ts) (`66` líneas): usa `assertTrustedOrigin(request, { requireOriginHeader: true })` (`L9-L10`) y `shouldEnforceRateLimit()` (`L12`).
  - [business/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/business/route.ts) (`24` líneas): usa `assertTrustedOrigin(request, { requireOriginHeader: true, code: null })` (`L9-L10`).
  - [profile/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/profile/route.ts) (`41` líneas): valida `assertTrustedOrigin(request)` (`L6-L7`).
  - [logout/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/logout/route.ts) (`60` líneas): acepta `request?: Request` y valida `assertTrustedOrigin(request)` (`L6-L8`).
  - [callback/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/callback/route.ts) (`49` líneas): actualiza JSDoc (`L7`) sin introducir lectura de `x-forwarded-host` (preserva protección anti-open-redirect/host-spoof).
- [auth.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/auth.test.ts):
  - `GET /api/auth/me` exige `expect(response.status).toBe(401)` (`L377`) y `POST /api/auth/logout` exige `expect(response.status).toBe(200)` (`L399`). `0` ocurrencias de `401, 500` ni `200, 500` en `apps/web/tests/`.
  - `GET /api/auth/callback` con código inválido mockea `supabaseServer.createClient` (`L426-L443`) sin llamada de red a `test.supabase.co`.
  - Bloques `MEJ-01` (`L883-L1079`) y `MEJ-10` (`L1081-L1300`) cubren `400`/`503` de Turnstile, `429` (`Retry-After`, `X-RateLimit-*`) en `register`/`login`/`account`, `validateRegisterStep3` y reverse proxy TLS / rechazo `403` cross-site.

---

### `T2` — Tipos `Negocio`/`AuthMeResponse`, Deduplicación en `/api/auth/me`, `generateSlug` y `normalizeSupabaseUrl` (`MEJ-08`, `MEJ-04` puntual) — **`APROBADA`**

**Evidencia verificada:**
- [types/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/types/index.ts): `PerfilUsuario.rol?: RegistroRol | null` (`L13`), `Negocio.owner_id: string | null` (`L19`), `Negocio.desactivado_at?: string | null` (`L34`), `AuthMeResponse.user.createdAt?: string` (`L268`), `AuthMeResponse.access.profesionalIds?: string[]` y `sucursalIds?: string[]` (`L280-L281`).
- [use-auth-me.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-auth-me.ts) (`13` líneas `<= 100`): elimina definición duplicada y re-exporta `export type { AuthMeResponse }` (`L5`).
- [negocio-access.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/auth/negocio-access.ts) (`190` líneas `<= 250`): añade `availableBusinesses?` a `NegocioAccess` (`L74`) y lo pobla en `resolveNegocioAccess()` (`L174-L181`).
- [me/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts) (`143` líneas `<= 150`): reutiliza `access.availableBusinesses ?? (await listNegocioAccess(access.user))...` (`L120-L122`).
- [slug.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/slug.ts) (`16` líneas `<= 100`): `generateSlug` retorna `cleaned || "negocio"` (`L14`).
- `normalizeSupabaseUrl`: definida únicamente en [client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/client.ts) (`L6`, módulo hoja sin imports locales) e importada en [server.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/server.ts) (`L3`), [admin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/admin.ts) (`L2`) y [proxy.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/proxy.ts) (`L3`). Análisis de frontera confirma `0` fugas de servidor/admin hacia cliente.
- [identity-onboarding.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/identity-onboarding.test.ts): verifica `listNegocioAccess` invocada una sola vez en `GET /api/auth/me` (`L217-L294`) y `generateSlug` para `"!!!"`, `"   "` y `"🌸"` (`L297-L302`).

---

### `T3` — Validación UUID/`22P02`, Teléfono E.164 en Sucursales, Límite `notas_admin`, Retiro de `getSucursalesByNegocio` y Cabeceras `next.config.ts` (`MEJ-09`, `MEJ-11`, `MEJ-03` backend) — **`APROBADA`**

**Evidencia verificada:**
- [api-error.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/api-error.ts) (`89` líneas `<= 100`): exporta `UUID_REGEX` (`L4`), `isValidUuid` (`L8-L10`), `isValidResourceId` (`L13-L17`, permitiendo fixtures controlados solo cuando `NODE_ENV === "test"`) y traduce `error.code === "22P02"` (cuando `options?.status === undefined`) a HTTP `400` con `code: "INVALID_UUID"` y `capture: false` (`L36-L60`).
- [citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts) (`246` líneas `<= 250`): valida `isValidResourceId` en `consultarCitasNegocio` (`L53-L55`), `parsePatchCitaInput` (`L106-L108`) y `parseCreateCitaInput` (`L189-L191`).
- [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts) (`230` líneas `<= 250`): retira `getSucursalesByNegocio` y el import sin uso de `@sentry/nextjs` (`0` ocurrencias en código y tests); exige E.164 tras normalización en `validateSucursalInput` para todas las sucursales (`L115-L118`); valida `isValidResourceId(sucursalId)` en `eliminarSucursal` (`L166`) y `actualizarSucursal` (`L198`).
- [suscripcion-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/suscripcion-negocio.ts) (`210` líneas `<= 250`): usa `shouldEnforceRateLimit()` (`L96`), `resolveRequestOrigin(req)` (`L123`, `L191`) y valida `notas_admin` string `<= 1000` en `parseCambioSuscripcionBody` (`L161-L163`, `400 INVALID_NOTES`).
- [cliente/reservas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/reservas/route.ts) (`118` líneas `<= 150`): usa `shouldEnforceRateLimit()` (`L13`) con cabeceras `Retry-After` / `X-RateLimit-*` (`L20-L30`) y valida `isValidResourceId` en `sucursalId`, `servicioId`, `profesionalId` (`L70`).
- [next.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/next.config.ts) (`40` líneas): define `poweredByHeader: false` (`L4`), `Permissions-Policy` (`L27`) y `Content-Security-Policy` compatible (`L31`), conservando las 4 cabeceras previas.
- [public-deactivation.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/public-deactivation.test.ts) migrado a `obtenerDisponibilidad`; [payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts) ampliado con pruebas de `next.config.ts`, `isValidUuid`/`isValidResourceId`/`22P02`, IDs malformados en citas/sucursales/reservas, `INVALID_NOTES`, `INVALID_PHONE` y `429` en suscripción y reservas.

---

### `T4` — Retiro de `preline` y 6 Archivos Muertos, Anti-FOUC, Manifiestos Offline y 0 Warnings ESLint (`MEJ-02`, `MEJ-03` UI/Tema, `MEJ-12`, `MEJ-15`) — **`APROBADA`**

**Evidencia verificada:**
- Eliminados exactamente los 6 archivos huérfanos en `git status --short`: `PrelineScript.tsx`, `ThemeSwitch.tsx`, `animated-list.tsx`, `blur-fade.tsx`, `marquee.tsx`, `number-ticker.tsx`. Conservados intactos `ProcessingOverlay.tsx`, `use-delayed-skeleton.ts` y `calendar-event.ts` (`getGoogleCalendarUrl`).
- [cita-drawer-helpers.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/cita-drawer-helpers.ts) (`87` líneas `<= 100`): `formatDateSpanish` (`L3`) y `getBadgeConfig` (`L19`) pasan a funciones privadas sin `export` huérfano.
- [globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css): retirados `@import "preline/variants.css";` y `@source "../node_modules/preline/dist/*.js";`. Grep `PrelineScript|ThemeSwitch|preline/variants` en `apps/web/` devuelve `0` ocurrencias.
- [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx) (`39` líneas `<= 100`): retira `<PrelineScript />`, actualiza `metadata.description` (`L13`) e inyecta `THEME_INIT_SCRIPT` con `try/catch` en `<head>` (`L7`, `L28-L30`).
- [ThemeProvider.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/ThemeProvider.tsx) (`82` líneas `<= 150`): protege `localStorage.getItem` (`L29-L35`) y `localStorage.setItem` (`L56-L58`) con `try/catch`.
- Manifiestos sincronizados: [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json) (`"name": "agendur"`, sin `"ignoreScripts"` duplicado), [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json) (`"lint": "eslint --max-warnings=0"`, `"shadcn": "^4.21.0"` en `devDependencies`), [bun.lock](file:///home/localhostdiluk/Escritorio/Agendur/bun.lock) (`workspaces[""].name = "agendur"` y `shadcn` en `devDependencies`) y [components.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components.json) (`"hooks": "@/lib/hooks"` en `L20`). Sintaxis JSON/JSONC válida y `bun install --frozen-lockfile --dry-run` exitoso (`exit 0`).
- Los 3 warnings ESLint resueltos: [Modal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/Modal.tsx) (`L36-L37`), [use-shell-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-actions.ts) (`70` líneas `<= 100`, `L48-L58`) y [dashboard-visual-alignment.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-visual-alignment.test.tsx) (`L12-L15`). `bun run lint` (`eslint --max-warnings=0`) termina en `exit 0`.

---

### `T5` — Teclado en Agendas, Badges/Links, Copy `/pagos`, `onEditHorario` y Filtro Global de Sede (`MEJ-13`, `MEJ-17` + 3 Residuales Plan A) — **`APROBADA`**

**Evidencia verificada:**
- Accesibilidad por teclado (`role="button"`, `tabIndex={0}`, `onKeyDown` para `Enter`/`" "` con `e.preventDefault()`): [AgendaCronogramaRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaCronogramaRow.tsx) (`103` líneas `<= 150`, `L33-L41`), [AgendaWeekCita.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaWeekCita.tsx) (`66` líneas `<= 150`, `L27-L35`), [AgendaMonthCell.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonthCell.tsx) (`79` líneas `<= 150`, `L24-L36`).
- [use-modal-colaborador-create.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-create.ts) (`81` líneas `<= 100`): deriva `activeSucursalId = sucursalId || defaultSucursalId` (`L25`, `L75`).
- [PersonalRolesModal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalRolesModal.tsx) (`121` líneas `<= 150`): cierra al pulsar backdrop exterior (`L79-L81`).
- Retiro de `<PendingBadge>` obsoletos en [AgendaFilters.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaFilters.tsx) (`70` líneas), [AgendaViewTabs.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaViewTabs.tsx) (`35` líneas) y [AgendaMonth.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaMonth.tsx) (`64` líneas).
- [DashboardWelcomeCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx) (`81` líneas `<= 150`): deshabilita `"Ver portal público"` (`disabled aria-disabled="true"`) sin `href="/"` cuando falta `negocioSlug` (`L65-L78`).
- **Residual 1 (`INC-01`):** [PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx) (`59` líneas `<= 150`, `L15`): reemplaza `"en tiempo real."` por `"registradas."`.
- **Residual 2 (`INC-03`):** [use-personal-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-actions.ts) (`56` líneas `<= 100`, `L50-L53`) expone `openEditarModal`; [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx) (`107` líneas `<= 150`, `L51-L54`, `L99`) conecta `onEditHorario={openEditarModal}` en `<PersonalHorarios>` (cuya cadena real hasta `PersonalHorarioRow.tsx:43-55` y `PersonalModals.tsx:40-51` abre `ModalEditarColaborador`); [PersonalColaboradorActions.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalColaboradorActions.tsx) (`89` líneas `<= 150`, `L22-L26`) abre la edición al pulsar `"Ver horarios"`.
- **Residual 3 (`INC-08`):** [use-shell-branch.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-branch.ts) (`80` líneas `<= 100`) exporta `useSelectedBranchId()` y helpers compartidos; [use-agenda-ui.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-agenda-ui.ts) (`67` líneas `<= 100`, `L6`, `L15`, `L22`) importa directamente desde `./use-shell-branch` (0 ciclos SCC) y sincroniza `filterSucursal`; [dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx) (`91` líneas `<= 100`, `L6`, `L21`, `L33-L37`) filtra `citas` por `activeBranchId` tolerando estado de carga inicial e IDs obsoletos.
- Pruebas verificadas en `agendas.test.tsx`, `personal.test.tsx` y `dashboard-views.test.tsx`.

---

### `T6` — Landing: Reemplazo `"Foto pendiente"`, Métricas Verificables, `landing-i18n.ts`, `#main-content` y `Navbar`/`Footer` (`MEJ-14`, `MEJ-03` Landing) — **`APROBADA`**

**Evidencia verificada:**
- [landing-i18n.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/landing-i18n.ts) (`443` líneas): métricas ES/EN reemplazadas por `"24/7"`, `"Multi-sede"`/`"Multi-branch"`, `"0 empalmes"`/`"0 overlaps"`; eliminados los bloques muertos `pricing` (`$29/$59/$119`) y `socialProof.testimonials` duplicados; `footer.columns.legal.links` reducido a privacidad y términos.
- [SocialProofMarquee.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/SocialProofMarquee.tsx) (`100` líneas `<= 150`): reemplaza las 3 cajas `"Foto pendiente"` por cabeceras de ticket risográfico con iniciales, giro y folio (`#AG-01`..`#AG-03`).
- [app/(landing)/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/page.tsx) (`50` líneas `<= 100`, `L20`) establece `<main id="main-content">`, y [HeroSection.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/HeroSection.tsx) (`83` líneas `<= 150`, `L30`) retira el `id="main-content"` previo del `<h1>`: grep de `id="main-content"` en `apps/web/` confirma **una sola aparición en JSX real** (`app/(landing)/page.tsx:20`).
- [Navbar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Navbar.tsx) (`99` líneas `<= 150`): enlaces actualizados a `/#como-funciona`, `/#precios`, `/beneficios`, `/#diferenciadores`, `/#contacto`; retirado `FloatingNavbarWithCta`. Grep de `"Foto pendiente"|Photo pending|FloatingNavbarWithCta` devuelve `0` ocurrencias en código fuente/i18n (solo aserciones negativas `.not.toContain(...)` en `tests/landing.test.ts`).
- [Footer.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/Footer.tsx) (`106` líneas `<= 150`): usa `/#diferenciadores`, `/#como-funciona`, `/#contacto`, coloca `/beneficios` bajo `Producto` (`L72-L78`) y deja solo `/legal/privacidad` y `/legal/terminos` en `Legal` (`L86-L97`).
- [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts): valida métricas, ausencia de `"Foto pendiente"`/`FloatingNavbarWithCta`, `<main id="main-content">` y enlaces de `Navbar`/`Footer`.

> *Nota observacional menor (fuera de alcance de T6):* `apps/web/app/(beneficios)/beneficios/page.tsx:18` renderiza `<Navbar />` (que contiene `<a href="#main-content">`) sobre `<main className="flex-1">` sin `id="main-content"`. Conviene añadirle `id="main-content"` en una mejora posterior.

---

### `T7` — Documentación, Gobernanza y Política de Seguridad (`MEJ-16`, `OPI-04`, `OPI-05`) — **`APROBADA`**

**Evidencia verificada:**
- [README.md](file:///home/localhostdiluk/Escritorio/Agendur/README.md) (`387` líneas): actualizado a Bun `1.4.2`, Turborepo `^2.11.11`, sin `Preline`, `shadcn` marcado como `devDependency`, rutas reales (incluyendo `/legal/terminos`, `/legal/privacidad`, `/beneficios`, `/403` y las 8 rutas protegidas), tabla de los 24 Route Handlers verificada contra `apps/web/app/api/**/route.ts`, variables `STRIPE_PRICE_STARTER/PRO/BUSINESS_*` alineadas con `.env.example`, comportamiento fail-closed de Turnstile/Stripe y comandos reales (`typecheck`, `lint`, `test`, `test:e2e`, `build`, `bun audit --audit-level=high`). Eliminadas referencias rotas (`tasks/`, `PLAN.md`, `PLAN_SOLUCIONES_BACKEND.md`, `SUPABASE_OLEADA3_CIERRE.md`).
- [SECURITY.MD](file:///home/localhostdiluk/Escritorio/Agendur/SECURITY.MD) (`115` líneas): política formal de divulgación coordinada, canales `seguridad@agendur.app` / `soporte@agendur.app`, SLAs y resumen fiel de controles activos (RLS, `service_role`, cookies, `origin.ts`, fail-closed Turnstile/Stripe, Redis rate limit, `22P02`, upload magic bytes, Sentry scrubbing, cabeceras OWASP).
- [INVENTARIO_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/INVENTARIO_BACKEND.md): reemplaza `ModalEditarServicio` por `ModalNuevoServicio (con prop servicioToEdit)` en `L321` y documenta el retiro de `getSucursalesByNegocio` dejando `servicio.ts` en `230 <= 250` líneas (`L136`, `L147-L149`, `L205-L207`, `L362`).
- [apps/web/AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/AGENTS.md) (`25` líneas): conserva íntegro el bloque `<!-- BEGIN:nextjs-agent-rules -->...<!-- END:nextjs-agent-rules -->` (`L1-L9`, verificado contra `backup-pre-plan-c-mejorable`) y añade enlaces normativos del monorepo.
- [AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/AGENTS.md) (`77` líneas) y [CLAUDE.md](file:///home/localhostdiluk/Escritorio/Agendur/CLAUDE.md) (`17` líneas) creados en raíz con todos los enlaces relativos verificados (`0` enlaces rotos en `README.md`, `SECURITY.MD`, `docs/INVENTARIO_BACKEND.md`, `AGENTS.md`, `CLAUDE.md`, `apps/web/AGENTS.md`).

> *Nota observacional menor (fuera de alcance de T7):* `docs/BACKEND_SUPABASE.md:64` conserva la nota histórica de la oleada C (`conserva exports createSucursal/getSucursalesByNegocio`).

---

## 3. Verificación de Límites de Líneas (`wc -l`)

Todos los archivos modificados o creados cumplen estrictamente `REGLAS_FRONTEND.md §1` y `REGLAS_BACKEND.md §1`:

| Archivo | Líneas (`wc -l`) | Límite | Estado |
|---|---:|---:|---|
| `apps/web/app/(negocio)/dashboard/page.tsx` | `91` | `100` | OK |
| `apps/web/app/(negocio)/agendas/page.tsx` | `99` | `100` | OK |
| `apps/web/app/(landing)/page.tsx` | `50` | `100` | OK |
| `apps/web/app/layout.tsx` | `39` | `100` | OK |
| `apps/web/app/(negocio)/personal/PersonalView.tsx` | `107` | `150` | OK |
| `apps/web/components/landing/SocialProofMarquee.tsx` | `100` | `150` | OK |
| `apps/web/components/landing/Navbar.tsx` | `99` | `150` | OK |
| `apps/web/components/landing/Footer.tsx` | `106` | `150` | OK |
| `apps/web/components/landing/HeroSection.tsx` | `83` | `150` | OK |
| `apps/web/components/theme/ThemeProvider.tsx` | `82` | `150` | OK |
| `apps/web/components/negocio/agendas/AgendaCronogramaRow.tsx` | `103` | `150` | OK |
| `apps/web/components/negocio/agendas/AgendaWeekCita.tsx` | `66` | `150` | OK |
| `apps/web/components/negocio/agendas/AgendaMonthCell.tsx` | `79` | `150` | OK |
| `apps/web/components/negocio/agendas/AgendaFilters.tsx` | `70` | `150` | OK |
| `apps/web/components/negocio/agendas/AgendaViewTabs.tsx` | `35` | `150` | OK |
| `apps/web/components/negocio/agendas/AgendaMonth.tsx` | `64` | `150` | OK |
| `apps/web/components/negocio/personal/PersonalRolesModal.tsx` | `121` | `150` | OK |
| `apps/web/components/negocio/personal/PersonalColaboradorActions.tsx` | `89` | `150` | OK |
| `apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx` | `81` | `150` | OK |
| `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx` | `59` | `150` | OK |
| `apps/web/lib/hooks/use-shell-branch.ts` | `80` | `100` | OK |
| `apps/web/lib/hooks/use-agenda-ui.ts` | `67` | `100` | OK |
| `apps/web/lib/hooks/use-shell-actions.ts` | `70` | `100` | OK |
| `apps/web/lib/hooks/use-auth-me.ts` | `13` | `100` | OK |
| `apps/web/lib/hooks/use-modal-colaborador-create.ts` | `81` | `100` | OK |
| `apps/web/lib/hooks/use-personal-actions.ts` | `56` | `100` | OK |
| `apps/web/lib/utils/api-error.ts` | `89` | `100` | OK |
| `apps/web/lib/utils/slug.ts` | `16` | `100` | OK |
| `apps/web/lib/utils/register-validation.ts` | `85` | `100` | OK |
| `apps/web/lib/utils/cita-drawer-helpers.ts` | `87` | `100` | OK |
| `apps/web/lib/security/origin.ts` | `60` | `250` (`60` Plan C) | OK |
| `apps/web/lib/security/rate-limit.ts` | `240` | `250` | OK |
| `apps/web/lib/security/turnstile.ts` | `97` | `250` | OK |
| `apps/web/lib/auth/negocio-access.ts` | `190` | `250` | OK |
| `apps/web/lib/backend/reservas/citas-negocio.ts` | `246` | `250` | OK |
| `apps/web/lib/backend/sucursales/servicio.ts` | `230` | `250` | OK |
| `apps/web/lib/payments/suscripcion-negocio.ts` | `210` | `250` | OK |
| `apps/web/app/api/auth/me/route.ts` | `143` | `150` | OK |
| `apps/web/app/api/auth/login/route.ts` | `126` | `150` | OK |
| `apps/web/app/api/cliente/reservas/route.ts` | `118` | `150` | OK |
| `apps/web/app/api/auth/{register,account,logout,callback,profile,business}/route.ts` | `93 / 66 / 60 / 49 / 41 / 24` | `150` | OK |

*(Exentos según `REGLAS_FRONTEND.md §1` o archivos de datos/tipos: `components/ui/Modal.tsx` `226`, `lib/types/index.ts` `320`, `lib/landing-i18n.ts` `443`, `app/globals.css` `1527`.)*

---

## 4. Dictamen Final de Ronda 1

**VEREDICTO GLOBAL: PLAN C APROBADO (`7/7` tareas `APROBADA`, `0` rechazadas).**  
Todas las verificaciones estáticas (`typecheck`, `eslint --max-warnings=0`, análisis Tarjan SCC, frontera cliente/servidor, `wc -l`, greps obligatorios, enlaces documentales), pruebas unitarias/integración (3 corridas consecutivas + aislamiento de mocks) y build de producción offline (`42/42` rutas) pasaron sin errores ni regresiones.
