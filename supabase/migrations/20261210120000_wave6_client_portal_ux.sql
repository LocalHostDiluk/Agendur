-- Wave 6: Soporte UX para Portal Público de Clientes
-- 1. Color de acento accesible AA configurable por negocio (Design-system.md §7.2)
-- 2. Hash de token opaco para consulta/autocancelación de cita (/reserva/[slug]/cita/[token])
-- 3. Clave de idempotencia por negocio para recuperación ante corte de red (Design-system.md §7.6)

ALTER TABLE public.negocios
  ADD COLUMN IF NOT EXISTS portal_color_acento text NOT NULL DEFAULT 'grape'
    CHECK (portal_color_acento IN (
      'grape',
      'plum',
      'violet',
      'navy',
      'blue',
      'petrol',
      'teal',
      'forest',
      'ochre',
      'terracotta',
      'raspberry',
      'mauve'
    ));

ALTER TABLE public.citas
  ADD COLUMN IF NOT EXISTS gestion_token_hash text,
  ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_citas_gestion_token_hash
  ON public.citas (gestion_token_hash)
  WHERE gestion_token_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_citas_negocio_idempotency_key
  ON public.citas (negocio_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
