# Ejecución de Tarea `T2` — Plan C (Lote 1)

- **IDs de auditoría resueltos:** `MEJ-08`, `MEJ-04` (puntual: deduplicación de `normalizeSupabaseUrl`)
- **Especificación fuente:** [PLAN_C_MEJORABLE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_C_MEJORABLE.md#L186-L223)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md), [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios implementados

1. **Alineación de tipos compartidos y re-exportación en `use-auth-me.ts` (`MEJ-08`):**
   - [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/types/index.ts#L8-L37): en `PerfilUsuario` se cambió `rol: RegistroRol | null` a `rol?: RegistroRol | null` (alineado con la proyección de `GET /api/auth/me`); en `Negocio` se actualizó `owner_id: string | null` (alineado con la anonimización de baja en `20260930015253`) y se añadió `desactivado_at?: string | null`.
   - [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/types/index.ts#L264-L285): en `AuthMeResponse` se volvió opcional `user.createdAt?: string` y se añadieron `profesionalIds?: string[]` y `sucursalIds?: string[]` en `access`.
   - [use-auth-me.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-auth-me.ts#L1-L13): se eliminó la interfaz local duplicada y se re-exportó `export type { AuthMeResponse }` desde `@/lib/types` (baja de `27` a `13` líneas).
2. **Deduplicación de `listNegocioAccess` entre `resolveNegocioAccess()` y `GET /api/auth/me` (`MEJ-08`):**
   - [negocio-access.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/auth/negocio-access.ts#L66-L75): agregada la propiedad opcional `availableBusinesses?: { id: string; nombre: string; role: NegocioRole }[]` a `NegocioAccess`.
   - [negocio-access.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/auth/negocio-access.ts#L165-L182): `resolveNegocioAccess()` adjunta `availableBusinesses` mapeado de `accesses` al retornar.
   - [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts#L120-L122): `availableBusinesses` reutiliza `access.availableBusinesses` con fallback `?? (await listNegocioAccess(access.user)).map(...)` para preservar compatibilidad con mocks existentes.
3. **Fallback no vacío en `generateSlug` (`MEJ-08`):**
   - [slug.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/slug.ts#L5-L15): almacena el resultado normalizado en `cleaned` y retorna `cleaned || "negocio"`, evitando slugs vacíos ante entradas sin alfanuméricos ASCII.
4. **Unificación de `normalizeSupabaseUrl` (`MEJ-04` puntual):**
   - [client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/client.ts#L6-L9): mantenido como único punto de definición (`export function normalizeSupabaseUrl`, nodo hoja sin imports locales).
   - [server.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/server.ts#L1-L3), [admin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/admin.ts#L1-L2) y [proxy.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/proxy.ts#L1-L3): eliminadas las 3 copias locales y reemplazadas por `import { normalizeSupabaseUrl } from "@/lib/supabase/client";`.
5. **Ampliación de pruebas en `tests/identity-onboarding.test.ts`:**
   - [identity-onboarding.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/identity-onboarding.test.ts#L217-L304): agregados casos verificando que `GET /api/auth/me` reutiliza `access.availableBusinesses` (tanto con mock de `resolveNegocioAccess` sin llamadas extra a `listNegocioAccess` como con `resolveNegocioAccess` real invocando `listNegocioAccess` y consultando `colaboradores` una sola vez) y que `generateSlug("!!!")`, `generateSlug("   ")` y `generateSlug("🌸")` devuelven `"negocio"`.

## 2. Archivos asignados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---:|---|
| [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/types/index.ts) | Modificado | 320 | Tipos compartidos |
| [use-auth-me.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-auth-me.ts) | Modificado | 13 | `<= 100` |
| [negocio-access.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/auth/negocio-access.ts) | Modificado | 190 | `<= 250` (`resolveNegocioAccess`: 18 `<= 60`) |
| [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts) | Modificado | 143 | `<= 150` |
| [slug.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/slug.ts) | Modificado | 16 | `<= 100` |
| [client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/client.ts) | Sin cambios necesarios (ya exporta `normalizeSupabaseUrl`) | 26 | `<= 250` |
| [server.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/server.ts) | Modificado | 71 | `<= 250` |
| [admin.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/admin.ts) | Modificado | 66 | `<= 250` |
| [proxy.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/proxy.ts) | Modificado | 132 | `<= 250` |
| [identity-onboarding.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/identity-onboarding.test.ts) | Modificado | 304 | Test |
| [ejecucion_planC_T2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planC_T2.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/identity-onboarding.test.ts tests/negocio-access.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **12 pass, 0 fail, 69 expect() calls** en 2 archivos (`tests/identity-onboarding.test.ts` y `tests/negocio-access.test.ts`).
   - `bunx tsc --noEmit`: **exit 0** (`0` errores TypeScript en todo `apps/web`).
   - `bun run lint` (`eslint`): **exit 0** (`0 errors, 3 warnings` preexistentes fuera de `T2` en `components/ui/Modal.tsx:36`, `lib/hooks/use-shell-actions.ts:47` y `tests/dashboard-visual-alignment.test.tsx:15`; `0` errores y `0` warnings en archivos de `T2`).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/slug.test.ts tests/query-hooks.test.ts tests/route-handlers-coverage.test.ts`:
   - `bun test`: **39 pass, 0 fail, 151 expect() calls** en 3 archivos.
3. `grep -rn "function normalizeSupabaseUrl"` en código fuente y pruebas de `apps/web` (`app`, `components`, `lib`, `proxy.ts`, `tests`, excluyendo cachés `.next`/`node_modules`/`.turbo`):
   - Devuelve únicamente `/home/localhostdiluk/Escritorio/Agendur/apps/web/lib/supabase/client.ts:6:export function normalizeSupabaseUrl(url: string | undefined): string | undefined {`.
4. `git diff --check` sobre los archivos asignados a `T2`: **exit 0**.

---
- `Busqué: PerfilUsuario, Negocio, AuthMeResponse, useAuthMe, resolveNegocioAccess, listNegocioAccess, availableBusinesses, generateSlug, normalizeSupabaseUrl con codegraph_explore y grep en apps/web`
- `Reutilicé: lib/types/index.ts, lib/supabase/client.ts, lib/auth/negocio-access.ts, lib/utils/slug.ts`
- `Creé: auditoria/ejecucion_planC_T2.md — nota de ejecución de T2 del Plan C`
- `Líneas por archivo: index.ts: 320, use-auth-me.ts: 13, negocio-access.ts: 190, me/route.ts: 143, slug.ts: 16, client.ts: 26, server.ts: 71, admin.ts: 66, proxy.ts: 132, identity-onboarding.test.ts: 304`
