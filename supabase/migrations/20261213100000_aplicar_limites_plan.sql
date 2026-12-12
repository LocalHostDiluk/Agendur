-- Bajar de plan pausa (no borra) lo que exceda el nuevo límite; subir de plan lo reactiva.
-- Sucursales: la matriz y luego las más antiguas. Profesionales: solo de sucursales activas, los más antiguos.
begin;

alter table public.sucursales
  add column if not exists pausada_por_plan boolean not null default false;
alter table public.profesionales
  add column if not exists pausado_por_plan boolean not null default false;

-- Idempotente: solo pausa el exceso de lo activo y solo reactiva lo marcado, hasta el cupo libre.
-- Así un intercambio manual del dueño (pausar uno y activar otro) no se revierte al re-ejecutarla.
create or replace function public.aplicar_limites_plan(p_negocio_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.suscripciones%rowtype;
  v_n integer;
  v_suc_pausadas integer := 0;
  v_suc_reactivadas integer := 0;
  v_prof_pausados integer := 0;
  v_prof_reactivados integer := 0;
begin
  select * into v_sub from public.suscripciones where negocio_id = p_negocio_id for update;

  -- Plan cancelado, vencido o inexistente: el bloqueo por suscripción ya cubre ese caso.
  if not found
     or not (
       (v_sub.estado = 'active' and v_sub.current_period_end >= now())
       or (v_sub.estado = 'trialing' and coalesce(v_sub.trial_ends_at, v_sub.current_period_end) >= now())
     ) then
    return jsonb_build_object('sucursales_pausadas', 0, 'sucursales_reactivadas', 0,
      'profesionales_pausados', 0, 'profesionales_reactivados', 0);
  end if;

  -- Sucursales: pausar exceso (matriz primero, luego más antiguas).
  with ranked as (
    select id, row_number() over (order by es_matriz desc, created_at, id) as rn
    from public.sucursales where negocio_id = p_negocio_id and activa
  ), upd as (
    update public.sucursales su set activa = false, pausada_por_plan = true
    from ranked r where su.id = r.id and r.rn > coalesce(v_sub.limite_sucursales, 0)
    returning su.id
  )
  select count(*) into v_suc_pausadas from upd;

  -- Sucursales: reactivar pausadas por plan (más antiguas primero) hasta el cupo libre.
  select greatest(coalesce(v_sub.limite_sucursales, 0) - count(*), 0) into v_n
  from public.sucursales where negocio_id = p_negocio_id and activa;
  with cand as (
    select id from public.sucursales
    where negocio_id = p_negocio_id and not activa and pausada_por_plan
    order by es_matriz desc, created_at, id limit v_n
  ), upd as (
    update public.sucursales su set activa = true, pausada_por_plan = false
    from cand where su.id = cand.id returning su.id
  )
  select count(*) into v_suc_reactivadas from upd;

  -- Profesionales: pausar los de sucursales pausadas (no reciben reservas) y el exceso (más antiguos se quedan).
  with ranked as (
    select p.id, su.activa as suc_activa, row_number() over (order by su.activa desc, p.created_at, p.id) as rn
    from public.profesionales p join public.sucursales su on su.id = p.sucursal_id
    where su.negocio_id = p_negocio_id and p.activo
  ), upd as (
    update public.profesionales p set activo = false, pausado_por_plan = true
    from ranked r where p.id = r.id and (not r.suc_activa or r.rn > coalesce(v_sub.limite_profesionales, 0))
    returning p.id
  )
  select count(*) into v_prof_pausados from upd;

  -- Profesionales: reactivar pausados por plan con el mismo orden hasta el cupo libre.
  select greatest(coalesce(v_sub.limite_profesionales, 0) - count(*), 0) into v_n
  from public.profesionales p join public.sucursales su on su.id = p.sucursal_id
  where su.negocio_id = p_negocio_id and p.activo;
  with cand as (
    select p.id from public.profesionales p join public.sucursales su on su.id = p.sucursal_id
    where su.negocio_id = p_negocio_id and su.activa and not p.activo and p.pausado_por_plan
    order by p.created_at, p.id limit v_n
  ), upd as (
    update public.profesionales p set activo = true, pausado_por_plan = false
    from cand where p.id = cand.id returning p.id
  )
  select count(*) into v_prof_reactivados from upd;

  return jsonb_build_object('sucursales_pausadas', v_suc_pausadas, 'sucursales_reactivadas', v_suc_reactivadas,
    'profesionales_pausados', v_prof_pausados, 'profesionales_reactivados', v_prof_reactivados);
end
$$;

revoke all on function public.aplicar_limites_plan(uuid) from public, anon, authenticated;
grant execute on function public.aplicar_limites_plan(uuid) to service_role;

do $$
begin
  if has_function_privilege('anon', 'public.aplicar_limites_plan(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.aplicar_limites_plan(uuid)', 'EXECUTE') then
    raise exception 'Postcondition failed: aplicar_limites_plan is executable by anon/authenticated';
  end if;
end
$$;

commit;
