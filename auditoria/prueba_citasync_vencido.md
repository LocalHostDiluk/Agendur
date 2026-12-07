# Prueba de suscripción vencida — `citasync`

- **Proyecto Supabase:** `dolpnpuycjfppflcqexe`
- **Tabla afectada:** `public.suscripciones`
- **Negocio:** `citasync` (`negocio_id = 'b9237b64-23a5-4d0f-83a1-edfb64717ffd'`)
- **ID de suscripción:** `43638341-9060-4c5d-81e4-3176f8d99670`
- **Fecha/hora de ejecución (BD `now()`):** `2026-11-23 01:45:42.479673+00`
- **Alcance verificado:** Solo 1 fila modificada (`otros_modificados = 0` sobre el total de 6 negocios en `public.suscripciones`).

## Estado ANTES del cambio

| Columna | Valor original |
|---|---|
| `id` | `43638341-9060-4c5d-81e4-3176f8d99670` |
| `negocio_id` | `b9237b64-23a5-4d0f-83a1-edfb64717ffd` |
| `plan_nombre` | `pro` |
| `intervalo` | `mensual` |
| `limite_sucursales` | `3` |
| `limite_profesionales` | `10` |
| `estado` | `trialing` |
| `pasarela` | `manual` |
| `customer_external_id` | `NULL` |
| `subscription_external_id` | `NULL` |
| `trial_ends_at` | `2027-02-21 01:26:47.372404+00` |
| `current_period_start` | `2026-11-23 01:26:47.372404+00` |
| `current_period_end` | `2027-02-21 01:26:47.372404+00` |
| `cancel_at_period_end` | `false` |
| `notas_admin` | `Periodo de prueba inicial de 14 días` |
| `created_at` | `2026-09-08 20:03:23.176903+00` |
| `updated_at` | `2026-11-23 01:26:47.372404+00` |

## Cambio aplicado

```sql
UPDATE public.suscripciones
SET
  trial_ends_at = now() - interval '1 day',
  current_period_end = now() - interval '1 day'
WHERE negocio_id = 'b9237b64-23a5-4d0f-83a1-edfb64717ffd';
```

## Estado DESPUÉS del cambio (verificado con `SELECT`)

- `db_now`: `2026-11-23 01:45:54.068371+00`
- `estado`: `trialing` (intacto)
- `plan_nombre`: `pro` (intacto)
- `limite_sucursales`: `3` (intacto)
- `limite_profesionales`: `10` (intacto)
- `trial_ends_at`: `2026-11-22 01:45:42.479673+00` → `trial_ends_at < now()` = **`true`**
- `current_period_end`: `2026-11-22 01:45:42.479673+00` → `current_period_end < now()` = **`true`**
- `updated_at`: `2026-11-23 01:45:42.479673+00`

## Sentencia de restauración rápida

```sql
UPDATE public.suscripciones
SET
  trial_ends_at = '2027-02-21 01:26:47.372404+00'::timestamptz,
  current_period_end = '2027-02-21 01:26:47.372404+00'::timestamptz
WHERE negocio_id = 'b9237b64-23a5-4d0f-83a1-edfb64717ffd'
  AND id = '43638341-9060-4c5d-81e4-3176f8d99670';
```

## Confirmación de restauración

- **Fecha/hora de restauración (BD `now()`):** `2026-11-23 01:49:28.1068+00` (verificación `SELECT` a las `2026-11-23 01:49:36.288239+00`)
- **`citasync` restaurado:** `trial_ends_at = 2027-02-21 01:26:47.372404+00`, `current_period_end = 2027-02-21 01:26:47.372404+00`, `estado = 'trialing'`, `plan_nombre = 'pro'`, `limite_sucursales = 3`, `limite_profesionales = 10` (`trial_vigente = true`, `periodo_vigente = true`).
- **Verificación global (`public.suscripciones`):** `6/6` suscripciones con `trial_ends_at > now()` y `6/6` con `current_period_end > now()`.
