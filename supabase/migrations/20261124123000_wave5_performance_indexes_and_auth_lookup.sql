-- Wave 5 performance indexes and hardened Auth lookup RPCs.
begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $$
begin
  if to_regclass('public.citas') is null
     or to_regclass('public.negocios') is null
     or to_regclass('public.suscripciones') is null
     or to_regclass('public.sucursales') is null
     or to_regclass('public.servicios') is null
     or to_regclass('public.profesionales') is null
     or to_regclass('public.horarios_sucursal') is null
     or to_regclass('public.horarios_profesional') is null
     or to_regclass('auth.users') is null
     or to_regrole('anon') is null
     or to_regrole('authenticated') is null
     or to_regrole('service_role') is null then
    raise exception 'Precondition failed: required wave5 tables or roles are missing';
  end if;
end
$$;

-- Composite & covering indexes for appointments listing, KPIs, and availability checks.
create index if not exists idx_citas_negocio_sucursal_fecha_hora
  on public.citas (negocio_id, sucursal_id, fecha desc, hora_inicio desc);

create index if not exists idx_citas_negocio_fecha_estado_kpi
  on public.citas (negocio_id, fecha desc, estado)
  include (sucursal_id, precio_servicio_snapshot);

create index if not exists idx_citas_prof_fecha_activas_disp
  on public.citas (profesional_id, fecha)
  include (hora_inicio, hora_fin_buffer)
  where estado in ('pendiente_pago', 'confirmada');

-- Hardened service_role-only Auth lookup RPCs to replace GoTrue listUsers/getUserById N+1 scans.
create or replace function public.lookup_auth_user_by_email(p_email text)
returns table (
  id uuid,
  email text
)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text
  from auth.users u
  where lower(u.email) = lower(btrim(p_email))
    and u.deleted_at is null
  limit 1;
$$;

revoke all on function public.lookup_auth_user_by_email(text)
  from public, anon, authenticated;
grant execute on function public.lookup_auth_user_by_email(text)
  to service_role;

create or replace function public.lookup_auth_users_by_ids(p_ids uuid[])
returns table (
  id uuid,
  email text
)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text
  from auth.users u
  where u.id = any(p_ids)
    and u.deleted_at is null;
$$;

revoke all on function public.lookup_auth_users_by_ids(uuid[])
  from public, anon, authenticated;
grant execute on function public.lookup_auth_users_by_ids(uuid[])
  to service_role;

do $$
declare
  v_by_email oid := to_regprocedure('public.lookup_auth_user_by_email(text)');
  v_by_ids oid := to_regprocedure('public.lookup_auth_users_by_ids(uuid[])');
begin
  if (
    select count(*)
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'citas'
      and indexname in (
        'idx_citas_negocio_sucursal_fecha_hora',
        'idx_citas_negocio_fecha_estado_kpi',
        'idx_citas_prof_fecha_activas_disp'
      )
  ) <> 3 then
    raise exception 'Postcondition failed: expected wave5 citas indexes were not created';
  end if;

  if v_by_email is null
     or not (select prosecdef from pg_proc where oid = v_by_email)
     or not has_function_privilege('service_role', v_by_email, 'EXECUTE')
     or has_function_privilege('public', v_by_email, 'EXECUTE')
     or has_function_privilege('anon', v_by_email, 'EXECUTE')
     or has_function_privilege('authenticated', v_by_email, 'EXECUTE')
     or not exists (
       select 1
       from pg_proc p
       cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg(setting)
       where p.oid = v_by_email
         and cfg.setting in ('search_path=', 'search_path=""')
     ) then
    raise exception 'Postcondition failed: public.lookup_auth_user_by_email is not hardened';
  end if;

  if v_by_ids is null
     or not (select prosecdef from pg_proc where oid = v_by_ids)
     or not has_function_privilege('service_role', v_by_ids, 'EXECUTE')
     or has_function_privilege('public', v_by_ids, 'EXECUTE')
     or has_function_privilege('anon', v_by_ids, 'EXECUTE')
     or has_function_privilege('authenticated', v_by_ids, 'EXECUTE')
     or not exists (
       select 1
       from pg_proc p
       cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg(setting)
       where p.oid = v_by_ids
         and cfg.setting in ('search_path=', 'search_path=""')
     ) then
    raise exception 'Postcondition failed: public.lookup_auth_users_by_ids is not hardened';
  end if;
end
$$;

commit;
