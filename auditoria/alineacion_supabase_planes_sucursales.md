# Reporte de Alineación de Supabase (`dolpnpuycjfppflcqexe`) — Planes, Suscripciones y Sucursales

- **Proyecto Supabase:** `dolpnpuycjfppflcqexe`
- **Timestamp de ejecución y verificación (`now()`):** `2026-11-23 01:27:49.165658+00` (`UTC` / `2026-11-22 19:27:49-06:00` en `America/Mexico_City`)
- **Contratos de código auditados:**
  - Planes y cuotas: [`apps/web/lib/payments/plans.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/plans.ts), [`apps/web/lib/payments/guards.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts), [`apps/web/lib/payments/index.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts) y [`apps/web/lib/types/index.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/types/index.ts)
  - Trigger transaccional de cuotas: `private.enforce_subscription_and_quota()` en [`supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql`](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql)
  - Sucursales, horarios y profesionales: [`apps/web/lib/backend/sucursales/servicio.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts), [`apps/web/app/api/negocio/sucursales/horarios/route.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/sucursales/horarios/route.ts), [`apps/web/lib/backend/profesionales/crear-profesional.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/crear-profesional.ts) y [`apps/web/lib/backend/reservas/disponibilidad.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/disponibilidad.ts)

---

## 1. Contratos del Código vs Esquema Remoto

### 1.1 Planes canónicos (`PLANES_CONFIG` en `apps/web/lib/payments/plans.ts`)

| `plan_nombre` (`PlanNombre`) | `limite_sucursales` | `limite_profesionales` | `precio_mensual_mxn` | `precio_anual_mxn` | Moneda (`negocios.moneda_principal`) |
|---|---:|---:|---:|---:|---|
| `starter` | `1` | `3` | `199` | `1908` | `MXN` |
| `pro` | `3` | `10` | `399` | `3828` | `MXN` |
| `business` | `999` | `999` | `0` (cotización) | `0` (cotización) | `MXN` |

> **Nota sobre columnas en PostgreSQL:** En `public.suscripciones` las columnas de cuota se denominan `limite_sucursales` y `limite_profesionales` (validadas directamente por `private.enforce_subscription_and_quota()` y `getSubscriptionUsage()`). La moneda (`moneda_principal = 'MXN'`) reside en `public.negocios`, mientras que `precio_mensual_mxn` se resuelve en aplicación mediante `getPlanConfig(plan_nombre)` ([`apps/web/lib/payments/plans.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/plans.ts#L85-L105)).

---

## 2. Estado Antes y Discrepancias Encontradas

### 2.1 `public.suscripciones` (6 filas)

| `suscripcion_id` | `negocio_id` (`slug`) | `plan_nombre` (Antes) | `limite_sucursales` (Antes) | `limite_profesionales` (Antes) | `trial_ends_at` (Antes) | `current_period_end` (Antes) | Discrepancias detectadas |
|---|---|---|---:|---:|---|---|---|
| `43638341-9060-4c5d-81e4-3176f8d99670` | `b9237b64-23a5-4d0f-83a1-edfb64717ffd` (`citasync`) | `'proo'` ❌ | `3` | `1000` ❌ | `2026-11-22 20:03:23+00` ❌ | `2026-09-22 20:03:23+00` ❌ | Typo `'proo'` (`isValidPlan === false`); `limite_profesionales = 1000` desalineado de `PLANES_CONFIG.pro` (`10`); `trial_ends_at` y `current_period_end` vencidos (causa del HTTP `402`). |
| `da820f33-d2fb-414b-9b1e-68add60e715c` | `9de7cc7c-93fa-49cd-afcf-f60632e5400e` (`prueba`) | `'emprendedor'` ❌ | `1` | `3` | `2026-09-23 18:13:57+00` ❌ | `2026-09-23 18:13:57+00` ❌ | Nombre legacy `'emprendedor'` (reemplazado por `'starter'`); periodo de prueba vencido. |
| `071acac5-fc31-4f0d-810e-bbc4c3d77b92` | `11a7df95-7dc7-4a4a-866a-57166da0a2ce` (`prueba-3841`) | `'emprendedor'` ❌ | `1` | `3` | `2026-09-23 18:13:58+00` ❌ | `2026-09-23 18:13:58+00` ❌ | Nombre legacy `'emprendedor'`; periodo de prueba vencido. |
| `9a6bcf6a-2fb4-48e2-9573-e691c48f7201` | `00b927fb-0df4-43cc-832f-2eddd035895b` (`test-barbershop-1788897663943`) | `'emprendedor'` ❌ | `1` | `3` | `2026-09-22 20:01:05+00` ❌ | `2026-09-22 20:01:05+00` ❌ | Nombre legacy `'emprendedor'`; periodo de prueba vencido. |
| `2ee85cba-0032-4d4e-a97f-91f248c81b0d` | `45d9fb79-f62e-4163-a233-9c067e062039` (`pepinillos`) | `'starter'` | `1` | `3` | `2026-10-14 03:58:46+00` ❌ | `2026-10-14 03:58:46+00` ❌ | Periodo de prueba vencido. |
| `a56a1815-4113-40a2-a013-071dfa602912` | `0365c546-1624-425f-b7f3-4bfcae901e4e` (`jamon`) | `'starter'` | `1` | `3` | `2026-10-14 04:03:47+00` ❌ | `2026-10-14 04:03:47+00` ❌ | Periodo de prueba vencido. |

### 2.2 `public.sucursales` (5 filas), `public.horarios_sucursal`, `public.profesionales`, `public.horarios_profesional` y `public.profesional_servicios`

1. **Teléfonos sin formato internacional E.164 en las 5 sucursales:**
   - `validateSucursalInput` ([`apps/web/lib/backend/sucursales/servicio.ts:115-118`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts#L115-L118)) exige `/^\+[1-9][0-9]{7,14}$/`.
   - Las 5 sucursales tenían valores locales o placeholders (`'6181234567'`, `'6181234565'`, `'0000000000'`), lo que provocaba `HTTP 400 INVALID_PHONE` al editar cualquier sucursal desde `ModalNuevaSucursal`.
2. **Horarios semanales incompletos o inexistentes en `public.horarios_sucursal`:**
   - `9e322a46-726e-4823-a546-3c2f730607cd` (`Sucursal 5 Feb`, matriz de `citasync`): solo tenía `dia_semana = 6` (sábado), faltando los días `0..5` (domingo a viernes), dejando sin disponibilidad lunes–viernes y domingo.
   - `8f0fd3b7-9ba2-41c2-8195-90eea090ab93` (`Sucursal Domingo Arrieta Cambio`, 2da sede de `citasync`): tenía días `1..6`, faltando `dia_semana = 0`.
   - `05e4422e-8bd9-4246-9261-28ab62431dd4` (`prueba`), `760d899c-c742-4049-b7a4-a1a3d5a95aa3` (`prueba-3841`) y `2855314f-4859-4caf-8c50-86956b999d75` (`test-barbershop-1788897663943`): tenían **0 filas** en `public.horarios_sucursal`, provocando que el trigger `tr_inicializar_horario_profesional` lanzara `BRANCH_SCHEDULE_REQUIRED` al intentar registrar personal.
3. **Inconsistencias en profesionales y relaciones por sucursal (`citasync`):**
   - En `8f0fd3b7-9ba2-41c2-8195-90eea090ab93` (`Sucursal Domingo Arrieta Cambio`), sus 2 profesionales (`38ec3882-9184-4e80-9297-5a832b6404fc` y `fa52eba2-e79c-4247-8c61-d60bbe420d01`) estaban con `activo = false`, dejando a la sucursal sin personal activo para reservas.
   - `38ec3882-9184-4e80-9297-5a832b6404fc` tenía `avatar_url = 'peep'` (inválido frente a `AVATAR_URL_REGEX = /^(https:\/\/[^\s]+|\/(?!\/)[^\s]*)$/`) y un único horario con segundos no nulos (`08:23:24`–`19:23:31`).
   - `72cad909-2d05-43de-bbcf-799e5810953e` (`Sucursal 5 Feb`) tenía `0` filas en `public.profesional_servicios` y solo `dia_semana = 6` en `public.horarios_profesional`.
4. **Metadatos faltantes en `public.negocios`:**
   - `b9237b64-23a5-4d0f-83a1-edfb64717ffd` (`citasync`) tenía `ciudad = NULL` y `sucursales_estimadas = NULL` pese a tener 2 sucursales activas en Durango (`'2–3'`).
   - `9de7cc7c-93fa-49cd-afcf-f60632e5400e`, `11a7df95-7dc7-4a4a-866a-57166da0a2ce` y `00b927fb-0df4-43cc-832f-2eddd035895b` tenían `ciudad = NULL` y `sucursales_estimadas = NULL`.

---

## 3. Sentencias SQL Aplicadas (`UPDATE` / `INSERT ... ON CONFLICT`)

```sql
-- 1. Alinear suscripción del negocio multi-sucursal (citasync -> plan 'pro', 3 sucursales, 10 profesionales, +90 días)
UPDATE public.suscripciones
SET
  plan_nombre = 'pro',
  intervalo = 'mensual',
  limite_sucursales = 3,
  limite_profesionales = 10,
  estado = 'trialing',
  pasarela = 'manual',
  current_period_start = now(),
  trial_ends_at = now() + interval '90 days',
  current_period_end = now() + interval '90 days',
  cancel_at_period_end = false
WHERE id = '43638341-9060-4c5d-81e4-3176f8d99670';

-- 2. Alinear las 5 suscripciones restantes al plan canónico 'starter' (1 sucursal, 3 profesionales, +90 días)
UPDATE public.suscripciones
SET
  plan_nombre = 'starter',
  intervalo = 'mensual',
  limite_sucursales = 1,
  limite_profesionales = 3,
  estado = 'trialing',
  pasarela = 'manual',
  current_period_start = now(),
  trial_ends_at = now() + interval '90 days',
  current_period_end = now() + interval '90 days',
  cancel_at_period_end = false
WHERE id IN (
  '9a6bcf6a-2fb4-48e2-9573-e691c48f7201',
  'da820f33-d2fb-414b-9b1e-68add60e715c',
  '071acac5-fc31-4f0d-810e-bbc4c3d77b92',
  '2ee85cba-0032-4d4e-a97f-91f248c81b0d',
  'a56a1815-4113-40a2-a013-071dfa602912'
);

-- 3. Alinear metadatos de public.negocios con sus sucursales
UPDATE public.negocios
SET
  ciudad = CASE
    WHEN id = 'b9237b64-23a5-4d0f-83a1-edfb64717ffd' THEN 'Durango'
    WHEN ciudad IS NULL THEN 'Ciudad de México'
    ELSE ciudad
  END,
  sucursales_estimadas = CASE
    WHEN id = 'b9237b64-23a5-4d0f-83a1-edfb64717ffd' THEN '2–3'
    WHEN sucursales_estimadas IS NULL THEN '1'
    ELSE sucursales_estimadas
  END,
  moneda_principal = 'MXN',
  pais = 'MX',
  zona_horaria = 'America/Mexico_City'
WHERE id IN (
  '00b927fb-0df4-43cc-832f-2eddd035895b',
  'b9237b64-23a5-4d0f-83a1-edfb64717ffd',
  '9de7cc7c-93fa-49cd-afcf-f60632e5400e',
  '11a7df95-7dc7-4a4a-866a-57166da0a2ce',
  '45d9fb79-f62e-4163-a233-9c067e062039',
  '0365c546-1624-425f-b7f3-4bfcae901e4e'
);

-- 4. Alinear las 5 sucursales en public.sucursales (teléfono E.164, ubicación, código postal y zona horaria)
UPDATE public.sucursales
SET
  telefono = CASE id
    WHEN '9e322a46-726e-4823-a546-3c2f730607cd' THEN '+526181234567'
    WHEN '8f0fd3b7-9ba2-41c2-8195-90eea090ab93' THEN '+526181234565'
    WHEN '05e4422e-8bd9-4246-9261-28ab62431dd4' THEN '+525500000001'
    WHEN '760d899c-c742-4049-b7a4-a1a3d5a95aa3' THEN '+525500000002'
    WHEN '2855314f-4859-4caf-8c50-86956b999d75' THEN '+525500000003'
    ELSE telefono
  END,
  ciudad = CASE
    WHEN ciudad = 'Ciudad Principal' THEN 'Ciudad de México'
    ELSE ciudad
  END,
  estado_provincia = CASE
    WHEN estado_provincia = 'Estado' THEN 'CDMX'
    ELSE estado_provincia
  END,
  codigo_postal = CASE
    WHEN codigo_postal = '00000' THEN '06000'
    ELSE codigo_postal
  END,
  zona_horaria = 'America/Mexico_City',
  activa = true
WHERE id IN (
  '9e322a46-726e-4823-a546-3c2f730607cd',
  '8f0fd3b7-9ba2-41c2-8195-90eea090ab93',
  '05e4422e-8bd9-4246-9261-28ab62431dd4',
  '760d899c-c742-4049-b7a4-a1a3d5a95aa3',
  '2855314f-4859-4caf-8c50-86956b999d75'
);

-- 5. Completar public.horarios_sucursal para todas las sucursales (días 0..6, 09:00-18:00, es_laborable = true)
INSERT INTO public.horarios_sucursal (
  sucursal_id,
  dia_semana,
  hora_apertura,
  hora_cierre,
  es_laborable
)
SELECT
  s.id,
  d.dia_semana,
  '09:00:00'::time,
  '18:00:00'::time,
  true
FROM public.sucursales s
CROSS JOIN generate_series(0, 6) AS d(dia_semana)
WHERE s.id IN (
  '9e322a46-726e-4823-a546-3c2f730607cd',
  '8f0fd3b7-9ba2-41c2-8195-90eea090ab93',
  '05e4422e-8bd9-4246-9261-28ab62431dd4',
  '760d899c-c742-4049-b7a4-a1a3d5a95aa3',
  '2855314f-4859-4caf-8c50-86956b999d75'
)
ON CONFLICT (sucursal_id, dia_semana) DO UPDATE
SET
  hora_apertura = EXCLUDED.hora_apertura,
  hora_cierre = EXCLUDED.hora_cierre,
  es_laborable = true;

-- 6. Alinear profesionales, horarios_profesional (días 0..6) y profesional_servicios
UPDATE public.profesionales
SET
  activo = true,
  avatar_url = CASE
    WHEN avatar_url = 'peep' THEN NULL
    ELSE avatar_url
  END,
  telefono = CASE
    WHEN telefono = '54645646' THEN '+526185464564'
    ELSE telefono
  END
WHERE id IN (
  '38ec3882-9184-4e80-9297-5a832b6404fc',
  'fa52eba2-e79c-4247-8c61-d60bbe420d01',
  '525aefff-cb7f-465b-b59d-065837120ab3',
  '450679a0-ef96-41fb-9fdb-76e7ab1c1ccb',
  '72cad909-2d05-43de-bbcf-799e5810953e'
);

INSERT INTO public.horarios_profesional (
  profesional_id,
  dia_semana,
  hora_inicio,
  hora_fin,
  es_laborable
)
SELECT
  p.id,
  d.dia_semana,
  '09:00:00'::time,
  '18:00:00'::time,
  true
FROM public.profesionales p
CROSS JOIN generate_series(0, 6) AS d(dia_semana)
WHERE p.id IN (
  '38ec3882-9184-4e80-9297-5a832b6404fc',
  'fa52eba2-e79c-4247-8c61-d60bbe420d01',
  '525aefff-cb7f-465b-b59d-065837120ab3',
  '450679a0-ef96-41fb-9fdb-76e7ab1c1ccb',
  '72cad909-2d05-43de-bbcf-799e5810953e'
)
ON CONFLICT (profesional_id, dia_semana) DO UPDATE
SET
  hora_inicio = CASE
    WHEN to_char(public.horarios_profesional.hora_inicio, 'SS') <> '00' THEN '09:00:00'::time
    ELSE public.horarios_profesional.hora_inicio
  END,
  hora_fin = CASE
    WHEN to_char(public.horarios_profesional.hora_fin, 'SS') <> '00' THEN '18:00:00'::time
    ELSE public.horarios_profesional.hora_fin
  END,
  es_laborable = true;

INSERT INTO public.profesional_servicios (profesional_id, servicio_id)
SELECT
  p.id,
  sv.id
FROM public.profesionales p
JOIN public.sucursales su ON su.id = p.sucursal_id
JOIN public.servicios sv ON sv.negocio_id = su.negocio_id AND sv.activo = true
WHERE p.id IN (
  '38ec3882-9184-4e80-9297-5a832b6404fc',
  'fa52eba2-e79c-4247-8c61-d60bbe420d01',
  '525aefff-cb7f-465b-b59d-065837120ab3',
  '450679a0-ef96-41fb-9fdb-76e7ab1c1ccb',
  '72cad909-2d05-43de-bbcf-799e5810953e'
)
ON CONFLICT (profesional_id, servicio_id) DO NOTHING;
```

---

## 4. Verificación Post-Aplicación

### 4.1 `public.negocios` ⋈ `public.suscripciones` (`6/6` activas y alineadas)

| `negocio_id` | `nombre_comercial` (`slug`) | `plan_nombre` | `intervalo` | `estado` | `limite_sucursales` (Usadas) | `limite_profesionales` (Usados) | Precio código (`moneda`) | `trial_ends_at` / `current_period_end` (UTC) | `isSubscriptionActive()` |
|---|---|---|---|---|---:|---:|---|---|---|
| `b9237b64-23a5-4d0f-83a1-edfb64717ffd` | `Testiiiiingggg` (`citasync`) | `pro` | `mensual` | `trialing` | `3` (`2` activas) | `10` (`5` activos) | `399` (`MXN`) | `2027-02-21 01:26:47+00` | **`true`** ✅ |
| `9de7cc7c-93fa-49cd-afcf-f60632e5400e` | `prueba` (`prueba`) | `starter` | `mensual` | `trialing` | `1` (`1` activa) | `3` (`0` activos) | `199` (`MXN`) | `2027-02-21 01:27:30+00` | **`true`** ✅ |
| `11a7df95-7dc7-4a4a-866a-57166da0a2ce` | `prueba` (`prueba-3841`) | `starter` | `mensual` | `trialing` | `1` (`1` activa) | `3` (`0` activos) | `199` (`MXN`) | `2027-02-21 01:27:30+00` | **`true`** ✅ |
| `00b927fb-0df4-43cc-832f-2eddd035895b` | `Test Barbershop 1788897663943` | `starter` | `mensual` | `trialing` | `1` (`1` activa) | `3` (`0` activos) | `199` (`MXN`) | `2027-02-21 01:27:30+00` | **`true`** ✅ |
| `45d9fb79-f62e-4163-a233-9c067e062039` | `Pepinillos` (`pepinillos`) | `starter` | `mensual` | `trialing` | `1` (`0` activas) | `3` (`0` activos) | `199` (`MXN`) | `2027-02-21 01:27:30+00` | **`true`** ✅ |
| `0365c546-1624-425f-b7f3-4bfcae901e4e` | `jamon` (`jamon`) | `starter` | `mensual` | `trialing` | `1` (`0` activas) | `3` (`0` activos) | `199` (`MXN`) | `2027-02-21 01:27:30+00` | **`true`** ✅ |

### 4.2 `public.sucursales` y `public.horarios_sucursal` (`5/5` sucursales alineadas, `35/35` filas de horario)

| `sucursal_id` | Negocio (`slug`) | `nombre` | `es_matriz` | `ciudad`, `estado_provincia` (`codigo_postal`) | `telefono` (E.164) | `zona_horaria` | `activa` | `horarios_sucursal` (`dia_semana`) | Profesionales activos |
|---|---|---|---|---|---|---|---|---|---:|
| `9e322a46-726e-4823-a546-3c2f730607cd` | `Testiiiiingggg` (`citasync`) | `Sucursal 5 Feb` | `true` | `Durango, Durango` (`34150`) | `+526181234567` ✅ | `America/Mexico_City` | `true` | `0..6` (`7/7`, `09:00–18:00`) ✅ | `3` |
| `8f0fd3b7-9ba2-41c2-8195-90eea090ab93` | `Testiiiiingggg` (`citasync`) | `Sucursal Domingo Arrieta Cambio` | `false` | `Durango, Durango` (`34150`) | `+526181234565` ✅ | `America/Mexico_City` | `true` | `0..6` (`7/7`, `09:00–18:00`) ✅ | `2` |
| `05e4422e-8bd9-4246-9261-28ab62431dd4` | `prueba` (`prueba`) | `Sucursal Principal` | `true` | `Ciudad de México, CDMX` (`06000`) | `+525500000001` ✅ | `America/Mexico_City` | `true` | `0..6` (`7/7`, `09:00–18:00`) ✅ | `0` |
| `760d899c-c742-4049-b7a4-a1a3d5a95aa3` | `prueba` (`prueba-3841`) | `Sucursal Principal` | `true` | `Ciudad de México, CDMX` (`06000`) | `+525500000002` ✅ | `America/Mexico_City` | `true` | `0..6` (`7/7`, `09:00–18:00`) ✅ | `0` |
| `2855314f-4859-4caf-8c50-86956b999d75` | `Test Barbershop 1788897663943` | `Sucursal Principal` | `true` | `Ciudad de México, CDMX` (`06000`) | `+525500000003` ✅ | `America/Mexico_City` | `true` | `0..6` (`7/7`, `09:00–18:00`) ✅ | `0` |

### 4.3 `public.profesionales`, `public.horarios_profesional` y `public.profesional_servicios` (`5/5` profesionales activos)

| `profesional_id` | `sucursal_id` (`nombre`) | Profesional (`cargo`) | `telefono` | `avatar_url` | `activo` | `horarios_profesional` (`0..6`) | `profesional_servicios` |
|---|---|---|---|---|---|---:|---:|
| `525aefff-cb7f-465b-b59d-065837120ab3` | `9e322a46...` (`Sucursal 5 Feb`) | `wewqe qweqweqw` (`Especialista`) | `+526185464564` | `NULL` ✅ | `true` | `7/7` ✅ | `4` ✅ |
| `450679a0-ef96-41fb-9fdb-76e7ab1c1ccb` | `9e322a46...` (`Sucursal 5 Feb`) | `wweq qweqwe` (`Especialista`) | `+526185464564` | `NULL` ✅ | `true` | `7/7` ✅ | `3` ✅ |
| `72cad909-2d05-43de-bbcf-799e5810953e` | `9e322a46...` (`Sucursal 5 Feb`) | `wewqe 455` (`Especialista`) | `NULL` | `NULL` ✅ | `true` | `7/7` ✅ | `3` ✅ |
| `38ec3882-9184-4e80-9297-5a832b6404fc` | `8f0fd3b7...` (`Sucursal Domingo Arrieta Cambio`) | `peep eppe` (`Asistente`) | `NULL` | `NULL` ✅ | `true` | `7/7` ✅ | `3` ✅ |
| `fa52eba2-e79c-4247-8c61-d60bbe420d01` | `8f0fd3b7...` (`Sucursal Domingo Arrieta Cambio`) | `a av` (`Asistente`) | `NULL` | `NULL` ✅ | `true` | `7/7` ✅ | `3` ✅ |
