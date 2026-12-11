-- Fidelidad: configuración por negocio, tarjeta por cliente y movimientos.
-- Refleja el esquema real de producción (aplicado fuera de `db push`); incluye
-- el antiguo 20261206130000_fidelity_card_code (columna `codigo`).
-- Acceso de escritura solo vía service_role desde el backend.

-- Clave candidata compuesta en citas para la FK multiempresa (negocio_id, cita_id).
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

create table if not exists public.fidelidad_configuracion (
  negocio_id uuid primary key references public.negocios(id) on delete cascade,
  activo boolean not null default false,
  meta_visitas smallint not null default 10
    constraint fidelidad_configuracion_meta_visitas_check check (meta_visitas between 1 and 50),
  descuento_porcentaje numeric not null default 0
    constraint fidelidad_configuracion_descuento_porcentaje_check check (descuento_porcentaje between 0 and 100),
  recompensa_descripcion text
    constraint fidelidad_configuracion_recompensa_descripcion_check
    check (recompensa_descripcion is null or char_length(btrim(recompensa_descripcion)) between 1 and 160),
  acreditacion_automatica boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fidelidad_configuracion_recompensa_definida_check
    check (descuento_porcentaje > 0 or recompensa_descripcion is not null)
);

create table if not exists public.fidelidad_tarjetas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  cliente_id uuid not null,
  codigo text
    constraint fidelidad_tarjetas_codigo_formato_check
    check (codigo is null or (char_length(codigo) between 4 and 16 and codigo ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$')),
  visitas_ciclo smallint not null default 0
    constraint fidelidad_tarjetas_visitas_ciclo_check check (visitas_ciclo between 0 and 50),
  total_visitas_acumuladas integer not null default 0
    constraint fidelidad_tarjetas_total_visitas_acumuladas_check check (total_visitas_acumuladas >= 0),
  total_canjes_acumulados integer not null default 0
    constraint fidelidad_tarjetas_total_canjes_acumulados_check check (total_canjes_acumulados >= 0),
  ultima_visita_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fidelidad_tarjetas_negocio_cliente_key unique (negocio_id, cliente_id),
  constraint fidelidad_tarjetas_negocio_id_id_key unique (negocio_id, id),
  constraint fidelidad_tarjetas_negocio_cliente_fkey foreign key (negocio_id, cliente_id)
    references public.clientes(negocio_id, id) on delete cascade
);

create table if not exists public.fidelidad_movimientos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  tarjeta_id uuid not null,
  cita_id uuid,
  tipo text not null
    constraint fidelidad_movimientos_tipo_check check (tipo in ('visita', 'canje', 'reinicio', 'ajuste')),
  origen text not null default 'manual'
    constraint fidelidad_movimientos_origen_check check (origen in ('automatico', 'manual')),
  visitas_resultantes smallint not null
    constraint fidelidad_movimientos_visitas_resultantes_check check (visitas_resultantes between 0 and 50),
  meta_visitas_snapshot smallint not null
    constraint fidelidad_movimientos_meta_visitas_snapshot_check check (meta_visitas_snapshot between 1 and 50),
  descuento_porcentaje numeric not null default 0
    constraint fidelidad_movimientos_descuento_porcentaje_check check (descuento_porcentaje between 0 and 100),
  recompensa_snapshot text
    constraint fidelidad_movimientos_recompensa_snapshot_check
    check (recompensa_snapshot is null or char_length(btrim(recompensa_snapshot)) between 1 and 160),
  nota text
    constraint fidelidad_movimientos_nota_check
    check (nota is null or char_length(btrim(nota)) between 1 and 240),
  creado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint fidelidad_movimientos_origen_cita_check check (origen <> 'automatico' or cita_id is not null),
  constraint fidelidad_movimientos_negocio_tarjeta_fkey foreign key (negocio_id, tarjeta_id)
    references public.fidelidad_tarjetas(negocio_id, id) on delete cascade,
  constraint fidelidad_movimientos_negocio_cita_fkey foreign key (negocio_id, cita_id)
    references public.citas(negocio_id, id) on delete set null (cita_id)
);

create unique index if not exists uq_fidelidad_tarjetas_negocio_codigo
  on public.fidelidad_tarjetas (negocio_id, codigo) where codigo is not null;
create index if not exists fidelidad_tarjetas_negocio_updated_idx
  on public.fidelidad_tarjetas (negocio_id, updated_at desc);
create unique index if not exists fidelidad_movimientos_tarjeta_cita_tipo_uidx
  on public.fidelidad_movimientos (tarjeta_id, cita_id, tipo)
  where cita_id is not null and tipo in ('visita', 'canje');
create index if not exists fidelidad_movimientos_tarjeta_created_idx
  on public.fidelidad_movimientos (tarjeta_id, created_at desc);
create index if not exists fidelidad_movimientos_negocio_created_idx
  on public.fidelidad_movimientos (negocio_id, created_at desc);
create index if not exists fidelidad_movimientos_cita_idx
  on public.fidelidad_movimientos (cita_id) where cita_id is not null;
create index if not exists fidelidad_movimientos_creado_por_idx
  on public.fidelidad_movimientos (creado_por) where creado_por is not null;

drop trigger if exists set_fidelidad_configuracion_updated_at on public.fidelidad_configuracion;
create trigger set_fidelidad_configuracion_updated_at
  before update on public.fidelidad_configuracion
  for each row execute function public.handle_updated_at();

drop trigger if exists set_fidelidad_tarjetas_updated_at on public.fidelidad_tarjetas;
create trigger set_fidelidad_tarjetas_updated_at
  before update on public.fidelidad_tarjetas
  for each row execute function public.handle_updated_at();

alter table public.fidelidad_configuracion enable row level security;
alter table public.fidelidad_tarjetas enable row level security;
alter table public.fidelidad_movimientos enable row level security;

revoke all on table public.fidelidad_configuracion, public.fidelidad_tarjetas, public.fidelidad_movimientos
  from anon, authenticated;
grant select, insert, update, delete
  on table public.fidelidad_configuracion, public.fidelidad_tarjetas, public.fidelidad_movimientos
  to service_role;

drop policy if exists fidelidad_configuracion_staff_select on public.fidelidad_configuracion;
create policy fidelidad_configuracion_staff_select on public.fidelidad_configuracion
  for select to authenticated using (private.has_business_access(negocio_id));

drop policy if exists fidelidad_tarjetas_staff_select on public.fidelidad_tarjetas;
create policy fidelidad_tarjetas_staff_select on public.fidelidad_tarjetas
  for select to authenticated using (private.has_business_access(negocio_id));

drop policy if exists fidelidad_movimientos_staff_select on public.fidelidad_movimientos;
create policy fidelidad_movimientos_staff_select on public.fidelidad_movimientos
  for select to authenticated using (private.has_business_access(negocio_id));
