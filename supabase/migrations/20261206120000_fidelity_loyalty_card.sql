-- Fidelidad: tarjeta por cliente/negocio + movimientos (ciclo de 10 visitas)
create table if not exists public.fidelidad_tarjetas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  token text not null unique,
  visitas_ciclo smallint not null default 0 check (visitas_ciclo between 0 and 10),
  total_visitas_acumuladas integer not null default 0 check (total_visitas_acumuladas >= 0),
  ultima_visita_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (negocio_id, cliente_id)
);

create table if not exists public.fidelidad_movimientos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  tarjeta_id uuid not null references public.fidelidad_tarjetas(id) on delete cascade,
  cita_id uuid null references public.citas(id) on delete set null,
  tipo text not null check (tipo in ('visita', 'canje', 'reinicio')),
  visitas_resultantes smallint not null check (visitas_resultantes between 0 and 10),
  descuento_porcentaje numeric(5,2) not null default 0,
  creado_por uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists fidelidad_movimientos_tarjeta_cita_uidx
  on public.fidelidad_movimientos (tarjeta_id, cita_id) where cita_id is not null;
create index if not exists fidelidad_tarjetas_negocio_idx on public.fidelidad_tarjetas (negocio_id, updated_at desc);
create index if not exists fidelidad_tarjetas_token_idx on public.fidelidad_tarjetas (token);
create index if not exists fidelidad_movimientos_tarjeta_idx on public.fidelidad_movimientos (tarjeta_id, created_at desc);

alter table public.fidelidad_tarjetas enable row level security;
alter table public.fidelidad_movimientos enable row level security;

-- Sin grants anon/authenticated directos; acceso vía service_role desde backend.
revoke all on table public.fidelidad_tarjetas from anon, authenticated;
revoke all on table public.fidelidad_movimientos from anon, authenticated;

-- Políticas defensivas (service_role bypasses RLS; owner puede leer por si se usa cliente autenticado en futuro).
drop policy if exists fidelidad_tarjetas_owner_select on public.fidelidad_tarjetas;
create policy fidelidad_tarjetas_owner_select on public.fidelidad_tarjetas
  for select using (
    exists (
      select 1 from public.negocios n
      where n.id = fidelidad_tarjetas.negocio_id and n.owner_id = auth.uid()
    )
  );

drop policy if exists fidelidad_movimientos_owner_select on public.fidelidad_movimientos;
create policy fidelidad_movimientos_owner_select on public.fidelidad_movimientos
  for select using (
    exists (
      select 1 from public.negocios n
      where n.id = fidelidad_movimientos.negocio_id and n.owner_id = auth.uid()
    )
  );
