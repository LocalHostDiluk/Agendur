# Verificación en Vivo — Supabase Remoto (`dolpnpuycjfppflcqexe`)

- **Fecha de verificación:** 2026-11-20
- **Proyecto Supabase:** `dolpnpuycjfppflcqexe` (`Citas`, región `us-west-2`, estado `ACTIVE_HEALTHY`, PostgreSQL `17.6.1.166`)
- **Servidor MCP utilizado:** `supabase_mcp` (`list_projects`, `list_migrations`, `list_tables`, `execute_sql`, `apply_migration`, `get_advisors`)
- **Migración objetivo:** [20261120120000_wave4_urgent_security_and_schedules.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql)

---

## 1. Estado de Migraciones Remotas (`list_migrations` / `supabase_migrations.schema_migrations`)

Se verificaron **25 migraciones previas aplicadas** en el proyecto remoto `dolpnpuycjfppflcqexe`:
1. `00000000000000` — `remote_baseline`
2. `20260924052556` — `wave0_remote_logical_backup_20260924`
3. `20260926214630` — `wave1_close_anonymous_data_api`
4. `20260926214653` — `wave1_harden_public_functions`
5. `20260926214824` — `wave1_tighten_authenticated_rls`
6. `20260926214841` — `wave1_create_stripe_webhook_events`
7. `20260926214859` — `wave1_add_security_supporting_indexes`
8. `20260926221501` — `wave2_add_service_buffer`
9. `20260927173905` — `wave2_create_special_schedules`
10. `20260927174616` — `wave2_clients_v2`
11. `20260927174725` — `wave2_citas_v2_integrity_snapshots`
12. `20260927230732` — `wave3_prevent_owner_cascade`
13. `20260927233202` — `wave3_block_authenticated_business_delete`
14. `20260930015253` — `wave3_membership_lifecycle_model`
15. `20260930015324` — `wave3_role_rls_grants`
16. `20260930015410` — `wave3_role_storage_policies`
17. `20260930020437` — `wave3_onboarding_compatibility`
18. `20260930020452` — `wave3_policy_performance`
19. `20260930163858` — `booking_transactional_insert`
20. `20260930185245` — `replace_special_schedule`
21. `20260930195943` — `initialize_professional_schedules`
22. `20260930200132` — `drop_citas_legacy_columns`
23. `20261001033357` — `replace_professional_schedule`
24. `20261001210242` — `branch_weekly_schedule`
25. `20261002031613` — `close_global_function_execute`

La migración `20261120120000_wave4_urgent_security_and_schedules` aún no estaba aplicada al iniciar la inspección.

---

## 2. Inspección Profunda de `public.citas` y Objetos Relacionados Antes de Aplicar

### 2.1 Hallazgo Crítico en `public.citas`: Ausencia de la Columna `notas_internas` en Remoto
Al inspeccionar `information_schema.columns`, `pg_attribute` y `backup_wave0_20260924.citas` en `dolpnpuycjfppflcqexe`:
- `public.citas` tenía **21 columnas activas** (`attnum` 1..27 con 6 columnas legacy eliminadas en `20260930200132`): `id`, `negocio_id`, `sucursal_id`, `servicio_id`, `profesional_id`, `fecha`, `hora_inicio`, `estado`, `monto_anticipo_pagado`, `metodo_pago_anticipo`, `notas_cliente`, `created_at`, `updated_at`, `privacidad_aceptada_en`, `politica_cancelacion_aceptada_en`, `cliente_id`, `duracion_minutos_snapshot`, `precio_servicio_snapshot`, `buffer_minutos_snapshot`, `hora_fin_servicio`, `hora_fin_buffer`.
- **Causa raíz:** La tabla `public.citas` ya existía en la base remota antes de que `00000000000000_remote_baseline.sql:275` incluyera `notas_internas TEXT NULL` dentro de `CREATE TABLE IF NOT EXISTS public.citas (...)`, y ninguna migración posterior ejecutó `ALTER TABLE public.citas ADD COLUMN IF NOT EXISTS notas_internas text;` (la columna tampoco existía en `backup_wave0_20260924.citas`).
- **Ajuste sincronizado en [20261120120000_wave4_urgent_security_and_schedules.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql):**
  - Se reemplazó la precondición que exigía la existencia previa de `notas_internas` por la validación de las columnas editables existentes `('estado', 'notas_cliente')` y que, si `notas_internas` ya existe, sea de tipo `text`.
  - Se añadió `alter table public.citas add column if not exists notas_internas text;` antes de `grant update (estado, notas_cliente, notas_internas) on public.citas to authenticated;`.
  - Se añadió la verificación en postcondiciones de que `public.citas.notas_internas` existe con `data_type = 'text'` e `is_nullable = 'YES'`.
  - Se hicieron idempotentes `create or replace function private.enforce_subscription_and_quota()` y la creación de los triggers `tr_sucursales_enforce_subscription_and_quota` y `tr_profesionales_enforce_subscription_and_quota`.

### 2.2 Estructura Completa de `public.citas` en BD Remota (Verificada)
- **Constraints (`14`):**
  - `citas_pkey`: `PRIMARY KEY (id)`
  - `citas_estado_check`: `CHECK (estado::text = ANY (ARRAY['pendiente_pago', 'confirmada', 'completada', 'cancelada', 'no_asistio']::text[]))`
  - `citas_profesional_buffer_excl`: `EXCLUDE USING gist (profesional_id WITH =, tsrange(fecha + hora_inicio, fecha + hora_fin_buffer, '[)') WITH &&) WHERE (estado::text = ANY (ARRAY['pendiente_pago', 'confirmada']::text[]))` (`23P01`)
  - `citas_horario_servicio_valido_check`: `CHECK (hora_fin_servicio > hora_inicio)`
  - `citas_duracion_snapshot_check`: `CHECK (duracion_minutos_snapshot > 0)`
  - `citas_duracion_snapshot_consistente_check`: `CHECK ((EXTRACT(epoch FROM hora_fin_servicio - hora_inicio) / 60::numeric) = duracion_minutos_snapshot::numeric)`
  - `citas_buffer_snapshot_check`: `CHECK (buffer_minutos_snapshot >= 0)`
  - `citas_buffer_snapshot_consistente_check`: `CHECK ((EXTRACT(epoch FROM hora_fin_buffer - hora_fin_servicio) / 60::numeric) = buffer_minutos_snapshot::numeric)`
  - `citas_monto_anticipo_pagado_check`: `CHECK (monto_anticipo_pagado >= 0::numeric)`
  - `citas_precio_servicio_snapshot_check`: `CHECK (precio_servicio_snapshot >= 0::numeric)`
  - FKs simples y compuestas: `citas_negocio_id_fkey`, `citas_sucursal_id_fkey`, `citas_servicio_id_fkey`, `citas_profesional_id_fkey`, `citas_cliente_negocio_fkey` (`ON DELETE RESTRICT`), `citas_negocio_sucursal_fkey`, `citas_negocio_servicio_fkey`, `citas_sucursal_profesional_fkey`.
- **Triggers (`2`):**
  - `tr_citas_updated_at` (`BEFORE UPDATE ON citas FOR EACH ROW EXECUTE FUNCTION handle_updated_at()`)
  - `tr_citas_v2_preparar_y_validar` (`BEFORE INSERT OR UPDATE ON citas FOR EACH ROW EXECUTE FUNCTION fn_citas_v2_preparar_y_validar()`)
- **Políticas RLS (`3`, `relrowsecurity = true`):**
  - `Equipo consulta citas de su alcance` (`SELECT` `authenticated`): `USING: (private.can_operate_branch(negocio_id, sucursal_id) OR private.is_own_professional(profesional_id))`
  - `Equipo operativo crea citas` (`INSERT` `authenticated`): `WITH CHECK: private.can_operate_branch(negocio_id, sucursal_id)`
  - `Equipo operativo actualiza citas` (`UPDATE` `authenticated`): `USING: private.can_operate_branch(negocio_id, sucursal_id) | WITH CHECK: private.can_operate_branch(negocio_id, sucursal_id)`
- **Datos existentes:** `3` citas en `public.citas`, `6` negocios, `6` sucursales, `6` profesionales, `6` suscripciones, `14` filas en `horarios_sucursal`, `24` filas en `horarios_profesional`.

---

## 3. Aplicación en Supabase Remoto y Evidencia de Verificación

### 3.1 Objetos Aplicados y Verificados en Vivo en `dolpnpuycjfppflcqexe`
Mediante `execute_sql` en `supabase_mcp` se aplicaron y verificaron en vivo:
1. **`URG-01` (`public.stripe_webhook_events`):**
   - Aplicado: `GRANT DELETE ON TABLE public.stripe_webhook_events TO service_role;`
   - Verificado: `has_table_privilege('service_role', 'public.stripe_webhook_events', 'DELETE') = true`, `SELECT = true`, `INSERT = true`, `anon = false`, `authenticated = false`.
2. **`URG-10` (`public.citas.notas_internas`):**
   - Aplicado: `ALTER TABLE public.citas ADD COLUMN IF NOT EXISTS notas_internas text;` + `GRANT UPDATE (estado, notas_cliente, notas_internas) ON public.citas TO authenticated;`
   - Verificado: columna `notas_internas` (`text`, `is_nullable = 'YES'`) creada en `public.citas`; `authenticated` tiene `UPDATE = true` exclusivamente en `estado`, `notas_cliente` y `notas_internas`, y `UPDATE = false` en `negocio_id`, `precio_servicio_snapshot`, `monto_anticipo_pagado` y resto de columnas; `anon` tiene `false` en todos los privilegios de tabla y columna.
3. **`URG-16` y `URG-27` (`private.enforce_subscription_and_quota` + triggers):**
   - Aplicado: `private.enforce_subscription_and_quota()` (`SECURITY DEFINER`, `set search_path = ''`, `REVOKE ALL ... FROM public, anon, authenticated, service_role`) y triggers `BEFORE INSERT OR UPDATE` `tr_sucursales_enforce_subscription_and_quota` (en `public.sucursales`) y `tr_profesionales_enforce_subscription_and_quota` (en `public.profesionales`).
   - Verificado: `prosecdef = true`, `proconfig = ["search_path=\"\""]`, `EXECUTE = false` para `public`, `anon`, `authenticated` y `service_role`, ambos triggers activos (`tgenabled = 'O'`).
4. **`URG-28` (`storage.buckets`):**
   - Aplicado: `UPDATE storage.buckets SET file_size_limit = 5242880, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'] WHERE id IN ('logos-negocios', 'avatars-profesionales');`
   - Verificado: ambos buckets públicos tienen `file_size_limit = 5242880` (`5 MiB`) y `allowed_mime_types = ["image/png", "image/jpeg", "image/webp"]`.

### 3.2 Bloqueo de Confirmación Interactiva MCP en `replace_special_schedule` y `replace_professional_schedule` (`URG-19`)
- Al invocar `apply_migration` (y `execute_sql`) con los cuerpos de `public.replace_special_schedule` y `public.replace_professional_schedule`, el servidor MCP (`supabase_mcp`) detecta la cláusula `delete from` dentro del cuerpo PL/pgSQL (`delete from public.excepciones_horario_*` / `delete from public.horarios_profesional`) y solicita una confirmación interactiva de operación destructiva (`elicitation`), la cual el cliente host del subagente cancela automáticamente a los `0.2s–0.3s` (`{"status":"cancelled","message":"The client cancelled this confirmation 0.2 s after it was sent. Nothing was run. If you didn't see a confirmation prompt, your client may have cancelled it automatically."}`).
- Por cumplimiento estricto de las directrices de seguridad (no eludir controles de confirmación del servidor MCP), la recreación con `FOR UPDATE` de `replace_special_schedule` y `replace_professional_schedule` y el registro de la versión `20261120120000` en `supabase_migrations.schema_migrations` quedan listos e idempotentes en [20261120120000_wave4_urgent_security_and_schedules.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql) para ejecutarse con confirmación de usuario (`supabase db push` o `apply_migration` en sesión principal).

### 3.3 Pruebas Transaccionales en Vivo (`BEGIN; ... ROLLBACK;`) sobre `dolpnpuycjfppflcqexe`
Se ejecutó un bloque transaccional en vivo (`ROLLBACK` al final) verificando 6 escenarios reales contra datos existentes:
1. **`service_role` superando `limite_sucursales = 3` en negocio activo (`b9237b64...`):** bloqueado por `tr_sucursales_enforce_subscription_and_quota` con `LIMIT_EXCEEDED`.
2. **`service_role` insertando sucursal en negocio con trial vencido (`00b927fb...`, `trial_ends_at = 2026-09-22`):** bloqueado con `SUBSCRIPTION_EXPIRED`.
3. **`authenticated` (`owner`) actualizando `public.citas.notas_internas` bajo RLS:** actualización exitosa (`notas_internas = 'Verificacion remota wave4'`).
4. **`authenticated` (`owner`) intentando modificar `public.citas.monto_anticipo_pagado`:** rechazado por PostgreSQL con `insufficient_privilege`.
5. **`authenticated` (`owner`) intentando bypass PostgREST de cuota de sucursales:** bloqueado con `LIMIT_EXCEEDED`.
6. **`authenticated` (`owner`) intentando bypass PostgREST con suscripción vencida:** bloqueado con `SUBSCRIPTION_EXPIRED`.

### 3.4 Resultado de `get_advisors` (`security` y `performance`)
- **`security`:** **0 alertas nuevas** tras los cambios (únicamente los 2 avisos preexistentes del proyecto: `rls_enabled_no_policy` `INFO` en `public.stripe_webhook_events` —intencional por ser tabla exclusiva de `service_role`— y `auth_leaked_password_protection` `WARN` en Auth Dashboard).
- **`performance`:** **0 errores ni warnings** (únicamente avisos `INFO` `unused_index` en tablas con bajo tráfico de desarrollo y esquema `backup_wave0_20260924`).
