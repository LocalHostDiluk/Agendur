# Ejecución de Tarea `T8` (Lote 2) — `URG-08`

- **Fecha:** 2026-11-19 (UTC 2026-11-20)
- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **Plan de referencia:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L421-L453)

---

## 1. Cambios Realizados

1. **`[NEW]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/upload/route.ts) (`117` líneas, `<= 120`):**
   - Implementa `POST /api/negocio/upload` recibiendo `multipart/form-data` (`file`, `bucket`, `path`).
   - Exige autorización en servidor mediante `requireNegocioAccess` (`"config:write"` para `"logos-negocios"` y `"staff:write"` para `"avatars-profesionales"`).
   - Rechaza buckets distintos de `"logos-negocios"` y `"avatars-profesionales"` con HTTP `400 INVALID_BUCKET`.
   - Valida `path` en `parseSafePath` (mínimo 2 segmentos, caracteres `[a-zA-Z0-9._-]`, sin `..`, `\`, ni `\0`) y autoriza el primer segmento en `authorizePath`:
     - `"logos-negocios"`: el primer segmento debe coincidir exactamente con `access.negocioId` (`403 FORBIDDEN_PATH` en otro caso).
     - `"avatars-profesionales"`: verifica alcance por sucursal si existe y consulta `sucursales` verificando `id = tenantSegment` y `negocio_id = access.negocioId` (`400 INVALID_PATH` en `22P02`, `403 FORBIDDEN_PATH` si no pertenece al negocio).
   - Valida el archivo en `validateImageFile` y `detectImageMime`: `file instanceof File`, `0 < size <= 5 MB`, MIME en `["image/jpeg", "image/png", "image/webp"]` y coincidencia real de *magic bytes* (`PNG`: `89 50 4E 47`, `JPEG`: `FF D8 FF`, `WEBP`: `RIFF....WEBP`).
   - Sube el `Uint8Array` vía `createAdminClient().storage.from(bucket).upload(path, validated.bytes, { contentType: validated.contentType, upsert: true })`, captura errores de storage devolviendo `500` seguro mediante `apiError` y retorna `apiSuccess({ publicUrl })`.

2. **`[MODIFY]` [ImageUploadButton.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/ImageUploadButton.tsx) (`102` líneas, `<= 150`):**
   - Eliminado `import { createClient } from "@/lib/supabase/client";`.
   - En `upload(file)`, arma `FormData` con `file`, `bucket` y `path` y lo envía a `POST /api/negocio/upload` con `credentials: "same-origin"`.
   - Si `!response.ok || !payload?.publicUrl`, lanza `new Error(payload?.error || "No se pudo cargar la imagen")`; si tiene éxito, invoca `onUploaded(payload.publicUrl)` y `notify.success("Imagen cargada")`.
   - Conserva `validateImageFile(file)` añadiendo rechazo explícito para archivos vacíos (`size <= 0`) y `aria-label={label}` en el `<input type="file">`.

3. **`[MODIFY]` [not-found.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/not-found.tsx) (`64` líneas, `<= 100`):**
   - Eliminado `import { createClient } from "@/lib/supabase/client";`.
   - En `useEffect`, consulta `fetch("/api/auth/me", { credentials: "same-origin", signal: controller.signal })`; si `res.ok` y `data?.user?.id` existe, ejecuta `setHasSession(true)`. Limpia con `isMounted = false` y `controller.abort()`.

4. **`[MODIFY]` [image-upload.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/image-upload.test.ts) (`203` líneas):**
   - Conserva las validaciones de `validateImageFile` (agregando archivo vacío).
   - Añade suite para `POST /api/negocio/upload` usando `spyOn` sobre `requireNegocioAccess` y `createAdminClient` (restaurados en `afterEach`, sin `mock.module`): rechazo `401`/`403`, bucket inválido (`400 INVALID_BUCKET`), path traversal (`400 INVALID_PATH`), cross-tenant en logos y avatares (`403 FORBIDDEN_PATH`), MIME inválido (`image/svg+xml`), vacío/`> 5 MB` (`400 INVALID_FILE`), magic bytes falsos/desalineados (`400 INVALID_MAGIC_BYTES`), error `22P02` (`400`), fallo `500` de storage sin filtrar detalles y subida exitosa `200` para PNG, JPEG y WebP con cabeceras binarias reales de 12 bytes devolviendo `publicUrl`.

---

## 2. Conteo de Líneas (`wc -l`) y Frontera Cliente

- `apps/web/app/api/negocio/upload/route.ts`: `117` líneas (`<= 120`)
- `apps/web/components/negocio/ImageUploadButton.tsx`: `102` líneas (`<= 150`)
- `apps/web/app/not-found.tsx`: `64` líneas (`<= 100`)
- `apps/web/tests/image-upload.test.ts`: `203` líneas
- Verificación `! grep -rn "@/lib/supabase/client" components/negocio/ImageUploadButton.tsx app/not-found.tsx`: exit `0` (`0` coincidencias).

---

## 3. Salidas de Verificación (tras la última edición)

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/image-upload.test.ts && bunx tsc --noEmit && bun run lint`:
   - Exit code: `0`.
   - `bun test tests/image-upload.test.ts`: `6 pass`, `0 fail`, `39 expect() calls` (1 archivo).
   - `bunx tsc --noEmit`: exit `0` (`0` errores).
   - `bun run lint` (`eslint`): exit `0`, `✖ 3 problems (0 errors, 3 warnings)` — `0` errors y `0` warnings en los archivos de `T8` (las 3 advertencias son preexistentes en `components/ui/Modal.tsx`, `lib/hooks/use-shell-actions.ts` y `tests/dashboard-visual-alignment.test.tsx`).
2. Verificación adicional ejecutada sobre el mismo estado final de código:
   - `bun test tests/image-upload.test.ts tests/errors.test.tsx`: `20 pass`, `0 fail`, `91 expect() calls` (2 archivos).
   - `bunx eslint app/api/negocio/upload/route.ts components/negocio/ImageUploadButton.tsx app/not-found.tsx tests/image-upload.test.ts`: exit `0` (`0` errors, `0` warnings).
   - `git diff --check -- app/api/negocio/upload/route.ts components/negocio/ImageUploadButton.tsx app/not-found.tsx tests/image-upload.test.ts`: exit `0`.
