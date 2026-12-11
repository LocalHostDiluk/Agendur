-- Límite de sucursales al CREAR: cuenta todas las sucursales del negocio
-- (activas o inactivas), no solo las activas. Complementa el trigger de
-- wave4 (que valida activas al activar) para que no se puedan crear sedes
-- inactivas sin límite y activarlas después de un cambio de plan.

create or replace function private.enforce_sucursales_total_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limite integer;
  v_total integer;
begin
  -- Serializa altas concurrentes del mismo negocio.
  select s.limite_sucursales
  into v_limite
  from public.suscripciones s
  where s.negocio_id = new.negocio_id
  for update;

  -- Sin suscripción (alta inicial del servidor): lo decide el trigger de wave4.
  if not found then
    return new;
  end if;

  select count(*)::integer
  into v_total
  from public.sucursales su
  where su.negocio_id = new.negocio_id;

  if v_total >= coalesce(v_limite, 0) then
    raise exception 'LIMIT_EXCEEDED' using errcode = 'P0001';
  end if;

  return new;
end
$$;

revoke all on function private.enforce_sucursales_total_limit()
  from public, anon, authenticated, service_role;

drop trigger if exists tr_sucursales_enforce_total_limit on public.sucursales;
create trigger tr_sucursales_enforce_total_limit
  before insert on public.sucursales
  for each row execute function private.enforce_sucursales_total_limit();
