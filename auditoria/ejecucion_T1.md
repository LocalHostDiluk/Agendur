# Nota de Ejecución — Tarea `T1` (Lote 1)

- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **IDs de auditoría resueltos:** `URG-01`, `URG-03`
- **Especificación seguida:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L120-L161) y [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

---

## Archivos Modificados (Exclusivamente Alcance `T1`)

1. [stripe-webhooks.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-webhooks.ts)
   - **`URG-01.1` (Fail-closed sin `STRIPE_WEBHOOK_SECRET`):** Si falta `STRIPE_WEBHOOK_SECRET`, solo permite retorno `{ received: true, event: "unverified", handled: false }` cuando `NODE_ENV` es `"development"` o `"test"` **y** `process.env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS === "true"`. En cualquier otro caso (producción o sin bandera explícita), lanza `Error("STRIPE_WEBHOOK_SECRET no está configurado.")` para que `POST /api/webhooks/stripe` responda HTTP `500`.
   - **`URG-01.2` (Idempotencia atómica en `stripe_webhook_events`):** Reclama el evento con `INSERT INTO stripe_webhook_events (event_id, event_type)` antes de ejecutar efectos (`claimWebhookEvent`). Si PostgreSQL devuelve `23505`, responde `{ received: true, event: event.type, handled: false, message: "Evento ya procesado previamente." }`. Si `aplicarEventoVerificado` falla, libera el reclamo (`releaseWebhookClaim`: `DELETE FROM stripe_webhook_events WHERE event_id = event.id`) antes de relanzar el error para permitir reintento limpio de Stripe.
   - **`URG-01.3` (`checkout.session.completed`):** Exige `negocioId` (si falta, retorna `handled: false` con `"Evento sin negocio_id asociado."`), verifica `session.payment_status === "paid" || session.payment_status === "no_payment_required"`, exige que `stripe.subscriptions.retrieve(subscriptionId)` tenga éxito sin silenciar excepciones cuando existe `subscriptionId`, mapea `estado = resolveStatus(sub.status)` (preservando `"trialing"` o `"active"`, sin forzar `"active"` a ciegas) y actualiza `trial_ends_at` cuando corresponde.
   - **`URG-01.4` (Filas afectadas y `invoice.paid` / `invoice.payment_succeeded`):** Centraliza en `updateSubscriptionByExternalId` la comprobación `.select("id").maybeSingle()`, lanzando error (que libera el reclamo y responde `500`) cuando falla la DB o hay `0` filas afectadas por eventos desordenados en `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`, `invoice.paid` e `invoice.payment_succeeded`. Cuando falta `subId` en eventos de factura, retorna `{ received: true, event: event.type, handled: false }`.

2. [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/webhooks/stripe/route.ts)
   - Valida `!signature?.trim()` devolviendo `400` (`"Encabezado stripe-signature no proporcionado."`) y conserva respuesta `400` para errores de firma y `500` para errores de configuración/procesamiento (incluida ausencia de `STRIPE_WEBHOOK_SECRET` y reintentos por eventos desordenados).

3. [plans.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/plans.ts)
   - **`URG-03.1`:** Exporta `EnterpriseQuoteRequiredError` (`status = 400`, `code = "ENTERPRISE_QUOTE_REQUIRED"`), los helpers `getPlanStripePriceId` y `getPlanPriceMxn`, y convierte `stripe_price_id_mensual` / `stripe_price_id_anual` en getters dinámicos sobre `process.env` para reflejar variables en tiempo de ejecución sin caché estático al importar.

4. [stripe-client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-client.ts)
   - **`URG-03.1`:** En `buildSubscriptionCheckoutLineItem`, cuando no hay `priceId` configurado para el intervalo y el monto en MXN es `<= 0` (caso plan `business` sin `STRIPE_PRICE_BUSINESS_*`), lanza `EnterpriseQuoteRequiredError` (`status = 400`, `code = "ENTERPRISE_QUOTE_REQUIRED"`).

5. [guards.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts)
   - **`URG-03.3`:** Elimina el bypass `if (suscripcion.plan_nombre === "free") { return true; }` de `isSubscriptionActive`.

6. [manual-adapter.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/manual-adapter.ts)
   - **`URG-03.2`:** En `registrarSolicitudPago`, consulta previamente la suscripción actual del negocio; si está vigente (`(estado === "active" || estado === "trialing") && isSubscriptionActive(actual)`), preserva intactos `estado`, `plan_nombre`, `intervalo`, `limite_sucursales` y `limite_profesionales`, actualizando únicamente `notas_admin` con la solicitud pendiente (`registrarNotaEnVigente`). Solo aplica `upsert` con `estado: "paused"` cuando no existe suscripción previa o ya está vencida/cancelada.

7. [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts)
   - **`URG-03.4`:** Extrae `countActiveResources` y valida `{ data: sucursales, error: sucListError }` y `{ count: profCount, error: profError }`, lanzando `Error` explícito ante fallos de consulta en lugar de devolver `0`.

8. [suscripcion-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/suscripcion-negocio.ts)
   - **`URG-03.1` y `URG-03.4`:** `obtenerNegocioParaSuscripcion` lanza `Error` cuando `error` está presente (evitando enmascarar fallos DB como `404`). En `iniciarCheckoutStripe` (usado por `procesarCambioSuscripcionNegocio`), valida antes de crear sesión Stripe que no se solicite checkout `stripe` para un plan sin `priceId` y con precio `<= 0` (`business`), devolviendo HTTP `400` con código `ENTERPRISE_QUOTE_REQUIRED`.

9. [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/suscripcion/portal/route.ts)
   - **`URG-03.4`:** Desestructura `{ data: suscripcion, error: subError }`, propagando `subError` como error interno `500` antes de validar `!suscripcion?.customer_external_id`. Uniformiza las respuestas `400` (`{ success: false, ok: false, error }`) y `200` (`apiSuccess({ portalUrl })` → `{ success: true, ok: true, portalUrl }`).

10. [payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts)
    - Actualizadas las pruebas de `STRIPE_WEBHOOK_SECRET`, bypass `free` e idempotencia/efectos de webhooks para reflejar el comportamiento fail-closed y atómico.
    - Añadidas pruebas unitarias para: `ALLOW_UNVERIFIED_STRIPE_WEBHOOKS` en `test` vs rechazo en `production`, concurrencia atómica (`23505`), liberación de reclamo en fallos DB y cero filas, `invoice.paid`/`invoice.payment_succeeded`, validación de `payment_status`, `negocio_id` y `trialing` en `checkout.session.completed`, bloqueo `400 ENTERPRISE_QUOTE_REQUIRED` en `business`, preservación de `trialing`/`active` en `ManualGatewayAdapter.registrarSolicitudPago`, y propagación `500` de errores DB en `getSubscriptionUsage`, `GET /api/negocio/suscripcion` y `POST /api/negocio/suscripcion/portal`.

---

## Hallazgo Observado para Lote 4 (`T15`)

- En [20260926214841_wave1_create_stripe_webhook_events.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/20260926214841_wave1_create_stripe_webhook_events.sql#L21) y [00000000000000_remote_baseline.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/migrations/00000000000000_remote_baseline.sql#L405), `service_role` solo tiene `GRANT SELECT, INSERT ON TABLE public.stripe_webhook_events`. Dado que `T1` no puede modificar archivos bajo `supabase/`, `releaseWebhookClaim` en `stripe-webhooks.ts` captura cualquier error de `DELETE` sin ocultar el fallo original; se recomienda incluir `GRANT DELETE ON TABLE public.stripe_webhook_events TO service_role;` en la migración SQL consolidada de `T15` (Lote 4) para habilitar la liberación de reclamos en PostgreSQL remoto.

---

## Verificación Ejecutada tras la Última Edición

### 1. Conteo de líneas (`wc -l`)

```text
   79 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts
  141 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts
  197 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/manual-adapter.ts
  110 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/plans.ts
  148 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-adapter.ts
  200 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-client.ts
  247 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-webhooks.ts
  216 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/suscripcion-negocio.ts
   88 /home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/types.ts
   53 /home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/webhooks/stripe/route.ts
   78 /home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/suscripcion/portal/route.ts
```

Todos los módulos en `lib/payments/` están dentro del límite `<= 250` líneas (máximo `247` en `stripe-webhooks.ts`) y ambas rutas están por debajo de `150` líneas.

### 2. Pruebas unitarias, TypeScript, Lint e Higiene Git

Comando ejecutado desde `/home/localhostdiluk/Escritorio/Agendur/apps/web`:
`bun test tests/payments.test.ts && bunx tsc --noEmit && bun run lint` y `git diff --check`:

- **`bun test tests/payments.test.ts`:** `37 pass`, `0 fail`, `163 expect() calls` en `1` archivo (`[9.01s]`).
- **`bunx tsc --noEmit`:** exit `0` (`0` errores).
- **`bun run lint`:** exit `0` (`0` errores; `4` warnings preexistentes en `Modal.tsx`, `use-shell-actions.ts`, `dashboard-visual-alignment.test.tsx` y `profesionales-api.test.ts`; `0` warnings en archivos de `T1`).
- **`git diff --check`:** exit `0` (sin errores de espacios o formato).
