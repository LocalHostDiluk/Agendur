-- El backend (lib/backend/fidelidad/servicio.ts) registra visitas sin enviar
-- meta_visitas_snapshot, que es NOT NULL sin default: el insert fallaba y la
-- tarjeta sumaba la visita sin dejar movimiento. El ciclo del código es de 10
-- visitas (LOYALTY_CYCLE_MAX), así que ese es el default.
alter table public.fidelidad_movimientos
  alter column meta_visitas_snapshot set default 10;
