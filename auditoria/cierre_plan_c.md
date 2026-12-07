# Cierre del Plan C (`PLAN_C_MEJORABLE`) y Evaluación Estratégica `D. OPINIÓN`

- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur`
- **Fecha de cierre:** 2026-11-22
- **Checkpoint / rama de respaldo previa al Plan C:** `backup-pre-plan-c-mejorable` (commit `5e73256`)
- **Documentos base:**
  - [AUDITORIA.md](file:///home/localhostdiluk/Escritorio/Agendur/AUDITORIA.md)
  - [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md)
  - [revision_plan_c_ronda1.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_c_ronda1.md)
  - [cierre_plan_a.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_a.md)
  - [cierre_plan_b.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_b.md)

---

## 1. Resumen de Cierre del Plan C (`T1`–`T7`)

La ejecución del Plan C (`C. MEJORABLE`: `MEJ-01`..`MEJ-17` + `3` residuales del Plan A) finalizó en **Ronda 1** con veredicto **`7 APROBADA / 0 RECHAZADA`** sobre **`69` archivos rastreados modificados**, **`6` archivos huérfanos eliminados** (`PrelineScript.tsx`, `ThemeSwitch.tsx`, `animated-list.tsx`, `blur-fade.tsx`, `marquee.tsx`, `number-ticker.tsx`) y **`3` archivos nuevos de código/gobernanza** respecto a `backup-pre-plan-c-mejorable` (`5e73256`):
- `apps/web/lib/security/origin.ts`
- `AGENTS.md`
- `CLAUDE.md`

### Línea base local verificada tras Plan C (`Ronda 1`)

| Verificación | Resultado exacto observado |
|---|---|
| `bun run typecheck` | `exit 0` (`next typegen && tsc --noEmit`, `0` errores) |
| `bun run lint` | `exit 0` (`eslint --max-warnings=0`, **`0` errors, `0` warnings**) |
| `bun test` (3 corridas consecutivas sin caché en `apps/web`) | `exit 0` — **`620 pass, 0 fail`, `3,656 expect()` en `51` archivos** (`7.53s`, `6.53s`, `5.45s`; `0` flakiness; ejecutada con mocks locales y `NODE_ENV=test`) |
| Aislamiento `mock.module` | `processing-overlay.test.tsx + realtime.test.ts` → **`21/21`** (`94 expect()`); `errors.test.tsx + realtime.test.ts` → **`20/20`** (`102 expect()`) |
| `bun run build` (offline) | `exit 0` (`Next.js 16.3.4 (Turbopack)`, **`42/42` rutas**, `Proxy (Middleware)` activo) |
| `bun install --frozen-lockfile --dry-run` | `exit 0` (`19.00ms`, `bun.lock` sincronizado offline tras mover `shadcn` a `devDependencies`) |
| Grafo de imports (`Tarjan SCC`) y frontera | **`0` ciclos (`0` SCC)** en **`426` archivos** `.ts`/`.tsx` de `apps/web/{app,components,lib}` y **`0` fugas cliente/servidor** en `297` raíces cliente/hook/componente |
| Límites de líneas (`wc -l`) | **`0` violaciones** frente a `REGLAS_FRONTEND.md §1` y `REGLAS_BACKEND.md §1` (`servicio.ts` `230 <= 250`, `citas-negocio.ts` `246 <= 250`, `origin.ts` `60 <= 60`, `dashboard/page.tsx` `91 <= 100`, `agendas/page.tsx` `99 <= 100`, `layout.tsx` `39 <= 100`, `PersonalView.tsx` `107 <= 150`) |
| `git diff --check` | `exit 0` (salida vacía, sin errores de formato ni conflictos) |
| Navegador real (Playwright E2E / FOUC / teclado) | **`estado desconocido`** (`NO_SYSTEM_CHROME`, `NO_MS_PLAYWRIGHT_CACHE`) |
| Staging / SQL / Red (`bun audit`) / Proveedores | **`estado desconocido`** (`FOR UPDATE` en 2 RPCs de `20261120120000`, `wave3_role_matrix_rollback.sql`, `verify-wave3-remote.ts`, `CSP`/proxy TLS en staging, Sentry vivo, Auth SMTP, Stripe/Turnstile/Upstash Redis live y `bun audit --audit-level=high` online) |

### Conteo consolidado de `C. MEJORABLE` (`MEJ-01`..`MEJ-17`) y Residuales del Plan A

| Grupo de estado tras Plan C (`Ronda 1`) | Conteo | IDs | Detalle resumido |
|---|---:|---|---|
| **Cerrados en código, tests, manifiestos o docs locales** | **9** | `MEJ-01`, `MEJ-02`, `MEJ-03`, `MEJ-08`, `MEJ-09`, `MEJ-12`, `MEJ-14`, `MEJ-16`, `MEJ-17` | Flags `429`/Turnstile y tests sin `[401,500]` (`T1`/`T3`), retiro `preline` + `shadcn` a `devDependencies` + `bun.lock` (`T4`), retiro 6 huérfanos + `getSucursalesByNegocio` (`T3`/`T4`/`T6`), tipos `Negocio`/`AuthMeResponse` + deduplicación `/api/auth/me` + `generateSlug` (`T2`), UUID/`22P02` + E.164 en todas las sucursales + `notas_admin <= 1000` (`T3`), `--max-warnings=0` con `0` warnings (`T4`), limpieza landing/`#main-content`/`Navbar`/`Footer` (`T6`), docs `README`/`SECURITY`/`INVENTARIO`/`AGENTS`/`CLAUDE` (`T7`), retiro `<PendingBadge>` y enlaces en Agendas/Dashboard/Personal (`T5`). *(Nota: la adopción masiva de `zod` y el cambio de heurística `isClienteNuevo`/compensación en baja quedaron fuera del alcance acotado de Plan C.)* |
| **Cerrados en código/config local con validación viva en `estado desconocido`** | **4** | `MEJ-10`, `MEJ-11`, `MEJ-13`, `MEJ-15` | `lib/security/origin.ts` tras reverse proxy TLS (`T1`/`T3`, pendiente prueba en staging), `poweredByHeader: false` + `Permissions-Policy` + `CSP` en `next.config.ts` (`T3`, pendiente prueba en staging), teclado en Agendas + `defaultSucursalId` + backdrop `PersonalRolesModal` (`T5`, pendiente navegador real) y `try/catch` en `ThemeProvider` + script anti-FOUC en `layout.tsx` (`T4`, pendiente FOUC/visual real; skeletons y `accentColor` dinámico fuera de alcance Plan C). |
| **Diferidos post-lanzamiento según `OPI-04`** | **4** | `MEJ-04`, `MEJ-05`, `MEJ-06`, `MEJ-07` | `MEJ-04` (resueltos `normalizeSupabaseUrl` en `T2` y backdrop en `T5`; pospuesta migración de `108` `<button>`, `7` tablas, `7` modales/drawers y `6` `fetch()`), `MEJ-05` (`8` `page.tsx` `"use client"` y queries en componentes), `MEJ-06` (`154` hex inline, `46` `outline-none/hidden` y `6` multi-exports, con `:focus-visible` global activo), `MEJ-07` (`servicio.ts` ya en `230 <= 250`L; pospuesta partición de `~26–28` funciones `> 60`L y `{ ok, success }`). |
| **Total `C. MEJORABLE`** | **17** | `MEJ-01`..`MEJ-17` | **`13` cerrados en alcance Plan C** (`9` locales + `4` locales con staging/navegador en `estado desconocido`) y **`4` diferidos post-lanzamiento (`OPI-04`)**. |
| **Residuales de Plan A cerrados (`T5`)** | **3** | `INC-01`, `INC-03`, `INC-08` | Retirado `"en tiempo real."` en `PagosHeaderBanner.tsx:15` (`INC-01`), conectado `onEditHorario` en `PersonalView.tsx:99` y `"Ver horarios"` en `PersonalColaboradorActions.tsx` (`INC-03`), y conectado `useSelectedBranchId()` para filtrar `Dashboard` (`dashboard/page.tsx`) y `Agendas` (`use-agenda-ui.ts`) por sede global (`INC-08`). |

---

## 2. Notas Menores Residuales y Pendientes en Staging (`estado desconocido`)

### Notas menores observacionales detectadas en Ronda 1
1. **Skip link `#main-content` en `/beneficios`:** [apps/web/app/(beneficios)/beneficios/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(beneficios)/beneficios/page.tsx#L18) renderiza `<Navbar />` (que contiene `<a href="#main-content">`) sobre `<main className="flex-1">` sin atributo `id="main-content"`. Impacto menor de accesibilidad por teclado en esa ruta secundaria; conviene añadir `id="main-content"` antes o justo después de entrega.
2. **Nota histórica en documento de arquitectura:** [docs/BACKEND_SUPABASE.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/BACKEND_SUPABASE.md#L64) conserva la frase histórica de la oleada C `"conserva exports createSucursal/getSucursalesByNegocio"`, aunque `getSucursalesByNegocio` ya fue retirada en Plan C `T3` (con `docs/INVENTARIO_BACKEND.md` sí actualizado en `T7`).
3. **Observaciones heredadas menores fuera de alcance del Plan C:**
   - Confirmación comercial de razón social y RFC fiscal definitivos en `LegalTermsServiceAndPlans.tsx` y `LegalPrivacyIntroAndRoles.tsx` (`INC-11`).
   - Happy path `200` directo de handler en `POST /api/auth/login` y `GET /api/negocio/configuracion` (`INC-13`), más mocks parciales de `@sentry/nextjs` sin `captureRouterTransitionStart` en `processing-overlay.test.tsx`/`errors.test.tsx` (`INC-12`) y ausencia deliberada de `withSentryConfig`/source maps para preservar build offline (`INC-12`).
   - Detalles fuera de alcance del Plan C en `MEJ-08` (heurística `isClienteNuevo` y compensación de baja), `MEJ-09` (adopción de `zod` / longitud explícita en `catalogo/route.ts`) y `MEJ-15` (`PortalSkeletons`, fecha fija en `agendas/loading.tsx` y `accentColor` fijo en `BookingPortal.tsx:105`).

### Bloque de pendientes obligatorios en Staging, Red y Navegador (`estado desconocido`)
1. **Supabase remoto y pruebas SQL (`dolpnpuycjfppflcqexe` / staging):**
   - Ejecutar la parte pendiente de [20261120120000_wave4_urgent_security_and_schedules.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql): recrear con `FOR UPDATE` las 2 RPCs `public.replace_special_schedule` y `public.replace_professional_schedule` (bloqueadas en MCP por confirmación interactiva ante `delete from`) y registrar la migración en `supabase_migrations.schema_migrations`.
   - Ejecutar `supabase/tests/wave3_role_matrix_rollback.sql` y `apps/web/scripts/verify-wave3-remote.ts`.
   - Verificar en Auth Dashboard remoto *Leaked Password Protection* (`INF-03`), `minimum_password_length >= 8` y entrega SMTP real (recuperación de contraseña `INC-09`, `INC-17`).
2. **Navegador real (Chromium / Playwright E2E y UX visual):**
   - Instalar navegador y correr `bun run test:e2e` (`booking.pw.ts`, `booking-branches.pw.ts`) y smoke E2E de flujos reales: upload con cookies `HttpOnly` (`URG-08`), horarios semanales (`INC-03`), personal (`INC-06`), cita manual (`INC-07`), suscripción (`INC-05`), filtro global de sede (`INC-08`), navegación por teclado en Agendas y cierre por backdrop en `PersonalRolesModal` (`MEJ-13`).
   - Comprobar visualmente FOUC/modo oscuro con storage bloqueado (`MEJ-15`), responsive 320px y skip link `#main-content` (`MEJ-14`).
3. **Infraestructura, cabeceras HTTP, proveedores y red:**
   - Validar detrás de reverse proxy HTTPS real las variables `TRUST_PROXY_HEADERS`/`TRUST_CF_HEADERS` (`MEJ-10`) y ejecutar `curl -I` + inspección de consola en navegador para confirmar ausencia de `X-Powered-By`, presencia de `Permissions-Policy` y compatibilidad de `Content-Security-Policy` (`MEJ-11`) con Stripe, Turnstile, Supabase y Sentry.
   - Validar con credenciales reales Stripe (Checkout/Portal/webhooks fail-closed), Cloudflare Turnstile, Upstash Redis (`429`), telemetría viva Sentry + scrubbing PII y correr `bun audit --audit-level=high` en entorno con acceso a red (`INC-18`).

---

## 3. Evaluación de `D. OPINIÓN` (`OPI-01`..`OPI-05`) frente a Planes B, A y C (Para Discusión — Sin Ejecutar)

> [!NOTE]
> Esta sección contrasta las **5 recomendaciones estratégicas (`OPI-01`..`OPI-05`)** contra lo ya ejecutado en los **Planes B, A y C** para que el usuario decida el cierre definitivo previo al paso a staging y producción. No implica modificaciones automáticas.

| ID | Qué recomendaba la auditoría | Qué se ejecutó ya en Planes B, A y C | Qué queda pendiente para discutir con el usuario |
|---|---|---|---|
| **`OPI-01`**<br>*(Recorte estratégico MVP)* | Deshabilitar/ocultar módulos simulados (`/pagos`, `/reportes`, Google OAuth, switch de anticipo, usuarios fantasma, promesas WhatsApp/Realtime, campana/buscador simulados) y redirigir upgrade de Dashboard al flujo real `POST /api/negocio/suscripcion`. | **Adoptada en Plan A (`T1`–`T7`) y cerrada en Plan C (`T5`)** con dos mejoras funcionales reales en lugar de ocultarlas: en `INC-06` se conectó `/api/negocio/personal` en `ConfiguracionTabUsuarios`, y en `INC-08` se conectó `⌘K` y el filtro global por sede (`useSelectedBranchId` en `Dashboard` y `Agendas`). Siguen deshabilitados `"Pronto"`/`"Próximamente"` `/pagos` (sin copy `"en tiempo real."`), `/reportes`, anticipo en línea, Google OAuth, WhatsApp real, `/clientes` y `supabase_realtime`. | Confirmar que el alcance MVP actual (sin Stripe Connect en `/pagos`, analítica real en `/reportes`, cobro de anticipos, Google OAuth, WhatsApp real, autocancelación online ni `/clientes`/`Realtime`) es el aprobado para salir a producción y confirmar datos fiscales definitivos (`razón social`/`RFC`) en `INC-11`. |
| **`OPI-02`**<br>*(Hoja de ruta en 3 oleadas a 15 días)* | Secuenciar en: **Días 1–3** seguridad/facturación/build (`URG-01..05`, `URG-24`, `URG-25`, `URG-33`); **Días 4–9** flujos E2E (`INC-03`, `URG-06`, `URG-08`, `URG-10..14`, `INC-07`); **Días 10–15** cierre público/legal y staging (`URG-15`, `URG-31`, `INC-11`, `URG-22`, `MEJ-14`, staging). | **Las 3 oleadas de código quedaron ejecutadas** mediante **Plan B** (`URG-01`..`URG-33` + backend `INC-03`), **Plan A** (`INC-01`..`INC-18`) y **Plan C** (`MEJ-01`..`MEJ-03`, `MEJ-08`..`MEJ-17`, `normalizeSupabaseUrl` y `3` residuales de Plan A). | Únicamente falta completar el tramo de **validación viva en staging** de la Fase 3 (bloqueado localmente por entorno sin red ni Chromium). |
| **`OPI-03`**<br>*(Validación obligatoria en staging para cerrar `estado desconocido`)* | Validar en staging real: `next build` completo, `wave3_role_matrix_rollback.sql`, `verify-wave3-remote.ts` parametrizado, Playwright E2E en Chromium real (`Recharts`, `Preline`, `TurnstileWidget`, `<dialog>`, FOUC, 320px/teclado) y auditoría manual de Supabase (migraciones, Storage, *Leaked Password Protection*). | **Avance parcial en Plan B y Plan C:** `next build` offline (`42/42`), parametrización de `verify-wave3-remote.ts` y reparación estática de `e2e/*.pw.ts` en Plan B; verificación remota en `dolpnpuycjfppflcqexe` de `URG-01`, `URG-10`, `URG-16`, `URG-27`, `URG-28` y `get_advisors` (`0` alertas nuevas); retiro de `Preline` en Plan C `T4` (ya no requiere validación); añadido `CSP`/headers (`MEJ-11`), `origin.ts` (`MEJ-10`) y anti-FOUC (`MEJ-15`). | **`OPI-03` sigue vigente como gate obligatorio pre-producción:** falta aplicar las 2 RPCs `FOR UPDATE` de `20261120120000`, correr `wave3_role_matrix_rollback.sql`, `verify-wave3-remote.ts`, `bun run test:e2e` en Chromium real, probar `CSP`/reverse proxy/FOUC/320px, comprobar *Leaked Password Protection* + Auth SMTP + Stripe + Turnstile + Redis + Sentry en vivo y correr `bun audit` con red. |
| **`OPI-04`**<br>*(Criterio arquitectónico: refactorizar ahora vs posponer)* | Hacer pre-entrega: (1) ciclo SCC de 42 archivos (`URG-23`), (2) `shadcn` a `devDependencies` y retirar `preline` (`MEJ-02`), (3) retirar `getSucursalesByNegocio` (`MEJ-03`), (4) política PostgREST `authenticated` (`URG-16`). Posponer: dividir `26`–`28` funciones `> 60`L (`MEJ-07`), migrar `108` `<button>`/`7` tablas (`MEJ-04`), reescribir tests acoplados a Tailwind (`QA-11`), priorizando hooks críticos + `--coverage`. | **Ejecutado todo el bloque pre-entrega:** `URG-23` (`0` ciclos en Plan B), `URG-16` (triggers SQL `enforce_subscription_and_quota` activos en remoto en Plan B), `7` hooks críticos con `createRoot`+`act` (`INC-14` en Plan A `T13`), `MEJ-02`/`MEJ-03` en Plan C (`preline` y `6` huérfanos retirados, `shadcn` a `devDependencies`, `servicio.ts` en `230 <= 250`L), más `normalizeSupabaseUrl` (`T2`) y backdrop modal (`T5`). Pospuestos formalmente: **`MEJ-04`** (masivo), **`MEJ-05`**, **`MEJ-06`** y **`MEJ-07`**. *(Nota: `--coverage` no se ejecutó en las corridas.)* | Confirmar si se cierra la ventana pre-lanzamiento con el diferimiento formal de `MEJ-04`..`MEJ-07`, `QA-11`, hooks secundarios y las notas menores (`beneficios/page.tsx:18`, `docs/BACKEND_SUPABASE.md:64`), o si el usuario desea corregir esas 2 notas menores antes de pasar a staging. |
| **`OPI-05`**<br>*(Alineación de toolchain y gobernanza)* | Sincronizar Bun (`1.3.14` → `1.4.2`), activar `--max-warnings=0` en ESLint (`MEJ-12`), crear `.env.example` (`STRIPE_PRICE_STARTER/PRO/BUSINESS_*`, `INC-17`), y enlazar `docs/reglas/*` y `docs/BACKEND_SUPABASE.md` desde `CLAUDE.md`/`AGENTS.md` en raíz (`MEJ-16`). | **Completado al 100%** entre Plan B (`URG-33`: Bun `1.4.2` y `typecheck`), Plan A (`T11`: `.env.example`) y Plan C (`T4`: `--max-warnings=0` con `0` warnings; `T7`: `AGENTS.md` y `CLAUDE.md` creados en raíz, `apps/web/AGENTS.md`, `README.md`, `SECURITY.MD` e `INVENTARIO_BACKEND.md` actualizados). | Decidir únicamente si el workflow de CI actual (`lint`, `typecheck`, `test`, `build`, `bun audit --audit-level=high`) es suficiente o si se desea añadir en una etapa futura verificación automática de `wc -l` / E2E / SQL en CI. |
