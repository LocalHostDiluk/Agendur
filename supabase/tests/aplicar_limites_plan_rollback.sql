-- Verifica public.aplicar_limites_plan: bajar a Starter pausa el exceso y volver a Pro lo reactiva.
-- Sin COMMIT: todo se revierte. Requiere la migración 20261213100000_aplicar_limites_plan.
begin;

do $$
declare
  v_user uuid := gen_random_uuid();
  v_neg uuid := gen_random_uuid();
  v_s1 uuid := gen_random_uuid();  -- antigua, no matriz
  v_s2 uuid := gen_random_uuid();  -- matriz, la más nueva
  v_s3 uuid := gen_random_uuid();
  v_r jsonb;
  v_n integer;
begin
  insert into auth.users (id, email, aud, role)
  values (v_user, 'limites-' || v_user || '@example.com', 'authenticated', 'authenticated');
  insert into public.negocios (id, owner_id, nombre_comercial, slug, giro_comercial)
  values (v_neg, v_user, 'Limites', 'limites-' || v_neg, 'verification');

  insert into public.sucursales (id, negocio_id, nombre, es_matriz, direccion, ciudad, estado_provincia, codigo_postal, telefono, created_at) values
    (v_s1, v_neg, 'S1', false, 'x', 'MTY', 'NL', '64000', '+528100000001', now() - interval '3 days'),
    (v_s2, v_neg, 'S2 matriz', true, 'x', 'MTY', 'NL', '64000', '+528100000002', now() - interval '1 day'),
    (v_s3, v_neg, 'S3', false, 'x', 'MTY', 'NL', '64000', '+528100000003', now() - interval '2 days');
  -- p1..p3 en S1 (más antiguos); p4..p7 en la matriz S2.
  insert into public.profesionales (sucursal_id, nombre, apellido, created_at) values
    (v_s1, 'p1', 'x', now() - interval '10 days'), (v_s1, 'p2', 'x', now() - interval '9 days'),
    (v_s1, 'p3', 'x', now() - interval '8 days'), (v_s2, 'p4', 'x', now() - interval '4 days'),
    (v_s2, 'p5', 'x', now() - interval '3 days'), (v_s2, 'p6', 'x', now() - interval '2 days'),
    (v_s2, 'p7', 'x', now() - interval '1 day');
  insert into public.suscripciones (negocio_id, plan_nombre, limite_sucursales, limite_profesionales, estado, current_period_end)
  values (v_neg, 'pro', 3, 10, 'active', now() + interval '30 days');

  -- Sin cambio de límites no hace nada (idempotente).
  v_r := public.aplicar_limites_plan(v_neg);
  if (v_r->>'sucursales_pausadas')::int <> 0 or (v_r->>'profesionales_pausados')::int <> 0 then
    raise exception 'Pro con 3/7 no debía pausar: %', v_r;
  end if;

  -- Baja a Starter: 1 sucursal, 3 profesionales.
  update public.suscripciones set plan_nombre = 'starter', limite_sucursales = 1, limite_profesionales = 3 where negocio_id = v_neg;
  v_r := public.aplicar_limites_plan(v_neg);
  if (v_r->>'sucursales_pausadas')::int <> 2 or (v_r->>'profesionales_pausados')::int <> 4 then
    raise exception 'Starter debía pausar 2 sucursales y 4 profesionales: %', v_r;
  end if;
  select count(*) into v_n from public.sucursales where negocio_id = v_neg and activa and es_matriz;
  if v_n <> 1 or (select count(*) from public.sucursales where negocio_id = v_neg and activa) <> 1 then
    raise exception 'Solo la matriz debía quedar activa';
  end if;
  if (select count(*) from public.sucursales where negocio_id = v_neg and not activa and pausada_por_plan) <> 2 then
    raise exception 'Las sucursales pausadas debían quedar marcadas';
  end if;
  -- Los de la sucursal pausada se pausan; en la matriz quedan los 3 más antiguos.
  if (select string_agg(nombre, ',' order by nombre) from public.profesionales where sucursal_id in (v_s1, v_s2) and activo) <> 'p4,p5,p6' then
    raise exception 'Debían quedar activos p4, p5 y p6';
  end if;
  if (select count(*) from public.profesionales where not activo and pausado_por_plan and sucursal_id in (v_s1, v_s2)) <> 4 then
    raise exception 'p1, p2, p3 y p7 debían quedar pausados por plan';
  end if;

  -- Intercambio manual: el dueño pausa p4 y activa p7 (limpia marca); re-aplicar no lo revierte.
  update public.profesionales set activo = false where nombre = 'p4' and sucursal_id = v_s2;
  update public.profesionales set activo = true, pausado_por_plan = false where nombre = 'p7' and sucursal_id = v_s2;
  perform public.aplicar_limites_plan(v_neg);
  if (select string_agg(nombre, ',' order by nombre) from public.profesionales where sucursal_id in (v_s1, v_s2) and activo) <> 'p5,p6,p7' then
    raise exception 'El intercambio manual no debía revertirse';
  end if;

  -- Sube a Pro: se reactivan sucursales y profesionales pausados por plan.
  update public.suscripciones set plan_nombre = 'pro', limite_sucursales = 3, limite_profesionales = 10 where negocio_id = v_neg;
  v_r := public.aplicar_limites_plan(v_neg);
  if (v_r->>'sucursales_reactivadas')::int <> 2 or (v_r->>'profesionales_reactivados')::int <> 3 then
    raise exception 'Pro debía reactivar 2 sucursales y 3 profesionales (p1-p3): %', v_r;
  end if;
  if exists (select 1 from public.sucursales where negocio_id = v_neg and (not activa or pausada_por_plan)) then
    raise exception 'Todas las sucursales debían quedar activas y sin marca';
  end if;
  if exists (select 1 from public.profesionales where pausado_por_plan and sucursal_id in (v_s1, v_s2)) then
    raise exception 'No debían quedar marcas de pausa en profesionales';
  end if;
  -- p4 se pausó manualmente (sin marca): sigue inactivo.
  if (select activo from public.profesionales where nombre = 'p4' and sucursal_id = v_s2) then
    raise exception 'p4 pausado manualmente no debía reactivarse';
  end if;

  -- Plan cancelado: no pausa nada.
  update public.suscripciones set estado = 'canceled', limite_sucursales = 1 where negocio_id = v_neg;
  v_r := public.aplicar_limites_plan(v_neg);
  if (v_r->>'sucursales_pausadas')::int <> 0 then
    raise exception 'Plan cancelado no debía pausar: %', v_r;
  end if;
end
$$;

-- anon/authenticated no pueden ejecutarla.
do $$
begin
  if has_function_privilege('anon', 'public.aplicar_limites_plan(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.aplicar_limites_plan(uuid)', 'EXECUTE') then
    raise exception 'aplicar_limites_plan ejecutable por anon/authenticated';
  end if;
end
$$;

rollback;
select 'aplicar_limites_plan passed; fixtures rolled back' as result;
