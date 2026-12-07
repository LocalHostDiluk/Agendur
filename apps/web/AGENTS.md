<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Reglas del proyecto Agendur (`apps/web`)

Antes de crear o modificar cualquier archivo dentro de `apps/web`, lee las instrucciones de la raíz del monorepo ([AGENTS.md](../../AGENTS.md)) y los documentos normativos vigentes:

- [Reglas de construcción — Frontend](../../docs/reglas/REGLAS_FRONTEND.md) (límites `wc -l`, estructura por dominio/subdominio, estilos y accesibilidad)
- [Reglas de construcción — Backend](../../docs/reglas/REGLAS_BACKEND.md) (límites `wc -l`, frontera servidor/cliente, contratos HTTP y autorización)
- [Backend y Supabase remoto](../../docs/BACKEND_SUPABASE.md) (documento canónico de esquema, contratos, roles y operación remota)
- [Inventario integral del backend](../../docs/INVENTARIO_BACKEND.md) (mapa vigente de módulos, rutas y backlog funcional)
- [Sistema de diseño unificado](../../docs/dise%C3%B1o/Design-system.md) (tokens, tipografía, espaciado, skeletons, estados y accesibilidad)

### Recordatorios rápidos de verificación en `apps/web`

- **Límites `wc -l`:** `page.tsx`/`layout.tsx`/`loading.tsx` `<= 100`; componentes `.tsx` `<= 150` (`components/ui/**` exento); hooks/utils `.ts` `<= 100`; `app/api/**/route.ts` `<= 150`; módulos backend `<= 250`; funciones backend `<= 60` (objetivo de diseño).
- **Cero ciclos SCC y frontera cliente/servidor:** no importar `lib/supabase/{admin,server}`, `lib/backend/**` ni secretos desde componentes o hooks cliente; no crear ciclos entre `lib/hooks/` y barrels.
- **Comandos desde `apps/web` (o vía Turborepo desde la raíz):** `bun run typecheck`, `bun run lint` (`eslint --max-warnings=0`), `bun test`, `bun run build`.
