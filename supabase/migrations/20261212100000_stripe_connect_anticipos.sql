-- Base para anticipos con Stripe Connect.
-- negocios: cuenta conectada y su estado (lo escribe solo el servidor con service_role).
-- citas: estado del cobro del anticipo, para la fase de reserva con pago.
-- La configuración de anticipos (anticipo_habilitado, minutos_pago_anticipo, politica_reembolso) se guarda
-- desde lib/backend/configuracion con service_role, por eso tampoco necesita grant de UPDATE a authenticated.
-- authenticated no recibe UPDATE sobre estas columnas (los grants de UPDATE son por columna);
-- el servidor además valida la cuenta contra Stripe (metadata.negocio_id) antes de usarla.

alter table public.negocios
  add column if not exists stripe_account_id text,
  add column if not exists stripe_charges_enabled boolean not null default false,
  add column if not exists stripe_payouts_enabled boolean not null default false,
  add column if not exists stripe_details_submitted boolean not null default false;

alter table public.negocios
  add column if not exists anticipo_habilitado boolean not null default false,
  add column if not exists minutos_pago_anticipo smallint not null default 30,
  add column if not exists politica_reembolso varchar(20) not null default '24h';

alter table public.negocios
  drop constraint if exists negocios_minutos_pago_anticipo_check,
  drop constraint if exists negocios_politica_reembolso_check;
alter table public.negocios
  add constraint negocios_minutos_pago_anticipo_check check (minutos_pago_anticipo in (30, 60, 120)),
  add constraint negocios_politica_reembolso_check
    check (politica_reembolso in ('sin_reembolso', '24h', '48h', '72h'));

create unique index if not exists negocios_stripe_account_id_key
  on public.negocios (stripe_account_id)
  where stripe_account_id is not null;

alter table public.citas
  add column if not exists estado_pago varchar(20) not null default 'no_requerido',
  add column if not exists stripe_checkout_session_id text,
  add column if not exists stripe_payment_intent_id text,
  add column if not exists anticipo_expira_at timestamptz,
  add column if not exists pago_en_linea_total boolean not null default false,
  add column if not exists saldo_cobrado_local_at timestamptz;

alter table public.citas
  drop constraint if exists citas_estado_pago_check;
alter table public.citas
  add constraint citas_estado_pago_check
  check (estado_pago in ('no_requerido', 'pendiente', 'pagado', 'reembolsado', 'expirado'));

create unique index if not exists citas_stripe_checkout_session_id_key
  on public.citas (stripe_checkout_session_id)
  where stripe_checkout_session_id is not null;

-- Para expirar apartados sin pago.
create index if not exists citas_anticipo_pendiente_idx
  on public.citas (anticipo_expira_at)
  where estado_pago = 'pendiente';

-- Solicitudes de cotización del plan Business (solo las usa el servidor con service_role).
create table if not exists public.solicitudes_business (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  sucursales_estimadas int,
  profesionales_estimados int,
  comentario text,
  estado varchar(20) not null default 'nueva',
  created_at timestamptz not null default now()
);

create index if not exists solicitudes_business_negocio_idx on public.solicitudes_business (negocio_id);

alter table public.solicitudes_business enable row level security;
revoke all on table public.solicitudes_business from anon, authenticated;
grant select, insert, update, delete on table public.solicitudes_business to service_role;
