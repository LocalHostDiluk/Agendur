# Ejecución de Tarea `T15` (Lote 4 — Migración SQL Consolidada)

- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **IDs de auditoría resueltos:** `URG-01` (complemento SQL detectado en `T1`), `URG-10` (SQL), `URG-16`, `URG-19` (SQL), `URG-27` (enforcement SQL), `URG-28`
- **Especificación fuente:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L722-L763) y [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

---

## 1. Archivos Creados y Modificados (Exclusivamente Alcance `T15`)

1. **`[NEW]` [20261120120000_wave4_urgent_security_and_schedules.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql)**
   - Transacción completa con `begin;`, `set local lock_timeout = '5s';`, `set local statement_timeout = '60s';`, bloque de precondiciones (`do $$ ... $$`), cambios DML/DDL/DCL/funciones, bloque de postcondiciones (`do $$ ... $$`) y `commit;`.
   - **`URG-01` (liberación compensatoria en `stripe_webhook_events`):** otorga `grant delete on table public.stripe_webhook_events to service_role;` conservando RLS habilitado y sin privilegios para `anon` ni `authenticated`.
   - **`URG-10` (`notas_internas` en `citas`):** otorga `grant update (estado, notas_cliente, notas_internas) on public.citas to authenticated;`, preservando restringidas las columnas de tenant, montos y snapshots. En las postcondiciones (líneas `454-468`), la verificación queda separada en dos bloques explícitos: exige `UPDATE` para `authenticated` en `estado`, `notas_cliente` y `notas_internas` (`if not has_column_privilege(...)`), y rechaza explícitamente `UPDATE` para `authenticated` en `negocio_id`, `precio_servicio_snapshot` y `monto_anticipo_pagado` más cualquier privilegio de tabla o columna para `anon` (`if has_column_privilege(...)`).
   - **`URG-16` y `URG-27` (enforcement transaccional de suscripción y cuotas):** crea `private.enforce_subscription_and_quota()` (`SECURITY DEFINER`, `set search_path = ''`, sin `EXECUTE` para `public`, `anon`, `authenticated` ni `service_role`) y los triggers `BEFORE INSERT OR UPDATE` `tr_sucursales_enforce_subscription_and_quota` (sobre `public.sucursales`) y `tr_profesionales_enforce_subscription_and_quota` (sobre `public.profesionales`):
     - Valida explícitamente `new.sucursal_id is null` (`errcode = '23502'`) antes de buscar el negocio padre en `public.profesionales`.
     - Adquiere bloqueo `for update` sobre `public.suscripciones` por `negocio_id` cuando existe fila, serializando altas y reactivaciones concurrentes (`OP-06`).
     - Valida vigencia (`estado = 'active'` con `current_period_end >= now()`, o `estado = 'trialing'` con `coalesce(trial_ends_at, current_period_end) >= now()`), lanzando `SUBSCRIPTION_EXPIRED` (`P0001`) si está vencida o inactiva.
     - Cuando `NEW.activa = true` / `NEW.activo = true` en `INSERT`, reactivación (`false -> true`) o cambio de negocio, valida conteo contra `limite_sucursales` / `limite_profesionales` y lanza `LIMIT_EXCEEDED` (`P0001`) si se alcanzó o superó el tope.
     - Permite desactivaciones (`UPDATE` hacia `activa/activo = false`) para no bloquear baja de cuentas (`delete_anonymized_owner`) ni reducción de plan, y permite inserts previos de `service_role`/`postgres` cuando aún no existe fila en `suscripciones` (como fixtures iniciales de `wave3_role_matrix_rollback.sql` o `foreign` en `verify-wave3-remote.ts`), priorizando `auth.jwt() ->> 'role'` y excluyendo roles `'anon'`/`'authenticated'` en `current_setting('role', true)`.
   - **`URG-19` (`FOR UPDATE` en RPCs de horarios):** recrea con `create or replace function` (`security invoker`, `set search_path = ''`, `grant execute ... to service_role`) tanto `public.replace_special_schedule(text, uuid, date, boolean, text, jsonb)` como `public.replace_professional_schedule(uuid, jsonb)`, añadiendo bloqueo `for update` sobre `public.sucursales` o `public.profesionales` (y `23503` si no existe el recurso padre), análogo a `public.replace_branch_schedule`.
   - **`URG-28` (límites y MIME en buckets públicos):** actualiza `storage.buckets` fijando `file_size_limit = 5242880` y `allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']` para `'logos-negocios'` y `'avatars-profesionales'`.

2. **`[MODIFY]` [config.toml](file:///home/localhostdiluk/Escritorio/Agendur/supabase/config.toml#L114-L127)**
   - En `[storage]`, configura `file_size_limit = "5MiB"`.
   - Declara `[storage.buckets.logos-negocios]` y `[storage.buckets.avatars-profesionales]` con `public = true`, `file_size_limit = "5MiB"` y `allowed_mime_types = ["image/png", "image/jpeg", "image/webp"]`.

3. **`[MODIFY]` [wave3_role_matrix_rollback.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/tests/wave3_role_matrix_rollback.sql)**
   - En las aserciones iniciales de catálogo/privilegios, valida `FOR UPDATE` en `replace_special_schedule`, `replace_professional_schedule` y `replace_branch_schedule`, el endurecimiento y triggers de `private.enforce_subscription_and_quota()`, `UPDATE` permitido sobre `(estado, notas_cliente, notas_internas)` y denegado sobre `(negocio_id, precio_servicio_snapshot, monto_anticipo_pagado)` en `public.citas` para `authenticated`, `DELETE` en `stripe_webhook_events` exclusivo para `service_role`, y `file_size_limit = 5242880` + `allowed_mime_types` en `storage.buckets`.
   - Actualiza la suscripción fixture de `negocio_a` con `plan_nombre = 'pro'`, `limite_sucursales = 2`, `limite_profesionales = 3`, `trial_ends_at` y `current_period_end` futuros (`now() + interval '14 days'`).
   - Añade pruebas por rol y rollback para `notas_internas` (`owner_a`, `receptionist` propia sede vs sede ajena, denegado a `professional`), rechazo `insufficient_privilege` al intentar actualizar `citas.monto_anticipo_pagado` como `owner_a`, `LIMIT_EXCEEDED` en `INSERT` y reactivación (`authenticated` y `service_role`), `SUBSCRIPTION_EXPIRED` en ausencia de suscripción (`owner_b`) o trial expirado (`owner_a`), y ciclo `INSERT`/`DELETE` en `stripe_webhook_events` como `service_role`.

---

## 2. Corrección de Ronda 1 y Verificaciones Tras la Última Edición

1. **Atención al hallazgo de Ronda 1 (`20261120120000_wave4_urgent_security_and_schedules.sql`):**
   - Al inspeccionar el archivo y el reporte de Ronda 1 (`revision_plan_b_ronda1.md:222-231`), se comprobó que las líneas previas `451-453` ya evaluaban `or has_column_privilege(...)` sin `not` (incluso en el fragmento citado en `revision_plan_b_ronda1.md:227-229`). Para eliminar cualquier ambigüedad visual de polaridad booleana en revisión estática, se separaron en dos bloques `if` independientes (`454-468`): columnas editables obligatorias (`estado`, `notas_cliente`, `notas_internas`) y columnas/privilegios prohibidos (`negocio_id`, `precio_servicio_snapshot`, `monto_anticipo_pagado` y acceso `anon`).
2. **Inspección numerada de secciones corregidas (`nl -ba`):**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && nl -ba supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql | sed -n '445,470p'`
   - Resultado: exit `0`; verificadas las líneas `454-468` (separación explícita `not has_column_privilege` para editables y `has_column_privilege` para protegidas + `anon`).
3. **Higiene de Git, sintaxis TOML y alcance de archivos:**
   - `cd /home/localhostdiluk/Escritorio/Agendur && git diff --check` → exit `0`.
   - Validación TOML (`python3 -c 'import tomllib; ...'` sobre `supabase/config.toml`) → exit `0`.
   - `git status -s supabase/` → únicamente `M supabase/config.toml`, `M supabase/tests/wave3_role_matrix_rollback.sql`, `?? supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql` (sin cambios en `apps/web/` ni en migraciones previas).
4. **Ejecución SQL en vivo (`supabase_mcp` sobre proyecto remoto `dolpnpuycjfppflcqexe`):**
   - **Detalle completo:** [verificacion_supabase_remoto.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/verificacion_supabase_remoto.md).
   - **Hallazgo real al inspeccionar `public.citas` en remoto:** la columna `notas_internas` no existía en la tabla remota `public.citas` (creada antes de añadir `notas_internas TEXT NULL` a `00000000000000_remote_baseline.sql:275`). Se sincronizó `20261120120000_wave4_urgent_security_and_schedules.sql` para ejecutar `alter table public.citas add column if not exists notas_internas text;` antes del `grant update` y hacer idempotentes `private.enforce_subscription_and_quota()` y sus triggers.
   - **Aplicado y verificado en vivo en `dolpnpuycjfppflcqexe`:** `URG-01` (`GRANT DELETE` en `stripe_webhook_events` a `service_role`), `URG-10` (columna `notas_internas` creada + `GRANT UPDATE (estado, notas_cliente, notas_internas)` a `authenticated`, columnas financieras bloqueadas), `URG-16`/`URG-27` (`private.enforce_subscription_and_quota()` endurecida + triggers `tr_sucursales_enforce_subscription_and_quota` y `tr_profesionales_enforce_subscription_and_quota` probados con `BEGIN; ... ROLLBACK;`), `URG-28` (`file_size_limit = 5242880` y MIME raster en `storage.buckets`), y `get_advisors` (`security`/`performance`) sin alertas nuevas.
   - **Pendiente de confirmación interactiva MCP:** la recreación con `FOR UPDATE` de `replace_special_schedule` y `replace_professional_schedule` (`URG-19` SQL) y el registro en `supabase_migrations.schema_migrations` (`apply_migration`) requieren confirmación interactiva del cliente MCP por contener `delete from` dentro del cuerpo PL/pgSQL (auto-cancelada a los `0.2s–0.3s` en sesión de subagente).
