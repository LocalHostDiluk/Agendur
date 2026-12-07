# Diagnóstico Integral Backend, Pagos y Flujo HTTP — `GET /api/negocio/citas` → HTTP `402`

- **Fecha del diagnóstico:** `2026-11-22` (`2026-11-23T01:08Z` en reloj UTC de PostgreSQL remoto `dolpnpuycjfppflcqexe`)
- **Alcance:** Inspección en modo solo lectura de rutas HTTP, lógica de dominio backend, guardias de suscripción, estado real en Supabase remoto y reacción del frontend React Query.

---

## 1. Causa Raíz Exacta del HTTP `402` en `GET /api/negocio/citas`

El código `HTTP 402 Payment Required` (`code: "SUBSCRIPTION_EXPIRED"`) al consultar `GET /api/negocio/citas` se produce por la combinación de **dos factores concurrentes**:

### Factor A (Código — Asimetría de guardia en lectura `GET`)
En [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts#L19-L25), el helper local `getAuthenticatedNegocio(capability)` invoca incondicionalmente `await assertActiveSubscription(access.negocioId)` (línea `23`) tanto para operaciones mutantes (`POST` línea `66`, `PATCH` línea `86`) como para la **consulta de lectura `GET`** (línea `41`):

```ts
// apps/web/app/api/negocio/citas/route.ts:19-25
async function getAuthenticatedNegocio(
  capability: NegocioCapability,
): Promise<NegocioAccess> {
  const access = await requireNegocioAccess(capability);
  await assertActiveSubscription(access.negocioId); // <-- Se ejecuta también en GET (L41)
  return access;
}
```

Cuando `assertActiveSubscription` ([apps/web/lib/payments/guards.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts#L48-L78)) detecta que `isSubscriptionActive(suscripcion)` devuelve `false` (líneas `73-75`), lanza `SubscriptionExpiredError` (`status = 402`, `code = "SUBSCRIPTION_EXPIRED"`, líneas `4-14`). El `catch` de `GET /api/negocio/citas` (líneas `51-57`) delega en `apiError` ([apps/web/lib/utils/api-error.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/api-error.ts#L31-L71)), que extrae `(error as { status?: number })?.status` (`402`) y `(error as { code?: string })?.code` (`"SUBSCRIPTION_EXPIRED"`) en las líneas `40` y `60`, respondiendo HTTP `402`.

> **Nota:** [apps/web/lib/backend/reservas/citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts#L48-L83) (`consultarCitasNegocio`) **no** invoca `assertActiveSubscription`; el bloqueo ocurre antes de entrar a `consultarCitasNegocio`, directamente en el Route Handler `apps/web/app/api/negocio/citas/route.ts:23`.

### Factor B (Datos / Reloj — Vencimiento hoy `2026-11-22` de la suscripción `trialing` en Supabase remoto)
En [apps/web/lib/payments/guards.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts#L20-L42), `isSubscriptionActive` evalúa para `estado === "trialing"`:

```ts
// apps/web/lib/payments/guards.ts:29-34
if (suscripcion.estado === "trialing") {
  if (suscripcion.trial_ends_at) {
    return new Date(suscripcion.trial_ends_at) >= ahora;
  }
  return new Date(suscripcion.current_period_end) >= ahora;
}
```

Al consultar en modo lectura `public.suscripciones` en Supabase remoto (`dolpnpuycjfppflcqexe`) contra `now() = 2026-11-23 01:07:43+00` (`2026-11-22 19:07:43-06:00`), **las 6 filas existentes están en `estado = 'trialing'` con `trial_ends_at` vencido**:

| `negocio_id` | Negocio (`slug`) | `plan_nombre` | `estado` | `trial_ends_at` (UTC) | `current_period_end` (UTC) | Estado frente a `2026-11-23 01:07Z` |
|---|---|---|---|---|---|---|
| `b9237b64-23a5-4d0f-83a1-edfb64717ffd` | `Testiiiiingggg` (`citasync`) | `proo` | `trialing` | **`2026-11-22 20:03:23.015+00`** (`14:03:23-06:00`) | `2026-09-22 20:03:23.015+00` | **Venció hoy `2026-11-22` hace ~5 horas** |
| `00b927fb-0df4-43cc-832f-2eddd035895b` | `Test Barbershop...` | `emprendedor` | `trialing` | `2026-09-22 20:01:05.278+00` | `2026-09-22 20:01:05.278+00` | Vencido desde `2026-09-22` |
| `9de7cc7c-93fa-49cd-afcf-f60632e5400e` | `prueba` (`prueba`) | `emprendedor` | `trialing` | `2026-09-23 18:13:57.096+00` | `2026-09-23 18:13:57.096+00` | Vencido desde `2026-09-23` |
| `11a7df95-7dc7-4a4a-866a-57166da0a2ce` | `prueba` (`prueba-3841`) | `emprendedor` | `trialing` | `2026-09-23 18:13:58.577+00` | `2026-09-23 18:13:58.577+00` | Vencido desde `2026-09-23` |
| `45d9fb79-f62e-4163-a233-9c067e062039` | `Pepinillos` (`pepinillos`) | `starter` | `trialing` | `2026-10-14 03:58:46.345+00` | `2026-10-14 03:58:46.345+00` | Vencido desde `2026-10-14` |
| `0365c546-1624-425f-b7f3-4bfcae901e4e` | `jamon` (`jamon`) | `starter` | `trialing` | `2026-10-14 04:03:47.801+00` | `2026-10-14 04:03:47.801+00` | Vencido desde `2026-10-14` |

- El negocio principal de pruebas (`b9237b64-23a5-4d0f-83a1-edfb64717ffd`, `Testiiiiingggg` / `citasync`) tenía `trial_ends_at = 2026-11-22 20:03:23.015+00`. Durante las sesiones del `2026-11-19`, `2026-11-20` y `2026-11-21` (e incluso la mañana del `2026-11-22` antes de las `14:03:23 CST`), `new Date(trial_ends_at) >= ahora` era `true`. A partir de las `14:03:23 CST` (`20:03:23 UTC`) del `2026-11-22`, pasó a ser `false` y comenzó a disparar `402 SUBSCRIPTION_EXPIRED`.

---

## 2. Evaluación de Cambios de Sesión (Plan B `T1`, `manual-adapter.ts`, `registrar-cuenta.ts`)

1. **Plan B `T1` (`URG-03.3`) en [apps/web/lib/payments/guards.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts#L20-L42):**
   - En el commit `ef9d8d2` se eliminó el bypass `if (suscripcion.plan_nombre === "free") { return true; }`.
   - **Impacto en este `402`:** Ninguno de los 6 negocios en Supabase remoto tiene `plan_nombre = "free"` (tienen `"proo"`, `"emprendedor"` o `"starter"`). Por tanto, retirar el bypass `"free"` no causó el `402` de hoy, aunque endureció correctamente la validación para que ningún plan evada `trial_ends_at` / `current_period_end`.
2. **Plan B `T1` (`URG-03.2`) en [apps/web/lib/payments/manual-adapter.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/manual-adapter.ts#L93-L150):**
   - `registrarSolicitudPago` ahora verifica `estaVigente = actual !== null && (actual.estado === "active" || actual.estado === "trialing") && isSubscriptionActive(actual)` (líneas `110-113`).
   - Si la suscripción ya venció (`isSubscriptionActive(actual) === false`) y el usuario solicita cambio/renovación por pasarela manual/transferencia/efectivo desde `/configuracion?tab=suscripcion`, `registrarSolicitudPago` hace `upsert` pasando `estado: "paused"` (línea `129`), que requiere activación vía `activarPlanManual()` (línea `157`, solo uso administrativo, sin endpoint público).
3. **Provisión inicial en [apps/web/lib/backend/auth/registrar-cuenta.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/auth/registrar-cuenta.ts#L180-L196):**
   - Al registrar una cuenta nueva, crea la fila en `suscripciones` con `plan_nombre: "starter"`, `estado: "trialing"`, `pasarela: "manual"`, y `trial_ends_at = current_period_end = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()` (14 días a partir de la fecha de registro). Las cuentas registradas en septiembre/octubre de 2026 vencieron a los 14 días, y `b9237b64...` (cuyo `trial_ends_at` había sido extendido a `2026-11-22 20:03:23+00`) venció hoy `2026-11-22`.

---

## 3. Mapa Completo de Endpoints vs `assertActiveSubscription` (`GET` vs `POST`/`PUT`/`PATCH`/`DELETE`)

`GET /api/negocio/citas` es **el único endpoint `GET` de toda la aplicación** que exige `assertActiveSubscription` y bloquea lecturas con `402`:

| Endpoint (`apps/web/app/api/**`) | `GET` (Lectura) | `POST` / `PUT` / `PATCH` / `DELETE` (Mutación) | Archivo y línea exacta de `assertActiveSubscription` |
|---|---|---|---|
| `/api/negocio/citas` | **SÍ bloquea con `402`** | **SÍ bloquea con `402`** (`POST` y `PATCH`; además `POST` vuelve a validar en `crearReservaCita`) | [app/api/negocio/citas/route.ts:23](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts#L23) y [lib/backend/reservas/crear-reserva.ts:50](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/crear-reserva.ts#L50) |
| `/api/negocio/sucursales` | **NO** (`200 OK`) | **`POST`:** SÍ bloquea con `402`<br>**`PATCH`:** SÍ bloquea con `402` solo al reactivar (`!existing.activa && updates.activa === true`)<br>**`DELETE`:** NO | [lib/backend/sucursales/servicio.ts:151](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts#L151) (`POST`) y [:221](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts#L221) (`PATCH` reactivación) + trigger SQL `tr_sucursales_enforce_subscription_and_quota` |
| `/api/negocio/profesionales` | **NO** (`200 OK`) | **`POST`:** SÍ bloquea con `402`<br>**`PATCH`:** SÍ bloquea con `402` solo al reactivar (`updates.activo === true && !profesionalExistente.activo`)<br>**`DELETE`:** NO | [lib/backend/profesionales/crear-profesional.ts:92](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/crear-profesional.ts#L92) (`POST`) y [actualizar-profesional.ts:66](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/actualizar-profesional.ts#L66) (`PATCH` reactivación) + trigger SQL `tr_profesionales_enforce_subscription_and_quota` |
| `/api/negocio/personal` | **NO** (`200 OK`) | **`POST`:** SÍ bloquea con `402` al crear `professional` (no en `manager`/`receptionist`)<br>**`PATCH`:** SÍ bloquea con `402` al reactivar `professional` | [lib/backend/personal/agregar-personal.ts:86](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/personal/agregar-personal.ts#L86), [actualizar-personal.ts:92](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/personal/actualizar-personal.ts#L92) y [app/api/negocio/personal/route.ts:46,73](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/personal/route.ts#L46) |
| `/api/negocio/configuracion` | **NO** (`200 OK`) | **`PUT`:** SÍ bloquea con `402` | [lib/backend/configuracion/configuracion.ts:53](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/configuracion/configuracion.ts#L53) |
| `/api/negocio/servicios` | **NO** (`200 OK`) | **NO** (`POST`, `PATCH`, `DELETE` no llaman a `assertActiveSubscription`) | [app/api/negocio/servicios/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/servicios/route.ts#L1-L83) / [lib/backend/servicios/catalogo.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/servicios/catalogo.ts#L1-L157) |
| `/api/negocio/suscripcion` | **NO** (`200 OK`) | **NO** (permite adquirir/renovar plan cuando está vencido) | [app/api/negocio/suscripcion/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/suscripcion/route.ts#L17-L58) |
| `/api/negocio/suscripcion/portal` | N/A | **NO** | [app/api/negocio/suscripcion/portal/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/suscripcion/portal/route.ts#L12-L78) |
| `/api/negocio/sucursales/horarios`<br>`/api/negocio/profesionales/horarios`<br>`/api/negocio/horarios-especiales`<br>`/api/negocio/upload` | **NO** (`200 OK`) | **NO** | Sin llamada a `assertActiveSubscription` |
| `/api/auth/me` | **NO** (`200 OK`) | N/A | [app/api/auth/me/route.ts:76-86](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts#L76-L86) |
| `/api/cliente/catalogo`<br>`/api/cliente/disponibilidad` | **NO** (`200 OK`) | N/A | Sin llamada a `assertActiveSubscription` |
| `/api/cliente/reservas` | N/A | **`POST`:** SÍ bloquea con `402` | [lib/backend/reservas/crear-reserva.ts:50](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/crear-reserva.ts#L50) |

---

## 4. Reacción del Frontend ante el `402` de `GET /api/negocio/citas`

1. **Cliente HTTP ([apps/web/lib/query/api-client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/query/api-client.ts#L15-L28)) y QueryClient ([apps/web/lib/query/client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/query/client.ts#L13-L37)):**
   - `apiFetch` lanza `new ApiClientError(errorMessage, 402, "SUBSCRIPTION_EXPIRED", json)` (línea `24`).
   - `createQueryClient` corta los reintentos inmediatamente porque `error.status >= 400 && error.status < 500` retorna `retry: false` (líneas `14-20`).
   - `queryCache.onError` (líneas `26-36`) no muestra toast ni banner para errores `4xx` en queries (`notify.error` solo se ejecuta en `mutationCache.onError`, línea `46`).
2. **Hook `useCitasNegocio` ([apps/web/lib/hooks/use-negocio-citas.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-citas.ts#L12-L30)):**
   - Expone el fallo de `GET /api/negocio/citas` como `isError: true` y `data: undefined`. Ningún consumidor lee `error.status === 402` ni `error.code === "SUBSCRIPTION_EXPIRED"`.
3. **Dashboard ([apps/web/app/(negocio)/dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx#L22-L90)):**
   - Como `GET /api/auth/me`, `GET /api/negocio/suscripcion`, `GET /api/negocio/sucursales`, `GET /api/negocio/servicios` y `GET /api/negocio/configuracion` responden `200 OK`, `isSyncError` es `false` (línea `58`), mientras que `citasError` es `true` (línea `27`).
   - **Inconsistencia visual crítica en tarjeta de suscripción:** [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx#L13-L29) mapea únicamente `suscripcion.estado` (`trialing` → `"En prueba"`, `variant: "success"`), ignorando `esta_vencida` / `trial_ends_at`. Además, en [apps/web/lib/payments/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts#L110-L121), `getSubscriptionUsage` calcula `finPeriodo = new Date(suscripcion.current_period_end)` y `estaVencida` exige `finPeriodo < ahora && (...)`. El resultado es que el usuario ve un badge verde **"En prueba"** en el Dashboard mientras la sección de citas muestra error de conexión:
     - [DashboardCitasTodayKpi.tsx:24-27](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasTodayKpi.tsx#L24-L27): badge amarillo **"Sin sincronizar"** (`"Revisa o agenda manualmente"`).
     - [DashboardCitasChart.tsx:45-58](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasChart.tsx#L45-L58) y [DashboardIngresosChart.tsx:55-68](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardIngresosChart.tsx#L55-L68): overlays **"SINCRONIZACIÓN EN PAUSA"** y **"HISTORIAL PENDIENTE"**.
     - [DashboardCitasError.tsx:20-27](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasError.tsx#L20-L27): **"No pudimos sincronizar tus citas recientes"**.
4. **Agendas ([apps/web/app/(negocio)/agendas/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/agendas/page.tsx#L24-L29)):**
   - `errorCitas` pasa a `true` y [AgendaError.tsx:24-30](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaError.tsx#L24-L30) renderiza **"No se pudieron consultar las citas — Ocurrió un error al consultar la agenda del negocio. Intenta recargar la información."**, ocultando que la causa real es `402 SUBSCRIPTION_EXPIRED`.

---

## 5. Opciones de Remediación

### Opción 1 — Renovar/extender la vigencia de la suscripción del negocio de pruebas en Supabase remoto (`dolpnpuycjfppflcqexe`)
- **Acción:** Actualizar en `public.suscripciones` (para `b9237b64-23a5-4d0f-83a1-edfb64717ffd` o los negocios activos de desarrollo) `trial_ends_at` y `current_period_end` a una fecha futura (ej. `now() + interval '30 days'`) o `estado = 'active'` con `current_period_end` futuro y `plan_nombre = 'pro'` (actualmente tiene `'proo'`).
- **Ventaja:** Cero cambios de código; no altera el test unitario existente en [apps/web/tests/citas-api.test.ts:293-303](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts#L293-L303) (`"debería retornar 402 si la suscripción del negocio ha expirado"` en `describe("GET /api/negocio/citas")`) y restaura de inmediato tanto `GET /api/negocio/citas` como todas las mutaciones (`POST`/`PATCH`/`PUT`).

### Opción 2 — Permitir lectura (`GET`) en `/api/negocio/citas` sin `assertActiveSubscription` (alineado con el resto de `GET /api/negocio/*`)
- **Acción:** En [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts#L19-L41), aplicar `assertActiveSubscription(access.negocioId)` únicamente en `POST` y `PATCH` (dejando `GET` solo con `requireNegocioAccess("appointments:read")`), tal como ya hacen `GET /api/negocio/sucursales`, `GET /api/negocio/profesionales`, `GET /api/negocio/personal`, `GET /api/negocio/configuracion` y `GET /api/negocio/servicios`.
- **Consideración importante:** Existe un test explícito en [apps/web/tests/citas-api.test.ts:293-303](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts#L293-L303) que verifica `402` en `GET /api/negocio/citas`, y la regla de gobernanza prohíbe alterar aserciones de tests existentes sin autorización explícita. Inoltre, si la suscripción en BD sigue vencida, el negocio podrá **ver** sus citas en Dashboard/Agendas, pero seguirá recibiendo `402` al intentar crear o actualizar citas (`POST`/`PATCH`).

### Opción 3 — Mejora complementaria de coherencia en `getSubscriptionUsage` y UI de estado vencido
- **Acción (si el usuario lo autoriza):**
  1. En [apps/web/lib/payments/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts#L110-L121), calcular `esta_vencida = !isSubscriptionActive(suscripcion)` y usar `suscripcion.estado === "trialing" && suscripcion.trial_ends_at ? new Date(suscripcion.trial_ends_at) : new Date(suscripcion.current_period_end)` como `finPeriodo` para `dias_restantes`.
  2. En [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx#L27-L29) y [ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx#L55-L57), mostrar badge `"Expirado"` / `"Prueba vencida"` (`variant: "danger"` o `"warning"`) cuando `!isSubscriptionActive(suscripcion)` o `esta_vencida === true`, evitando que una cuenta con `estado = "trialing"` pero `trial_ends_at < now` se muestre en verde como `"En prueba"`.
