-- Wave 5 redundant index cleanup (covered by existing UNIQUE / Wave 5 composite indexes).
begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

drop index if exists public.idx_negocios_slug;
drop index if exists public.idx_suscripciones_negocio;
drop index if exists public.idx_horarios_sucursal;
drop index if exists public.idx_horarios_profesional;
drop index if exists public.idx_sucursales_negocio_id;
drop index if exists public.idx_servicios_negocio_id;
drop index if exists public.idx_profesionales_sucursal_id;
drop index if exists public.wave3_citas_negocio_id_sucursal_id_idx;

do $$
begin
  if exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname in (
        'idx_negocios_slug',
        'idx_suscripciones_negocio',
        'idx_horarios_sucursal',
        'idx_horarios_profesional',
        'idx_sucursales_negocio_id',
        'idx_servicios_negocio_id',
        'idx_profesionales_sucursal_id',
        'wave3_citas_negocio_id_sucursal_id_idx'
      )
  ) then
    raise exception 'Postcondition failed: redundant indexes remain in public schema';
  end if;
end
$$;

commit;
