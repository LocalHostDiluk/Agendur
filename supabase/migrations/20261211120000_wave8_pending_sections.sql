-- Wave 8: ventana de anticipación, orden de servicios y permisos por rol.
-- Defaults conservan el comportamiento previo: sin anticipación mínima y calendario de 90 días.

ALTER TABLE public.negocios
  ADD COLUMN IF NOT EXISTS anticipacion_minima_minutos integer NOT NULL DEFAULT 0
    CHECK (anticipacion_minima_minutos BETWEEN 0 AND 10080),
  ADD COLUMN IF NOT EXISTS anticipacion_maxima_dias integer NOT NULL DEFAULT 90
    CHECK (anticipacion_maxima_dias BETWEEN 1 AND 365);

-- Orden manual del catálogo de servicios (botón "Reordenar" del panel).
ALTER TABLE public.servicios
  ADD COLUMN IF NOT EXISTS orden integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS servicios_negocio_orden_idx ON public.servicios (negocio_id, orden, nombre);

-- Permisos por rol: el dueño puede retirar permisos de escritura a gerentes,
-- recepcionistas y profesionales. Solo se guardan retiros (nunca permisos extra).
ALTER TABLE public.negocios
  ADD COLUMN IF NOT EXISTS permisos_revocados jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(permisos_revocados) = 'object');
