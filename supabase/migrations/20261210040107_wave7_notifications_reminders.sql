-- Wave 7: Configuración de notificaciones por negocio, cola de envíos idempotente,
-- RPC de reclamo atómico y programador cron hacia Edge Function procesar-recordatorios.
begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $$
begin
  if to_regclass('public.negocios') is null
     or to_regclass('public.citas') is null
     or to_regclass('public.clientes') is null
     or to_regprocedure('public.handle_updated_at()') is null
     or to_regnamespace('private') is null
     or to_regprocedure('private.is_owner(uuid)') is null
     or to_regrole('anon') is null
     or to_regrole('authenticated') is null
     or to_regrole('service_role') is null then
    raise exception 'Precondition failed: required wave7 base objects or roles are missing';
  end if;

  if to_regclass('public.notificaciones_configuracion') is not null
     or to_regclass('public.notificaciones_envios') is not null then
    raise exception 'Precondition failed: notifications tables already exist';
  end if;
end
$$;

-- Garantiza clave candidata compuesta en citas para soportar FK multiempresa (negocio_id, cita_id).
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.citas'::regclass
      and contype in ('p', 'u')
      and pg_get_constraintdef(oid) like '%(negocio_id, id)%'
  ) then
    alter table public.citas
      add constraint citas_negocio_id_id_key unique (negocio_id, id);
  end if;
end
$$;

create table public.notificaciones_configuracion (
  negocio_id uuid primary key references public.negocios(id) on delete cascade,
  activo boolean not null default false,
  canal_email_activo boolean not null default true,
  canal_whatsapp_activo boolean not null default false,
  canal_sms_activo boolean not null default false,
  recordatorio_horas_antes smallint not null default 24
    check (recordatorio_horas_antes in (1, 2, 4, 12, 24, 48)),
  segundo_recordatorio_horas_antes smallint null
    check (
      segundo_recordatorio_horas_antes is null
      or (
        segundo_recordatorio_horas_antes in (1, 2, 4, 12, 24)
        and segundo_recordatorio_horas_antes < recordatorio_horas_antes
      )
    ),
  enviar_confirmacion boolean not null default true,
  enviar_recordatorio boolean not null default true,
  enviar_cancelacion boolean not null default true,
  remitente_nombre text null
    check (remitente_nombre is null or char_length(btrim(remitente_nombre)) <= 80),
  reply_to_email text null
    check (
      reply_to_email is null
      or (
        char_length(reply_to_email) <= 254
        and reply_to_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      )
    ),
  plantillas jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger tr_notificaciones_configuracion_updated_at
  before update on public.notificaciones_configuracion
  for each row execute function public.handle_updated_at();

alter table public.notificaciones_configuracion enable row level security;

revoke all privileges on table public.notificaciones_configuracion
  from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.notificaciones_configuracion
  to service_role;
grant select, insert, update on table public.notificaciones_configuracion
  to authenticated;

create policy "Dueño consulta configuración de notificaciones"
  on public.notificaciones_configuracion
  for select to authenticated
  using (private.is_owner(negocio_id));

create policy "Dueño crea configuración de notificaciones"
  on public.notificaciones_configuracion
  for insert to authenticated
  with check (private.is_owner(negocio_id));

create policy "Dueño actualiza configuración de notificaciones"
  on public.notificaciones_configuracion
  for update to authenticated
  using (private.is_owner(negocio_id))
  with check (private.is_owner(negocio_id));

create table public.notificaciones_envios (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  cita_id uuid null,
  cliente_id uuid null,
  evento text not null
    check (evento in ('confirmacion', 'recordatorio_primario', 'recordatorio_secundario', 'cancelacion', 'prueba')),
  canal text not null
    check (canal in ('email', 'whatsapp', 'sms')),
  destinatario text not null,
  programado_para timestamptz not null,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'procesando', 'enviado', 'fallido', 'cancelado', 'omitido')),
  intentos smallint not null default 0 check (intentos >= 0),
  max_intentos smallint not null default 3 check (max_intentos between 1 and 5),
  siguiente_reintento_at timestamptz null,
  enviado_at timestamptz null,
  proveedor text null,
  proveedor_mensaje_id text null,
  ultimo_error text null,
  gestion_token_cifrado text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notificaciones_envios_negocio_cita_fkey
    foreign key (negocio_id, cita_id)
    references public.citas(negocio_id, id)
    on delete cascade,
  constraint notificaciones_envios_negocio_cliente_fkey
    foreign key (negocio_id, cliente_id)
    references public.clientes(negocio_id, id)
    on delete set null (cliente_id)
);

create unique index idx_notificaciones_envios_idempotencia
  on public.notificaciones_envios (cita_id, evento, canal)
  where cita_id is not null;

create index idx_notificaciones_envios_cola_vencida
  on public.notificaciones_envios (programado_para)
  where estado in ('pendiente', 'fallido');

create index idx_notificaciones_envios_negocio_recientes
  on public.notificaciones_envios (negocio_id, created_at desc);

create index idx_notificaciones_envios_negocio_cita
  on public.notificaciones_envios (negocio_id, cita_id);

create index idx_notificaciones_envios_negocio_cliente
  on public.notificaciones_envios (negocio_id, cliente_id);

create trigger tr_notificaciones_envios_updated_at
  before update on public.notificaciones_envios
  for each row execute function public.handle_updated_at();

alter table public.notificaciones_envios enable row level security;

revoke all privileges on table public.notificaciones_envios
  from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.notificaciones_envios
  to service_role;

create or replace function public.claim_due_notifications(p_limit integer default 25)
returns setof public.notificaciones_envios
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 25), 1), 100);
begin
  return query
  with due as (
    select n.id
    from public.notificaciones_envios n
    where (n.estado = 'pendiente' and n.programado_para <= now())
       or (n.estado = 'fallido' and n.intentos < n.max_intentos and coalesce(n.siguiente_reintento_at, n.programado_para) <= now())
       or (n.estado = 'procesando' and n.updated_at < now() - interval '10 minutes' and n.intentos < n.max_intentos)
    order by coalesce(n.siguiente_reintento_at, n.programado_para) asc, n.created_at asc
    limit v_limit
    for update skip locked
  )
  update public.notificaciones_envios n
  set estado = 'procesando',
      intentos = n.intentos + 1,
      updated_at = now()
  from due
  where n.id = due.id
  returning n.*;
end
$$;

revoke all on function public.claim_due_notifications(integer)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_due_notifications(integer)
  to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function private.dispatch_due_notifications()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select nullif(btrim(decrypted_secret), '')
  into v_url
  from vault.decrypted_secrets
  where name = 'project_url'
  limit 1;

  select nullif(btrim(decrypted_secret), '')
  into v_secret
  from vault.decrypted_secrets
  where name = 'cron_notification_secret'
  limit 1;

  if v_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/procesar-recordatorios',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secret
    ),
    body := jsonb_build_object(
      'source', 'pg_cron',
      'triggered_at', now()
    )
  );
end
$$;

revoke all on function private.dispatch_due_notifications()
  from public, anon, authenticated, service_role;

do $$
declare
  v_job_id bigint;
begin
  select jobid
  into v_job_id
  from cron.job
  where jobname = 'procesar-recordatorios-agendur'
  limit 1;

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'procesar-recordatorios-agendur',
    '*/5 * * * *',
    'SELECT private.dispatch_due_notifications();'
  );
end
$$;

do $$
declare
  v_claim oid := to_regprocedure('public.claim_due_notifications(integer)');
  v_dispatch oid := to_regprocedure('private.dispatch_due_notifications()');
begin
  if not (select relrowsecurity from pg_class where oid = 'public.notificaciones_configuracion'::regclass)
     or not (select relrowsecurity from pg_class where oid = 'public.notificaciones_envios'::regclass) then
    raise exception 'Postcondition failed: RLS is disabled on wave7 tables';
  end if;

  if has_table_privilege('anon', 'public.notificaciones_configuracion', 'SELECT, INSERT, UPDATE, DELETE')
     or has_table_privilege('anon', 'public.notificaciones_envios', 'SELECT, INSERT, UPDATE, DELETE')
     or has_table_privilege('authenticated', 'public.notificaciones_envios', 'SELECT, INSERT, UPDATE, DELETE')
     or has_table_privilege('authenticated', 'public.notificaciones_configuracion', 'DELETE')
     or not has_table_privilege('authenticated', 'public.notificaciones_configuracion', 'SELECT')
     or not has_table_privilege('authenticated', 'public.notificaciones_configuracion', 'INSERT')
     or not has_table_privilege('authenticated', 'public.notificaciones_configuracion', 'UPDATE')
     or not has_table_privilege('service_role', 'public.notificaciones_configuracion', 'SELECT, INSERT, UPDATE, DELETE')
     or not has_table_privilege('service_role', 'public.notificaciones_envios', 'SELECT, INSERT, UPDATE, DELETE') then
    raise exception 'Postcondition failed: wave7 table grants are incorrect';
  end if;

  if (
    select count(*)
    from pg_policies
    where schemaname = 'public'
      and tablename = 'notificaciones_configuracion'
  ) <> 3 then
    raise exception 'Postcondition failed: expected 3 policies on notificaciones_configuracion';
  end if;

  if v_claim is null
     or (select prosecdef from pg_proc where oid = v_claim)
     or not has_function_privilege('service_role', v_claim, 'EXECUTE')
     or has_function_privilege('public', v_claim, 'EXECUTE')
     or has_function_privilege('anon', v_claim, 'EXECUTE')
     or has_function_privilege('authenticated', v_claim, 'EXECUTE')
     or not exists (
       select 1
       from pg_proc p
       cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg(setting)
       where p.oid = v_claim
         and cfg.setting in ('search_path=', 'search_path=""')
     ) then
    raise exception 'Postcondition failed: public.claim_due_notifications is not hardened';
  end if;

  if v_dispatch is null
     or not (select prosecdef from pg_proc where oid = v_dispatch)
     or has_function_privilege('public', v_dispatch, 'EXECUTE')
     or has_function_privilege('anon', v_dispatch, 'EXECUTE')
     or has_function_privilege('authenticated', v_dispatch, 'EXECUTE')
     or has_function_privilege('service_role', v_dispatch, 'EXECUTE')
     or not exists (
       select 1
       from pg_proc p
       cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg(setting)
       where p.oid = v_dispatch
         and cfg.setting in ('search_path=', 'search_path=""')
     ) then
    raise exception 'Postcondition failed: private.dispatch_due_notifications is not hardened';
  end if;

  if not exists (
    select 1
    from cron.job
    where jobname = 'procesar-recordatorios-agendur'
      and schedule = '*/5 * * * *'
  ) then
    raise exception 'Postcondition failed: pg_cron job procesar-recordatorios-agendur was not scheduled';
  end if;
end
$$;

commit;
