# Diagnóstico de Base de Datos Remota (Supabase) — Error HTTP `402` en `GET /api/negocio/citas`

- **Proyecto Supabase:** `dolpnpuycjfppflcqexe`
- **Timestamp de referencia en PostgreSQL (`now()`):** `2026-11-23 01:06:42.236717+00` (`UTC` / `2026-11-22 19:06:42-06:00` en `America/Mexico_City`)
- **Modo de ejecución:** Solo lectura (`execute_sql` y `query_logs` vía `supabase_mcp`)

---

## 1. Causa raíz exacta del HTTP `402 Payment Required`

1. En [`apps/web/app/api/negocio/citas/route.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts#L19-L25), `GET /api/negocio/citas` invoca `getAuthenticatedNegocio("appointments:read")`, el cual ejecuta:
   - `requireNegocioAccess("appointments:read")` ([`apps/web/lib/auth/negocio-access.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/auth/negocio-access.ts#L107-L189)) → resuelve el negocio activo del usuario autenticado (`730cce37-28b2-41d2-b9d9-350dbd4aa0a6`, `sebas.lozano.reyes@gmail.com`) mediante `public.negocios.owner_id`, obteniendo `negocioId = 'b9237b64-23a5-4d0f-83a1-edfb64717ffd'` (`Testiiiiingggg` / `slug: citasync`).
   - `assertActiveSubscription(access.negocioId)` ([`apps/web/lib/payments/guards.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts#L48-L78)) **antes** de consultar `public.citas`.
2. `assertActiveSubscription` consulta `SELECT * FROM public.suscripciones WHERE negocio_id = 'b9237b64-23a5-4d0f-83a1-edfb64717ffd'` y evalúa `isSubscriptionActive(suscripcion)` ([`apps/web/lib/payments/guards.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts#L20-L42)):
   ```ts
   if (suscripcion.estado === "trialing") {
     if (suscripcion.trial_ends_at) {
       return new Date(suscripcion.trial_ends_at) >= ahora;
     }
     return new Date(suscripcion.current_period_end) >= ahora;
   }
   ```
3. La fila de suscripción `id = '43638341-9060-4c5d-81e4-3176f8d99670'` perteneciente al negocio `b9237b64-23a5-4d0f-83a1-edfb64717ffd` tiene:
   - `estado = 'trialing'`
   - `trial_ends_at = '2026-11-22 20:03:23.015+00'` (`2026-11-22 14:03:23-06:00` hora local CDMX)
   - `current_period_end = '2026-09-22 20:03:23.015+00'`
4. Dado que el reloj actual del sistema/BD es `2026-11-23 01:06:42+00` (`2026-11-22 19:06:42-06:00`), **`trial_ends_at` expiró hoy mismo hace ~5 horas y 3 minutos** (`2026-11-22 20:03:23.015+00 < 2026-11-23 01:06:42.236717+00`).
5. Además, **las 6 filas existentes en `public.suscripciones` en toda la base de datos remota están vencidas** (`trial_ends_at < now()` y `current_period_end < now()`). Por ello, `isSubscriptionActive` devuelve `false` y lanza `SubscriptionExpiredError` (`status = 402`, `code = "SUBSCRIPTION_EXPIRED"`).

---

## 2. Estado completo de `public.negocios` y `public.suscripciones`

- **Conteo global en BD remota:**
  - `public.negocios`: **6 filas** (3 activos con `desactivado_at IS NULL`, 3 desactivados con `desactivado_at IS NOT NULL`).
  - `public.suscripciones`: **6 filas** (relación 1:1 con `public.negocios`; no hay negocios sin fila en `public.suscripciones`).
  - No existen filas con `plan_nombre = 'free'` ni con `estado = 'paused'`. Todas las filas tienen `estado = 'trialing'` y `pasarela = 'manual'`.

### Tabla cruzada `public.negocios` ⋈ `public.suscripciones` vs `now()` (`2026-11-23 01:06:42.236717+00`)

| `negocio_id` | `nombre_comercial` (`slug`) | `owner_id` | `desactivado_at` | `suscripcion_id` | `plan_nombre` | `estado` | `pasarela` | `trial_ends_at` (UTC) | `current_period_start` (UTC) | `current_period_end` (UTC) | Tiempo vencido (`now() - trial_ends_at`) | ¿Activa? |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `b9237b64-23a5-4d0f-83a1-edfb64717ffd` | `Testiiiiingggg` (`citasync`) | `730cce37-28b2-41d2-b9d9-350dbd4aa0a6` | `NULL` | `43638341-9060-4c5d-81e4-3176f8d99670` | `proo` | `trialing` | `manual` | `2026-11-22 20:03:23.015+00` | `2026-09-08 20:03:23.176903+00` | `2026-09-22 20:03:23.015+00` | **`05:03:19`** (expiró hoy) | **`false` (Dispara 402 actual)** |
| `9de7cc7c-93fa-49cd-afcf-f60632e5400e` | `prueba` (`prueba`) | `3141cf77-ef30-4e50-a1a3-fc2008b69f33` | `NULL` | `da820f33-d2fb-414b-9b1e-68add60e715c` | `emprendedor` | `trialing` | `manual` | `2026-09-23 18:13:57.096+00` | `2026-09-09 18:13:57.329452+00` | `2026-09-23 18:13:57.096+00` | `60 days 06:52:45` | `false` |
| `11a7df95-7dc7-4a4a-866a-57166da0a2ce` | `prueba` (`prueba-3841`) | `3141cf77-ef30-4e50-a1a3-fc2008b69f33` | `NULL` | `071acac5-fc31-4f0d-810e-bbc4c3d77b92` | `emprendedor` | `trialing` | `manual` | `2026-09-23 18:13:58.577+00` | `2026-09-09 18:13:58.628753+00` | `2026-09-23 18:13:58.577+00` | `60 days 06:52:43` | `false` |
| `00b927fb-0df4-43cc-832f-2eddd035895b` | `Test Barbershop 1788897663943` (`test-barbershop-1788897663943`) | `NULL` | `2026-09-30 04:04:49.372284+00` | `9a6bcf6a-2fb4-48e2-9573-e691c48f7201` | `emprendedor` | `trialing` | `manual` | `2026-09-22 20:01:05.278+00` | `2026-09-08 20:01:05.451946+00` | `2026-09-22 20:01:05.278+00` | `61 days 05:05:36` | `false` |
| `45d9fb79-f62e-4163-a233-9c067e062039` | `Pepinillos` (`pepinillos`) | `NULL` | `2026-09-30 04:01:52.452875+00` | `2ee85cba-0032-4d4e-a97f-91f248c81b0d` | `starter` | `trialing` | `manual` | `2026-10-14 03:58:46.345+00` | `2026-09-30 03:58:46.36739+00` | `2026-10-14 03:58:46.345+00` | `39 days 21:07:55` | `false` |
| `0365c546-1624-425f-b7f3-4bfcae901e4e` | `jamon` (`jamon`) | `NULL` | `2026-09-30 04:04:55.505959+00` | `a56a1815-4113-40a2-a013-071dfa602912` | `starter` | `trialing` | `manual` | `2026-10-14 04:03:47.801+00` | `2026-09-30 04:03:47.808134+00` | `2026-10-14 04:03:47.801+00` | `39 days 21:02:54` | `false` |

### Metadatos adicionales de `public.suscripciones` (`created_at` / `updated_at`)

- `43638341-9060-4c5d-81e4-3176f8d99670` (`negocio_id = b9237b64-23a5-4d0f-83a1-edfb64717ffd`):
  - `created_at`: `2026-09-08 20:03:23.176903+00`
  - `updated_at`: `2026-09-30 03:20:06.10874+00` (en esa fecha se extendió manualmente `trial_ends_at` hasta `2026-11-22 20:03:23.015+00`, plazo que acaba de vencer).

---

## 3. Estado de `auth.users`, `public.perfiles_usuario` y `public.colaboradores`

- `public.perfiles_usuario`: **0 filas** (`[]`).
- `public.colaboradores`: **0 filas** (`[]`).
- `auth.users`: **2 usuarios registrados**:
  1. `id = '730cce37-28b2-41d2-b9d9-350dbd4aa0a6'`, `email = 'sebas.lozano.reyes@gmail.com'`, `last_sign_in_at = '2026-11-23 01:01:51.152332+00'` → propietario (`owner_id`) del negocio `b9237b64-23a5-4d0f-83a1-edfb64717ffd` (`Testiiiiingggg` / `citasync`).
  2. `id = '3141cf77-ef30-4e50-a1a3-fc2008b69f33'`, `email = 'rumihtr1@gmail.com'`, `last_sign_in_at = '2026-09-13 22:38:50.132275+00'` → propietario (`owner_id`) de los negocios `9de7cc7c-93fa-49cd-afcf-f60632e5400e` (`prueba`) y `11a7df95-7dc7-4a4a-866a-57166da0a2ce` (`prueba-3841`).

---

## 4. Evaluación del trigger `private.enforce_subscription_and_quota()`

La definición activa en PostgreSQL de `private.enforce_subscription_and_quota()` valida la suscripción con la expresión:

```sql
v_is_sub_valid := (
  (v_sub.estado = 'active' and v_sub.current_period_end >= now())
  or (
    v_sub.estado = 'trialing'
    and coalesce(v_sub.trial_ends_at, v_sub.current_period_end) >= now()
  )
);

if not v_is_sub_valid then
  raise exception 'SUBSCRIPTION_EXPIRED' using errcode = 'P0001';
end if;
```

- Esta lógica es **idéntica** a `isSubscriptionActive` en [`apps/web/lib/payments/guards.ts`](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts#L20-L42).
- Mientras `GET /api/negocio/citas` es interceptado en Node.js por `assertActiveSubscription` antes de ejecutar la lectura en `public.citas`, el trigger `private.enforce_subscription_and_quota()` también evalúa `v_is_sub_valid = false` para las 6 filas actuales de `public.suscripciones` ante cualquier `INSERT` o `UPDATE` de activación en `public.sucursales` o `public.profesionales`.

---

## 5. Evidencia en logs de Supabase (`query_logs` — `edge_logs`)

En los logs recientes de PostgREST (`edge_logs` entre `2026-11-23T01:02:03Z` y `2026-11-23T01:02:09Z`) se registran las llamadas de `requireNegocioAccess` y `assertActiveSubscription` para el usuario `730cce37-28b2-41d2-b9d9-350dbd4aa0a6` y su negocio `b9237b64-23a5-4d0f-83a1-edfb64717ffd`:

- `2026-11-23T01:02:08.916000Z` → `GET | 200 | /rest/v1/negocios?select=id,nombre_comercial&owner_id=eq.730cce37-28b2-41d2-b9d9-350dbd4aa0a6&desactivado_at=is.null&order=created_at.asc,id.asc`
- `2026-11-23T01:02:09.145000Z` → `GET | 200 | /rest/v1/suscripciones?select=*&negocio_id=eq.b9237b64-23a5-4d0f-83a1-edfb64717ffd`
- **No se emite ninguna petición posterior a `/rest/v1/citas`**, confirmando que `assertActiveSubscription` corta la ejecución en el servidor de Next.js y devuelve `HTTP 402 Payment Required` al recibir la fila con `trial_ends_at = '2026-11-22 20:03:23.015+00'`.
