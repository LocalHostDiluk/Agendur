# Ejecución de Tarea `T7` — Plan C (Lote 3)

- **IDs de auditoría resueltos:** `MEJ-16`, `OPI-04` (documentación de deuda diferida), `OPI-05`
- **Especificación fuente:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L446-L480)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md), [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md), [BACKEND_SUPABASE.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/BACKEND_SUPABASE.md)

## 1. Verificación directa previa en el repositorio

Se contrastaron los datos reales antes de redactar la documentación en:
- [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json) (`packageManager: "bun@1.4.2"`, `turbo: "^2.11.11"`, scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`).
- [apps/web/package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json) (`lint: "eslint --max-warnings=0"`, `typecheck: "next typegen && tsc --noEmit"`, `shadcn: "^4.21.0"` en `devDependencies`, `test:e2e: "playwright test"`).
- [.env.example](file:///home/localhostdiluk/Escritorio/Agendur/.env.example) y [plans.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/plans.ts) (`STRIPE_PRICE_STARTER/PRO/BUSINESS_*` prioritarias y `EMPRENDEDOR`/`PYME`/`ENTERPRISE` solo como fallback legado).
- [.github/workflows/ci.yml](file:///home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml) (`bun-version: 1.4.2`, `bun install --frozen-lockfile`, `bun audit --audit-level=high`, `typecheck`, `lint`, `test`, `build`).
- Rutas App Router y Route Handlers bajo `apps/web/app/` (`24` archivos `route.ts`), [proxy.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/proxy.ts) (`8` rutas protegidas en `PROTECTED_ROUTES`), [next.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/next.config.ts) (`poweredByHeader: false`, `CSP`, `Permissions-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`), [turnstile.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/turnstile.ts), [stripe-webhooks.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-webhooks.ts), [rate-limit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/rate-limit.ts), [origin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/origin.ts) y [sentry-scrub.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/sentry-scrub.ts).

## 2. Cambios implementados

1. **[README.md](file:///home/localhostdiluk/Escritorio/Agendur/README.md) (`387` líneas):**
   - Actualizada la tabla de tecnologías con Bun `1.4.2`, Turborepo `^2.11.11`, retiro de `Preline` de tecnologías activas y `shadcn` (`^4.21.0`) marcado en `devDependencies`.
   - Eliminadas todas las referencias y enlaces inexistentes (`tasks/`, `docs/planes/PLAN.md`, `PLAN_SOLUCIONES_BACKEND.md`, `SUPABASE_OLEADA3_CIERRE.md`, `/terminos`, `/privacidad`, `/cards`), enlazando en su lugar `AGENTS.md`, `CLAUDE.md`, `SECURITY.MD`, `.env.example`, `docs/reglas/REGLAS_FRONTEND.md`, `docs/reglas/REGLAS_BACKEND.md`, `docs/BACKEND_SUPABASE.md`, `docs/INVENTARIO_BACKEND.md` y `docs/diseño/Design-system.md`.
   - Actualizadas las rutas públicas (`/`, `/beneficios`, `/login`, `/register`, `/reserva/[negocioSlug]`, `/legal/terminos`, `/legal/privacidad`, `/403`), las 8 rutas protegidas en `proxy.ts` (`/onboarding`, `/dashboard`, `/agendas`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` «Pronto», `/reportes` «Pronto») y la tabla completa de los `24` endpoints reales (incluyendo `POST /api/auth/business`, `DELETE /api/auth/account`, `GET / POST / PATCH /api/negocio/citas`, `GET / POST / PATCH / DELETE /api/negocio/sucursales`, `GET / POST / PATCH / /api/negocio/personal`, `POST /api/negocio/upload`, `servicios` y `profesionales`).
   - Actualizada la configuración de entorno referenciando `.env.example`, `/legal/terminos`, `/legal/privacidad`, variables canónicas `STRIPE_PRICE_STARTER/PRO/BUSINESS_*` (con alias legacy como fallback) y comportamiento fail-closed de Turnstile y Stripe Webhooks en producción.
   - Documentados `bun run typecheck`, `bun run test:e2e`, `eslint --max-warnings=0`, `bun audit --audit-level=high`, la protección de las 8 rutas en `proxy.ts`, cabeceras `CSP`/`Permissions-Policy`/`poweredByHeader: false` y el alcance diferido (`OPI-01` / `OPI-04`).
2. **[SECURITY.MD](file:///home/localhostdiluk/Escritorio/Agendur/SECURITY.MD) (`115` líneas):**
   - Sustituidas las 3 líneas truncadas por la política formal completa de seguridad: versiones soportadas (`main`), canal privado de reporte (`seguridad@agendur.app` / `soporte@agendur.app`), información recomendada y pruebas responsables, SLA de acuse (`<= 48 h` hábiles), triaje (`<= 5 d` hábiles) y remediación por severidad (`72 h` Crítica P0, `7 d` Alta, `30 d` Media), y detalle de controles activos verificados (RLS/grants en 16 tablas, `HttpOnly`/`SameSite=Lax`/`Secure`, validación CSRF/origen tras proxy, Turnstile y Stripe webhooks fail-closed, rate limiting Lua en Upstash Redis, validación UUID `22P02`, subida de archivos con magic bytes, scrubbing PII en Sentry, cabeceras OWASP y `bun audit --audit-level=high`).
3. **[INVENTARIO_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/INVENTARIO_BACKEND.md) (`716` líneas):**
   - Reemplazado `ModalEditarServicio` por `ModalNuevoServicio` (con prop `servicioToEdit`) en la tabla de `negocio/servicios/route.ts`.
   - Actualizadas las referencias de `lib/backend/sucursales/servicio.ts` (en mapa C, excepciones de C y tabla histórica A) registrando el retiro de la función huérfana `getSucursalesByNegocio` en Plan C (`T3`, `MEJ-03`), dejando `servicio.ts` en `230 <= 250` líneas sin requerir excepción de tamaño.
4. **[apps/web/AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/AGENTS.md) (`25` líneas):**
   - Conservado intacto el bloque delimitado por `<!-- BEGIN:nextjs-agent-rules -->` y `<!-- END:nextjs-agent-rules -->` y añadidas debajo las referencias a `../../AGENTS.md`, `../../docs/reglas/REGLAS_FRONTEND.md`, `../../docs/reglas/REGLAS_BACKEND.md`, `../../docs/BACKEND_SUPABASE.md`, `../../docs/INVENTARIO_BACKEND.md` y `../../docs/diseño/Design-system.md`.
5. **[AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/AGENTS.md) (`77` líneas, `[NEW]`) y [CLAUDE.md](file:///home/localhostdiluk/Escritorio/Agendur/CLAUDE.md) (`17` líneas, `[NEW]`):**
   - Creado `AGENTS.md` en la raíz con arquitectura del workspace, lectura obligatoria previa, límites `wc -l` de frontend y backend, invariantes (`0` ciclos SCC, frontera cliente/servidor, `OPI-04`, seguridad) y comandos de verificación.
   - Creado `CLAUDE.md` con `@AGENTS.md` y directrices esenciales no negociables previas a cualquier cambio.

## 3. Verificaciones ejecutadas tras la última edición

1. `test -f AGENTS.md && test -f CLAUDE.md && grep -rn "docs/planes/PLAN.md\|PLAN_SOLUCIONES_BACKEND\|SUPABASE_OLEADA3_CIERRE\|ModalEditarServicio" README.md docs/INVENTARIO_BACKEND.md || true`: **exit 0**, `0` coincidencias prohibidas.
2. Validación de enlaces relativos Markdown, anclas `#` y espacios en los 6 archivos (`README.md`, `SECURITY.MD`, `AGENTS.md`, `CLAUDE.md`, `apps/web/AGENTS.md`, `docs/INVENTARIO_BACKEND.md`): **6 archivos comprobados, 0 enlaces o anclas rotas, 0 espacios finales**.
3. `git diff --check`: **exit 0** (salida vacía).
4. `head -n 9 apps/web/AGENTS.md`: bloque `<!-- BEGIN:nextjs-agent-rules -->...<!-- END:nextjs-agent-rules -->` intacto.

---
- `Busqué: package.json, apps/web/package.json, .env.example, .github/workflows/ci.yml, apps/web/app/**, proxy.ts, next.config.ts, lib/payments/plans.ts, lib/security/*, docs/INVENTARIO_BACKEND.md`
- `Reutilicé: documentación canónica vigente (docs/BACKEND_SUPABASE.md, docs/reglas/*, docs/diseño/Design-system.md) y actas de ejecución previas del Plan C`
- `Creé: AGENTS.md, CLAUDE.md y auditoria/ejecucion_planC_T7.md — gobernanza raíz del monorepo y acta de cierre de T7`
- `Líneas por archivo: README.md: 387, SECURITY.MD: 115, docs/INVENTARIO_BACKEND.md: 716, apps/web/AGENTS.md: 25, AGENTS.md: 77, CLAUDE.md: 17`
