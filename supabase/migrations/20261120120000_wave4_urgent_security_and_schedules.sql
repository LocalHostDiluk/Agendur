-- Wave 4 consolidated urgent security, quota enforcement, schedule locking,
-- internal appointment notes column grant, webhook claim cleanup and storage limits.
begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $$
begin
  if to_regclass('public.stripe_webhook_events') is null
     or to_regclass('public.citas') is null
     or to_regclass('public.suscripciones') is null
     or to_regclass('public.sucursales') is null
     or to_regclass('public.profesionales') is null
     or to_regclass('public.excepciones_horario_sucursal') is null
     or to_regclass('public.excepciones_horario_profesional') is null
     or to_regclass('public.horarios_profesional') is null
     or to_regclass('storage.buckets') is null
     or to_regnamespace('private') is null
     or to_regrole('anon') is null
     or to_regrole('authenticated') is null
     or to_regrole('service_role') is null then
    raise exception 'Precondition failed: required wave4 tables, schema or roles are missing';
  end if;

  if (
    select count(*)
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'citas'
      and column_name in ('estado', 'notas_cliente')
  ) <> 2
  or exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'citas'
      and column_name = 'notas_internas'
      and data_type <> 'text'
  ) then
    raise exception 'Precondition failed: public.citas editable columns are invalid';
  end if;

  if (
    select count(*)
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'suscripciones'
      and column_name in (
        'estado', 'limite_sucursales', 'limite_profesionales',
        'trial_ends_at', 'current_period_end'
      )
  ) <> 5 then
    raise exception 'Precondition failed: public.suscripciones quota columns are incomplete';
  end if;

  if to_regprocedure('public.replace_special_schedule(text,uuid,date,boolean,text,jsonb)') is null
     or to_regprocedure('public.replace_professional_schedule(uuid,jsonb)') is null then
    raise exception 'Precondition failed: expected schedule RPCs are missing';
  end if;

  if (
    select count(*)
    from storage.buckets
    where id in ('logos-negocios', 'avatars-profesionales')
  ) <> 2 then
    raise exception 'Precondition failed: expected public storage buckets are missing';
  end if;
end
$$;

-- URG-01: allow server-side compensatory claim release when webhook processing fails.
grant delete on table public.stripe_webhook_events to service_role;

-- URG-10: ensure internal appointment notes column exists on remote/local schemas
-- and expose it for authenticated updates under RLS.
alter table public.citas
  add column if not exists notas_internas text;

grant update (estado, notas_cliente, notas_internas) on public.citas to authenticated;

-- URG-16 & URG-27: enforce active/trialing subscription and plan quotas transactionally
-- across both direct authenticated PostgREST calls and concurrent service_role mutations.
create or replace function private.enforce_subscription_and_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio_id uuid;
  v_old_negocio_id uuid;
  v_is_active boolean;
  v_was_active boolean := false;
  v_negocio_changed boolean := false;
  v_jwt_role text;
  v_is_trusted_server boolean;
  v_sub public.suscripciones%rowtype;
  v_is_sub_valid boolean;
  v_active_count integer;
begin
  if tg_table_name = 'sucursales' then
    v_negocio_id := new.negocio_id;
    v_is_active := coalesce(new.activa, false);
    if tg_op = 'UPDATE' then
      v_old_negocio_id := old.negocio_id;
      v_was_active := coalesce(old.activa, false);
      v_negocio_changed := v_old_negocio_id is distinct from v_negocio_id;
    end if;
  elsif tg_table_name = 'profesionales' then
    if new.sucursal_id is null then
      raise exception 'Branch is required' using errcode = '23502';
    end if;

    select su.negocio_id
    into v_negocio_id
    from public.sucursales su
    where su.id = new.sucursal_id;

    if v_negocio_id is null then
      raise exception 'Branch does not exist' using errcode = '23503';
    end if;

    v_is_active := coalesce(new.activo, false);
    if tg_op = 'UPDATE' then
      v_was_active := coalesce(old.activo, false);
      if old.sucursal_id is distinct from new.sucursal_id then
        select su.negocio_id
        into v_old_negocio_id
        from public.sucursales su
        where su.id = old.sucursal_id;
        v_negocio_changed := v_old_negocio_id is distinct from v_negocio_id;
      else
        v_negocio_changed := false;
      end if;
    end if;
  else
    raise exception 'Unsupported table for subscription enforcement: %', tg_table_name
      using errcode = 'P0001';
  end if;

  if v_negocio_id is null then
    raise exception 'Business is required' using errcode = '23502';
  end if;

  v_jwt_role := coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    ''
  );
  v_is_trusted_server := (v_jwt_role = 'service_role')
    or (
      v_jwt_role = ''
      and auth.uid() is null
      and session_user <> 'authenticator'
      and coalesce(nullif(pg_catalog.current_setting('role', true), ''), 'none')
        not in ('anon', 'authenticated')
    );

  -- Allow deactivating an active record (e.g. account deletion or downsizing) without blocking.
  if tg_op = 'UPDATE' and not v_is_active and (v_was_active or v_is_trusted_server) then
    return new;
  end if;

  perform 1
  from public.suscripciones s
  where s.negocio_id = v_negocio_id
  for update;

  select s.*
  into v_sub
  from public.suscripciones s
  where s.negocio_id = v_negocio_id;

  if not found then
    -- Preserve initial server/fixture setup before a subscription row exists,
    -- while strictly rejecting direct authenticated PostgREST callers.
    if v_is_trusted_server then
      return new;
    end if;
    raise exception 'SUBSCRIPTION_EXPIRED' using errcode = 'P0001';
  end if;

  v_is_sub_valid := (
    (v_sub.estado = 'active' and v_sub.current_period_end >= now())
    or (
      v_sub.estado = 'trialing'
      and coalesce(v_sub.trial_ends_at, v_sub.current_period_end) >= now()
    )
  );

  if not v_is_sub_valid then
    raise exception 'SUBSCRIPTION_EXPIRED' using errcode = 'P0001';
  end if;

  if v_is_active and (tg_op = 'INSERT' or not v_was_active or v_negocio_changed) then
    if tg_table_name = 'sucursales' then
      select count(*)::integer
      into v_active_count
      from public.sucursales su
      where su.negocio_id = v_negocio_id
        and su.activa = true
        and (tg_op = 'INSERT' or su.id <> new.id);

      if v_active_count >= coalesce(v_sub.limite_sucursales, 0) then
        raise exception 'LIMIT_EXCEEDED' using errcode = 'P0001';
      end if;
    else
      select count(*)::integer
      into v_active_count
      from public.profesionales p
      join public.sucursales su on su.id = p.sucursal_id
      where su.negocio_id = v_negocio_id
        and p.activo = true
        and (tg_op = 'INSERT' or p.id <> new.id);

      if v_active_count >= coalesce(v_sub.limite_profesionales, 0) then
        raise exception 'LIMIT_EXCEEDED' using errcode = 'P0001';
      end if;
    end if;
  end if;

  return new;
end
$$;

revoke all on function private.enforce_subscription_and_quota()
  from public, anon, authenticated, service_role;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.sucursales'::regclass
      and tgname = 'tr_sucursales_enforce_subscription_and_quota'
      and not tgisinternal
  ) then
    create trigger tr_sucursales_enforce_subscription_and_quota
      before insert or update on public.sucursales
      for each row execute function private.enforce_subscription_and_quota();
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.profesionales'::regclass
      and tgname = 'tr_profesionales_enforce_subscription_and_quota'
      and not tgisinternal
  ) then
    create trigger tr_profesionales_enforce_subscription_and_quota
      before insert or update on public.profesionales
      for each row execute function private.enforce_subscription_and_quota();
  end if;
end
$$;

-- URG-19: add parent row FOR UPDATE locks to schedule replacement RPCs.
create or replace function public.replace_special_schedule(
  p_tipo text,
  p_recurso_id uuid,
  p_fecha date,
  p_cerrado boolean,
  p_motivo text,
  p_bloques jsonb
)
returns table (
  id uuid,
  fecha date,
  cerrado boolean,
  inicio time,
  fin time,
  motivo varchar(200)
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_block jsonb;
  v_inicio time;
  v_fin time;
begin
  if p_tipo not in ('sucursal', 'profesional')
     or p_fecha is null
     or p_recurso_id is null
     or jsonb_typeof(p_bloques) <> 'array'
     or length(coalesce(p_motivo, '')) > 200
     or (p_cerrado and jsonb_array_length(p_bloques) <> 0)
     or (not p_cerrado and jsonb_array_length(p_bloques) = 0) then
    raise exception 'Invalid special schedule' using errcode = '22023';
  end if;

  for v_block in select value from jsonb_array_elements(p_bloques)
  loop
    if jsonb_typeof(v_block) <> 'object'
       or coalesce(v_block->>'inicio', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(v_block->>'fin', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'Invalid special schedule block' using errcode = '22023';
    end if;
    v_inicio := (v_block->>'inicio')::time;
    v_fin := (v_block->>'fin')::time;
    if v_inicio >= v_fin then
      raise exception 'Invalid special schedule block' using errcode = '22023';
    end if;
  end loop;

  if p_tipo = 'sucursal' then
    perform 1
    from public.sucursales s
    where s.id = p_recurso_id
    for update;

    if not found then
      raise exception 'Branch does not exist' using errcode = '23503';
    end if;

    delete from public.excepciones_horario_sucursal e
    where e.sucursal_id = p_recurso_id and e.fecha = p_fecha;

    if p_cerrado then
      insert into public.excepciones_horario_sucursal (
        sucursal_id, fecha, cerrado, motivo
      ) values (p_recurso_id, p_fecha, true, nullif(btrim(p_motivo), ''));
    else
      insert into public.excepciones_horario_sucursal (
        sucursal_id, fecha, cerrado, hora_apertura, hora_cierre, motivo
      )
      select p_recurso_id, p_fecha, false,
        (block->>'inicio')::time, (block->>'fin')::time,
        nullif(btrim(p_motivo), '')
      from jsonb_array_elements(p_bloques) as x(block);
    end if;

    return query
      select e.id, e.fecha, e.cerrado, e.hora_apertura, e.hora_cierre, e.motivo
      from public.excepciones_horario_sucursal e
      where e.sucursal_id = p_recurso_id and e.fecha = p_fecha
      order by e.hora_apertura nulls first;
  else
    perform 1
    from public.profesionales p
    where p.id = p_recurso_id
    for update;

    if not found then
      raise exception 'Professional does not exist' using errcode = '23503';
    end if;

    delete from public.excepciones_horario_profesional e
    where e.profesional_id = p_recurso_id and e.fecha = p_fecha;

    if p_cerrado then
      insert into public.excepciones_horario_profesional (
        profesional_id, fecha, cerrado, motivo
      ) values (p_recurso_id, p_fecha, true, nullif(btrim(p_motivo), ''));
    else
      insert into public.excepciones_horario_profesional (
        profesional_id, fecha, cerrado, hora_inicio, hora_fin, motivo
      )
      select p_recurso_id, p_fecha, false,
        (block->>'inicio')::time, (block->>'fin')::time,
        nullif(btrim(p_motivo), '')
      from jsonb_array_elements(p_bloques) as x(block);
    end if;

    return query
      select e.id, e.fecha, e.cerrado, e.hora_inicio, e.hora_fin, e.motivo
      from public.excepciones_horario_profesional e
      where e.profesional_id = p_recurso_id and e.fecha = p_fecha
      order by e.hora_inicio nulls first;
  end if;
end
$$;

revoke all on function public.replace_special_schedule(text, uuid, date, boolean, text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.replace_special_schedule(text, uuid, date, boolean, text, jsonb)
  to service_role;

create or replace function public.replace_professional_schedule(
  p_profesional_id uuid,
  p_horarios jsonb
)
returns setof public.horarios_profesional
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1
  from public.profesionales p
  where p.id = p_profesional_id
  for update;

  if not found then
    raise exception 'Professional does not exist'
      using errcode = '23503';
  end if;

  if p_horarios is null
     or jsonb_typeof(p_horarios) <> 'array'
     or jsonb_array_length(p_horarios) > 7
     or exists (
       select 1
       from jsonb_array_elements(p_horarios) item
       where jsonb_typeof(item) <> 'object'
          or coalesce(item->>'dia_semana', '') !~ '^[0-6]$'
          or coalesce(item->>'hora_inicio', '') !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'
          or coalesce(item->>'hora_fin', '') !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'
          or item->>'hora_inicio' >= item->>'hora_fin'
     )
     or (
       select count(*) <> count(distinct item->>'dia_semana')
       from jsonb_array_elements(p_horarios) item
     ) then
    raise exception 'Invalid professional weekly schedule'
      using errcode = '23514';
  end if;

  delete from public.horarios_profesional
  where profesional_id = p_profesional_id;

  insert into public.horarios_profesional (
    profesional_id,
    dia_semana,
    hora_inicio,
    hora_fin,
    es_laborable
  )
  select
    p_profesional_id,
    (item->>'dia_semana')::integer,
    (item->>'hora_inicio')::time,
    (item->>'hora_fin')::time,
    true
  from jsonb_array_elements(p_horarios) item;

  return query
  select h.*
  from public.horarios_profesional h
  where h.profesional_id = p_profesional_id
  order by h.dia_semana;
end
$$;

revoke all on function public.replace_professional_schedule(uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.replace_professional_schedule(uuid, jsonb)
  to service_role;

-- URG-28: enforce 5 MiB limit and allowed raster image MIME types on public storage buckets.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id in ('logos-negocios', 'avatars-profesionales');

do $$
declare
  v_enforce oid := to_regprocedure('private.enforce_subscription_and_quota()');
  v_special oid := to_regprocedure('public.replace_special_schedule(text,uuid,date,boolean,text,jsonb)');
  v_prof_sched oid := to_regprocedure('public.replace_professional_schedule(uuid,jsonb)');
begin
  if not has_table_privilege('service_role', 'public.stripe_webhook_events', 'SELECT')
     or not has_table_privilege('service_role', 'public.stripe_webhook_events', 'INSERT')
     or not has_table_privilege('service_role', 'public.stripe_webhook_events', 'DELETE')
     or has_table_privilege('anon', 'public.stripe_webhook_events', 'SELECT, INSERT, UPDATE, DELETE')
     or has_table_privilege('authenticated', 'public.stripe_webhook_events', 'SELECT, INSERT, UPDATE, DELETE') then
    raise exception 'Postcondition failed: stripe_webhook_events grants are incorrect';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'citas'
      and column_name = 'notas_internas'
      and data_type = 'text'
      and is_nullable = 'YES'
  ) then
    raise exception 'Postcondition failed: public.citas.notas_internas column is missing or invalid';
  end if;

  -- Allowed editable columns on public.citas for authenticated: must all be granted.
  if not has_column_privilege('authenticated', 'public.citas', 'estado', 'UPDATE')
     or not has_column_privilege('authenticated', 'public.citas', 'notas_cliente', 'UPDATE')
     or not has_column_privilege('authenticated', 'public.citas', 'notas_internas', 'UPDATE') then
    raise exception 'Postcondition failed: citas editable column UPDATE grants are missing';
  end if;

  -- Protected columns on public.citas for authenticated and all anon grants: must remain denied.
  if has_column_privilege('authenticated', 'public.citas', 'negocio_id', 'UPDATE')
     or has_column_privilege('authenticated', 'public.citas', 'precio_servicio_snapshot', 'UPDATE')
     or has_column_privilege('authenticated', 'public.citas', 'monto_anticipo_pagado', 'UPDATE')
     or has_table_privilege('anon', 'public.citas', 'SELECT, INSERT, UPDATE, DELETE')
     or has_any_column_privilege('anon', 'public.citas', 'SELECT, INSERT, UPDATE') then
    raise exception 'Postcondition failed: citas protected column or anon grants are exposed';
  end if;

  if v_enforce is null
     or not (select prosecdef from pg_proc where oid = v_enforce)
     or has_function_privilege('public', v_enforce, 'EXECUTE')
     or has_function_privilege('anon', v_enforce, 'EXECUTE')
     or has_function_privilege('authenticated', v_enforce, 'EXECUTE')
     or has_function_privilege('service_role', v_enforce, 'EXECUTE')
     or exists (
       select 1
       from pg_proc p
       cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       where p.oid = v_enforce
         and a.grantee = 0
         and a.privilege_type = 'EXECUTE'
     )
     or not exists (
       select 1
       from pg_proc p
       cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg(setting)
       where p.oid = v_enforce
         and cfg.setting in ('search_path=', 'search_path=""')
     ) then
    raise exception 'Postcondition failed: private.enforce_subscription_and_quota() is not hardened';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.sucursales'::regclass
      and tgname = 'tr_sucursales_enforce_subscription_and_quota'
      and tgenabled = 'O'
      and not tgisinternal
  ) or not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.profesionales'::regclass
      and tgname = 'tr_profesionales_enforce_subscription_and_quota'
      and tgenabled = 'O'
      and not tgisinternal
  ) then
    raise exception 'Postcondition failed: subscription enforcement triggers are missing';
  end if;

  if v_special is null
     or (select prosecdef from pg_proc where oid = v_special)
     or not has_function_privilege('service_role', v_special, 'EXECUTE')
     or has_function_privilege('public', v_special, 'EXECUTE')
     or has_function_privilege('anon', v_special, 'EXECUTE')
     or has_function_privilege('authenticated', v_special, 'EXECUTE')
     or not exists (
       select 1
       from pg_proc p
       cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg(setting)
       where p.oid = v_special
         and cfg.setting in ('search_path=', 'search_path=""')
     )
     or pg_get_functiondef(v_special) not ilike '%for update%' then
    raise exception 'Postcondition failed: replace_special_schedule is not hardened with FOR UPDATE';
  end if;

  if v_prof_sched is null
     or (select prosecdef from pg_proc where oid = v_prof_sched)
     or not has_function_privilege('service_role', v_prof_sched, 'EXECUTE')
     or has_function_privilege('public', v_prof_sched, 'EXECUTE')
     or has_function_privilege('anon', v_prof_sched, 'EXECUTE')
     or has_function_privilege('authenticated', v_prof_sched, 'EXECUTE')
     or not exists (
       select 1
       from pg_proc p
       cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg(setting)
       where p.oid = v_prof_sched
         and cfg.setting in ('search_path=', 'search_path=""')
     )
     or pg_get_functiondef(v_prof_sched) not ilike '%for update%' then
    raise exception 'Postcondition failed: replace_professional_schedule is not hardened with FOR UPDATE';
  end if;

  if (
    select count(*)
    from storage.buckets b
    where b.id in ('logos-negocios', 'avatars-profesionales')
      and b.public = true
      and b.file_size_limit = 5242880
      and b.allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']::text[]
  ) <> 2 then
    raise exception 'Postcondition failed: storage buckets limits or MIME types are incorrect';
  end if;
end
$$;

commit;
