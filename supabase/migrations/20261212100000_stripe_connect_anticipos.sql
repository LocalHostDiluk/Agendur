-- Base para anticipos con Stripe Connect.
-- negocios: cuenta conectada y su estado (lo escribe solo el servidor con service_role).
-- citas: estado del cobro del anticipo, para la fase de reserva con pago.
-- authenticated no recibe UPDATE sobre estas columnas (los grants de UPDATE son por columna);
-- el servidor además valida la cuenta contra Stripe (metadata.negocio_id) antes de usarla.

alter table public.negocios
  add column if not exists stripe_account_id text,
  add column if not exists stripe_charges_enabled boolean not null default false,
  add column if not exists stripe_payouts_enabled boolean not null default false,
  add column if not exists stripe_details_submitted boolean not null default false;

create unique index if not exists negocios_stripe_account_id_key
  on public.negocios (stripe_account_id)
  where stripe_account_id is not null;

alter table public.citas
  add column if not exists estado_pago varchar(20) not null default 'no_requerido',
  add column if not exists stripe_checkout_session_id text,
  add column if not exists stripe_payment_intent_id text,
  add column if not exists anticipo_expira_at timestamptz;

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
