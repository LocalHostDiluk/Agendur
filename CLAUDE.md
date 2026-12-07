@AGENTS.md

## Directrices esenciales para agentes en Agendur

Lee `@AGENTS.md` y los siguientes documentos normativos **antes de proponer o editar cualquier archivo**:

1. **Frontend:** [REGLAS_FRONTEND.md](docs/reglas/REGLAS_FRONTEND.md) y [Design-system.md](docs/dise%C3%B1o/Design-system.md)
2. **Backend y DB:** [REGLAS_BACKEND.md](docs/reglas/REGLAS_BACKEND.md), [BACKEND_SUPABASE.md](docs/BACKEND_SUPABASE.md) y [INVENTARIO_BACKEND.md](docs/INVENTARIO_BACKEND.md)
3. **Next.js 16:** [apps/web/AGENTS.md](apps/web/AGENTS.md) (respetar intacto el bloque `<!-- BEGIN:nextjs-agent-rules -->...<!-- END:nextjs-agent-rules -->`)
4. **Seguridad:** [SECURITY.MD](SECURITY.MD)

### Reglas no negociables

- Consulta CodeGraph (`codegraph_explore` / `codegraph explore`) primero si existe `.codegraph/` en la raíz.
- Respeta estrictamente los límites `wc -l` (`page.tsx`/`layout.tsx`/`loading.tsx` `<= 100`, `.tsx` `<= 150`, hooks/utils `<= 100`, `route.ts` `<= 150`, módulos backend `<= 250`).
- Mantén **0 ciclos SCC** entre módulos runtime y **0 fugas** de módulos servidor/admin hacia cliente.
- Verifica cada entrega ejecutando `bun run typecheck`, `bun run lint` (`--max-warnings=0`), `bun run test`, `bun run build` (cuando aplique código) y `git diff --check`.
