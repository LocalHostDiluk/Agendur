-- Libera los horarios apartados con anticipo que nunca se pagaron.
-- El webhook checkout.session.expired lo hace en el caso normal; este job es la red de seguridad
-- (margen de 5 min sobre anticipo_expira_at para no competir con el webhook ni con un pago en curso).
begin;

create or replace function public.expirar_anticipos_vencidos()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_filas integer;
begin
  update public.citas
  set estado = 'cancelada',
      estado_pago = 'expirado'
  where estado = 'pendiente_pago'
    and estado_pago = 'pendiente'
    and anticipo_expira_at < now() - interval '5 minutes';

  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

revoke all on function public.expirar_anticipos_vencidos()
  from public, anon, authenticated;

create extension if not exists pg_cron;

do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname = 'expirar-anticipos-agendur' limit 1;
  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'expirar-anticipos-agendur',
    '*/5 * * * *',
    'SELECT public.expirar_anticipos_vencidos();'
  );
end
$$;

do $$
begin
  if has_function_privilege('anon', 'public.expirar_anticipos_vencidos()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.expirar_anticipos_vencidos()', 'EXECUTE') then
    raise exception 'Postcondition failed: expirar_anticipos_vencidos is executable by anon/authenticated';
  end if;
  if not exists (select 1 from cron.job where jobname = 'expirar-anticipos-agendur' and schedule = '*/5 * * * *') then
    raise exception 'Postcondition failed: pg_cron job expirar-anticipos-agendur was not scheduled';
  end if;
end
$$;

commit;
