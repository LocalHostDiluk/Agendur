-- Código corto visible para tarjeta de fidelidad (compartible por dueño/cliente)
alter table public.fidelidad_tarjetas
  add column if not exists codigo text;

create unique index if not exists uq_fidelidad_tarjetas_negocio_codigo
  on public.fidelidad_tarjetas (negocio_id, codigo)
  where codigo is not null;

comment on column public.fidelidad_tarjetas.codigo is 'Código corto visible para consulta/compartición de fidelidad; no reemplaza token opaco del QR.';
gi