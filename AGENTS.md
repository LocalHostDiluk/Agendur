# AGENTS.md — Guía de ingeniería y gobernanza de Agendur

Repositorio monorepo de **Agendur** (SaaS multiempresa de gestión de citas, sucursales, profesionales y portal de reservas).

## 1. Lectura obligatoria antes de modificar código

1. Si existe `.codegraph/` en la raíz, consulta CodeGraph (`codegraph_explore` o `codegraph explore "<consulta>"`) antes de recorrer o buscar código manualmente.
2. Lee las reglas normativas aplicables según el área que vayas a tocar:
   - [Reglas de construcción — Frontend](docs/reglas/REGLAS_FRONTEND.md)
   - [Reglas de construcción — Backend](docs/reglas/REGLAS_BACKEND.md)
   - [Backend y Supabase remoto (documento canónico)](docs/BACKEND_SUPABASE.md)
   - [Inventario integral del backend](docs/INVENTARIO_BACKEND.md)
   - [Sistema de diseño unificado](docs/dise%C3%B1o/Design-system.md)
   - [Reglas de Next.js 16 y enlaces locales en `apps/web`](apps/web/AGENTS.md)
   - [Política de seguridad](SECURITY.MD)

## 2. Arquitectura del workspace

- **Gestor y orquestación:** Bun `1.4.2` + Turborepo `^2.11.11` (`package.json`, `turbo.json`, `bun.lock`).
- **Aplicación principal (`apps/web/`):** monolito modular full-stack en **Next.js `16.4.6`** (App Router), **React `19.2.8`**, **TypeScript `^5`**, **Tailwind CSS `^4`**, **TanStack React Query `^5.102.8`**, **Supabase** (`@supabase/supabase-js` + `@supabase/ssr`), **Stripe `^22.6.1`** y **Sentry `^10.78.0`**.
  - `apps/web/app/` — App Router (`(landing)`, `(beneficios)`, `(auth)`, `(negocio)`, `(cliente)`, `403/`, `api/`).
  - `apps/web/components/` — Componentes organizados por dominio (`auth`, `beneficios`, `cliente`, `errors`, `landing`, `negocio/<subdominio>`, `providers`, `security`, `theme`, `ui`).
  - `apps/web/lib/hooks/` y `apps/web/lib/query/` — Hooks de consulta/mutación y cliente HTTP (`apiFetch`).
  - `apps/web/lib/backend/` — Lógica de dominio (`auth`, `configuracion`, `notificaciones`, `personal`, `profesionales`, `reservas`, `servicios`, `sucursales`).
  - `apps/web/lib/payments/` — Planes (`STRIPE_PRICE_STARTER/PRO/BUSINESS_*`), guardas de suscripción y adaptadores Stripe/manual.
  - `apps/web/lib/security/` — Origen CSRF tras reverse proxy (`origin.ts`), rate limiting atómico en Upstash Redis (`rate-limit.ts`) y Cloudflare Turnstile fail-closed (`turnstile.ts`).
  - `apps/web/lib/supabase/` — Clientes separados por frontera (`client.ts`, `server.ts`, `admin.ts`).
  - `apps/web/proxy.ts` — Convención Proxy de Next.js 16; refresca sesión SSR y protege por redirección las 8 rutas del panel (`/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos`, `/reportes`).
- **Base de datos (`supabase/`):** 26 migraciones SQL versionadas en `supabase/migrations/` (hasta `20261120120000_wave4_urgent_security_and_schedules.sql`) y matriz de pruebas SQL (`supabase/tests/wave3_role_matrix_rollback.sql`). Las migraciones aplicadas son inmutables.

## 3. Límites obligatorios de líneas (`wc -l`)

### Frontend (`docs/reglas/REGLAS_FRONTEND.md §1`)

| Tipo de archivo | Límite máximo | Notas |
|---|---:|---|
| `page.tsx`, `layout.tsx`, `loading.tsx` | `100` | `page.tsx` solo importa y compone; si necesita props de prueba usar `<Modulo>View.tsx` |
| Componente `.tsx` | `150` | `components/ui/**` está exento |
| Hook o utilidad `.ts` | `100` | Barrels puros `index.ts` (solo re-exports) están exentos |

### Backend (`docs/reglas/REGLAS_BACKEND.md §1`)

| Unidad | Objetivo máximo | Notas |
|---|---:|---|
| `app/api/**/route.ts` | `150` | Rutas delgadas; delegar operación en `lib/backend/**` o `lib/payments/**` |
| Módulo interno (`lib/backend/**`, `lib/payments/**`, `lib/security/**`, `lib/auth/**`) | `250` | `lib/backend/sucursales/servicio.ts` queda en `<= 250` tras retirar `getSucursalesByNegocio` |
| Función | `60` | Objetivo de diseño; no partir transacciones SQL o flujos de compensación solo por conteo |

Nunca entregues un archivo nuevo o modificado que exceda su límite sin una justificación explícita aprobada según las reglas.

## 4. Invariantes de arquitectura y calidad

- **Cero ciclos SCC (`0` ciclos):** prohibido introducir dependencias circulares en `apps/web/{app,components,lib}`.
  - Los hooks individuales no deben importar otros hooks a través del barrel `lib/hooks/index.ts`; usa imports relativos directos (ej. `./use-shell-branch`).
  - Los tipos compartidos entre cliente, servidor y hooks van en `apps/web/lib/types/index.ts`.
- **Frontera cliente/servidor estricta:** `lib/supabase/admin.ts`, `lib/supabase/server.ts`, `lib/backend/**`, `lib/payments/**` (salvo tipos) y variables sin prefijo `NEXT_PUBLIC_` jamás deben importarse directa ni transitivamente desde componentes cliente o hooks.
- **Reutilización y ubicaciones oficiales:** antes de crear un componente, hook o utilidad, busca existentes en `components/ui/`, `components/negocio/<subdominio>/`, `lib/hooks/` y `lib/utils/`. Prohibido crear carpetas `_components`, `shared`, `common`, `helpers` o nuevos `utils.ts`.
- **Deuda estructural diferida (`OPI-04`):** los refactors transversales pospuestos post-lanzamiento (`MEJ-04` migración masiva de `<button>`/`Table`/`Modal`/`fetch`, `MEJ-05` desacople Server/Client en `page.tsx`, `MEJ-06` sustitución de `154` hex inline y `focus:outline-*`, `MEJ-07` partición de `~26–28` funciones backend `> 60` líneas) no deben mezclarse con cambios puntuales sin autorización explícita.
- **Seguridad:**
  - Todo endpoint mutante autenticado en `/api/auth/*` valida origen con `assertTrustedOrigin` (`lib/security/origin.ts`).
  - Todo endpoint privado valida sesión, capacidad (`requireNegocioAccess`) y pertenencia multiempresa; toda consulta con `service_role` filtra explícitamente por `negocio_id` / alcance autorizado.
  - No desactivar RLS, no reabrir grants de `anon`, ni introducir fallbacks `fail-open` para Turnstile o webhooks de Stripe en producción.
- **Pruebas y tipos:** prohibido `@ts-ignore`, `any` injustificado, `console.log` residuales o rebajar/alterar aserciones de tests existentes para forzar verde.

## 5. Comandos de verificación (desde la raíz)

```bash
bun run typecheck   # next typegen && tsc --noEmit (0 errores)
bun run lint        # eslint --max-warnings=0 (0 errores, 0 warnings)
bun run test        # bun test en apps/web (0 fallos)
bun run build       # next build de producción (42/42 rutas)
bun run test:e2e    # playwright test en apps/web (requiere Chromium instalado)
bun audit --audit-level=high   # auditoría SCA (requiere acceso a red; activo en CI)
git diff --check    # higiene de espacios/conflictos
```

Al modificar archivos `apps/web/AGENTS.md`, conserva siempre intacto el bloque delimitado por `<!-- BEGIN:nextjs-agent-rules -->` y `<!-- END:nextjs-agent-rules -->`.
