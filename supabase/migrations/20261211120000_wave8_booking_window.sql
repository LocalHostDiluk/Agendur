-- Wave 8: ventana de anticipación para reservas públicas.
-- Defaults conservan el comportamiento previo: sin anticipación mínima y calendario de 90 días.

ALTER TABLE public.negocios
  ADD COLUMN IF NOT EXISTS anticipacion_minima_minutos integer NOT NULL DEFAULT 0
    CHECK (anticipacion_minima_minutos BETWEEN 0 AND 10080),
  ADD COLUMN IF NOT EXISTS anticipacion_maxima_dias integer NOT NULL DEFAULT 90
    CHECK (anticipacion_maxima_dias BETWEEN 1 AND 365);
