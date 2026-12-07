# Plan de Implementación — Categoría B (`URGENTE`) + Desbloqueo `INC-03`

- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur`
- **Documento fuente:** [AUDITORIA.md](file:///home/localhostdiluk/Escritorio/Agendur/AUDITORIA.md) (`URG-01` a `URG-33` + desbloqueo backend de `INC-03`)
- **Reglas de ingeniería aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)
- **Horizonte objetivo:** Entrega de producción en 15 días

---

## Objetivo y Alcance del Plan (Categoría B. URGENTE + INC-03)

Este plan define la ejecución técnica completa, ordenada en **4 lotes secuenciales de tareas paralelizables sin colisión de archivos** (`T1` a `T15`), para resolver los **33 hallazgos de la categoría `B. URGENTE` (`URG-01`..`URG-33`)** junto con el **desbloqueo operativo en backend de `INC-03` (`BRANCH_SCHEDULE_REQUIRED`)**:

1. **Seguridad, Dinero, Autenticación y Guardas de Ruta (`URG-01`, `URG-02`, `URG-03`, `URG-04`, `URG-17`, `URG-21`):**
   - Cerrar comportamientos *fail-open* en webhooks de Stripe (`STRIPE_WEBHOOK_SECRET`), Cloudflare Turnstile (`CLOUDFLARE_TURNSTILE_SECRET_KEY`) y `proxy.ts`.
   - Hacer atómica la idempotencia en `stripe_webhook_events`, validar `payment_status` y filas afectadas en `suscripciones`, y manejar `invoice.paid` / `invoice.payment_succeeded`.
   - Bloquear autocheckout a `$0 MXN` del plan enterprise `business` cuando no exista `STRIPE_PRICE_BUSINESS_*` configurado (o su precio sea `<= 0`), preservar el estado activo/prueba en `ManualGatewayAdapter.registrarSolicitudPago` sin degradarlo a `paused`, retirar el bypass `plan_nombre === "free"` en `isSubscriptionActive`, y propagar errores reales de base de datos en `getSubscriptionUsage`, `obtenerNegocioParaSuscripcion` y `POST /api/negocio/suscripcion/portal`.
   - Proteger `/personal`, `/configuracion`, `/pagos` y `/reportes` en `proxy.ts` y limpiar la cookie `agendur_business` en `logout` y `callback` PKCE con fallback seguro en `resolveNegocioAccess`.
2. **Build 100% Offline, Calidad de Tests, CI y Arquitectura Frontend (`URG-05`, `URG-07`, `URG-22`, `URG-23`, `URG-24`, `URG-25`, `URG-33`):**
   - Reemplazar `next/font/google` en `app/layout.tsx` y `app/global-error.tsx` por variables CSS locales (`--font-bricolage`, `--font-inter`, `--font-space-mono`) definidas en `app/globals.css` para que `bun run build` compile 100% offline.
   - Romper el ciclo fuertemente conexo (SCC de 42 archivos) moviendo `UnifiedColaborador` a `lib/types/index.ts` y eliminando auto-imports del barrel `@/lib/hooks` dentro de `lib/hooks/`.
   - Eliminar físicamente la ruta borrador `/cards`, renombrar `app/(beneificios)/` a `app/(beneficios)/` y limpiar comentarios de desarrollo en `components/beneficios/index.ts`.
   - Eliminar la contaminación global de `mock.module` (`@sentry/nextjs` y `next/navigation`) en `bun:test`, añadir script `typecheck` (`next typegen && tsc --noEmit`), alinear Bun `1.4.2` en `package.json`/CI y reparar estáticamente la suite E2E de Playwright (`booking.pw.ts` y configuración unificada).
3. **Flujos Operativos Core de Panel y Portal Público (`INC-03`, `URG-06`, `URG-08`, `URG-09`, `URG-10`, `URG-11`, `URG-12`, `URG-13`, `URG-14`, `URG-15`, `URG-18`, `URG-19`, `URG-20`, `URG-26`, `URG-27`, `URG-29`, `URG-30`, `URG-31`, `URG-32`):**
   - **Desbloqueo `INC-03`:** Inicializar automáticamente el horario semanal por defecto (`horarios_sucursal`, lunes a sábado `09:00`–`18:00`) al crear sucursal en `createSucursal` y aplicar el horario enviado al crear profesional en `crearProfesional` vía `replace_professional_schedule`.
   - **Storage con cookies `httpOnly` (`URG-08`):** Mantener `httpOnly: true` en cookies `sb-*`, crear `POST /api/negocio/upload` autenticado en servidor para subir a `logos-negocios` y `avatars-profesionales`, conectar `ImageUploadButton.tsx` a dicho endpoint y detectar sesión en `app/not-found.tsx` vía `/api/auth/me`.
   - **Notas internas y ciclo de citas (`URG-10`):** Persistir `notas_internas` en `PATCH /api/negocio/citas`, validar máquina de estados y fechas reales, traducir `23P01` a `409`, sincronizar el estado de `CitaDetailDrawer` tras mutar e incluir acción `"No asistió"`.
   - **Configuración, Dashboard, RBAC y Portal Cliente (`URG-06`, `URG-11`..`URG-15`, `URG-30`..`URG-32`):** Deshabilitar con badge `"Próximamente"` los 4 campos sin columna en BD en `/configuracion`, separar estado de plantillas por canal/tipo, ocultar `"Guardar cambios"` en pestañas de solo lectura, calcular KPIs reales y resolver nombres de sede/servicio en `/dashboard`, resolver profesional elegible con cupo real en `"Cualquier profesional disponible"`, normalizar teléfonos E.164 con espacios, aislar el portal público del modo `.dark` mejorando contraste de tickets y corregir zona horaria, foco de teclado y `TZID` en el calendario público.
4. **Migración SQL Consolidada en Lote Exclusivo (`URG-10` SQL, `URG-16`, `URG-19` SQL, `URG-28`):**
   - En un lote exclusivo con **pausa obligatoria previa**, crear una nueva migración SQL inmutable en `supabase/migrations/` que otorgue `GRANT UPDATE (notas_internas)` (o revoque escrituras directas `INSERT`/`UPDATE` a `authenticated` en tablas operativas para cerrar el bypass de límites de plan por PostgREST de `URG-16` manteniendo solo lo requerido por RLS/lectura), agregue bloqueo `FOR UPDATE` en `replace_special_schedule` y `replace_professional_schedule` (`URG-19`), y fije `file_size_limit = 5242880` y `allowed_mime_types = ARRAY['image/png','image/jpeg','image/webp']` en los buckets `logos-negocios` y `avatars-profesionales` (`URG-28`).

---

## User Review Required

> [!IMPORTANT]
> **PAUSA OBLIGATORIA antes del Lote 4 (Migración SQL Consolidada — Tarea `T15`):**
> Por instrucción explícita del usuario, **antes de ejecutar la Tarea `T15` (Lote 4)** que crea la nueva migración SQL consolidada en `supabase/migrations/`, el agente orquestador **DEBE DETENERSE** y preguntar al usuario con qué modelo de Gemini debe invocarse el subagente que redactará y verificará la migración SQL. Ningún subagente puede crear ni modificar archivos en `supabase/` durante los Lotes 1, 2 y 3.

> [!WARNING]
> **Eliminación física de `/cards` y renombre de `(beneificios)` → `(beneficios)` (`URG-22` — Tarea `T5`):**
> Se eliminará físicamente el directorio borrador `apps/web/app/(beneificios)/cards/` (`layout.tsx` y `page.tsx`), se moverá `apps/web/app/(beneificios)/` a `apps/web/app/(beneficios)/` (conservando la URL pública `/beneficios`) y se limpiarán los comentarios `//DJ say:` y borradores en `apps/web/components/beneficios/index.ts`, `layout.tsx` y `beneficios/page.tsx`.

> [!CAUTION]
> **Desacople de `next/font/google` a stacks CSS locales (`URG-24` — Tarea `T3`) y Bloqueo de Autocheckout `$0` en Plan `business` (`URG-03` — Tarea `T1`):**
> - `apps/web/app/layout.tsx` y `apps/web/app/global-error.tsx` dejarán de descargar fuentes desde `https://fonts.googleapis.com` en tiempo de build; las variables `--font-bricolage`, `--font-inter` y `--font-space-mono` se definirán en `:root` dentro de `apps/web/app/globals.css` con stacks locales equivalentes y `font-size-adjust: from-font` para garantizar que `bun run build` funcione 100% offline.
> - El plan `business` (cotización enterprise) rechazará la creación de sesión de Stripe Checkout con HTTP `400` (`ENTERPRISE_QUOTE_REQUIRED`) cuando no estén configurados `STRIPE_PRICE_BUSINESS_MENSUAL` / `STRIPE_PRICE_BUSINESS_ANUAL` (o si el monto resultante es `<= 0`), evitando suscripciones ilimitadas gratuitas.

---

## Orden de Ejecución y Agrupación en Lotes Sin Colisión de Archivos

El plan se divide en **4 lotes secuenciales**. Dentro de cada lote, todas las tareas son **100% independientes** y no comparten ningún archivo (ni archivos de código fuente, ni barrels `index.ts`, ni archivos de test). De hecho, el particionado garantiza **colisión cero tanto intra-lote como inter-lote**.

```mermaid
flowchart TD
  subgraph L1["Lote 1: Pagos, Seguridad, Build Offline, Ciclos SCC y Tests (Paralelo)"]
    T1["T1: URG-01, URG-03\nStripe Webhooks, Plan Business y ManualAdapter"]
    T2["T2: URG-02, URG-04, URG-21\nTurnstile, proxy.ts y Cookie agendur_business"]
    T3["T3: URG-24, URG-33\nFuentes CSS Offline, typecheck y CI Bun 1.4.2"]
    T4["T4: URG-05, URG-23\nRuptura Ciclo SCC 42 archivos y Delete Colaborador"]
    T5["T5: URG-22, URG-25\nBorrado /cards, (beneficios) y Mocks bun:test"]
  end

  subgraph L2["Lote 2: Desbloqueo Backend y Vistas Operativas Core (Paralelo)"]
    T6["T6: INC-03, URG-09, URG-18, URG-27, URG-29\nHorarios Default, Profesionales/Personal y Bajas 409"]
    T7["T7: URG-17, URG-20\nRate Limit IP/Redis y Disponibilidad/Catálogo"]
    T8["T8: URG-08\nPOST /api/negocio/upload y Sesión en not-found.tsx"]
    T9["T9: URG-10, URG-19 (TS)\nNotas Internas, Máquina Estados Citas y validDate"]
    T10["T10: URG-11, URG-32 (Config)\nCampos Próximamente, Plantillas y Tabs Config"]
    T11["T11: URG-12, URG-13, URG-32 (Dashboard)\nKPIs Reales, Nombres Sede/Servicio y Badge Plan"]
  end

  subgraph L3["Lote 3: Portal Público, RBAC UI, Playwright E2E y Script Staging (Paralelo)"]
    T12["T12: URG-06, URG-14, URG-15, URG-31\nProfesional Libre, E.164, Contraste .dark y Calendario"]
    T13["T13: URG-30\nRBAC UI en Personal, Config, Sucursales y SidebarNav"]
    T14["T14: URG-07, URG-26\nPlaywright E2E booking.pw.ts y verify-wave3-remote.ts"]
  end

  PAUSE{{"⏸️ PAUSA OBLIGATORIA\nPreguntar al usuario qué modelo Gemini\nusar para el subagente de Migración SQL"}}

  subgraph L4["Lote 4: Migración SQL Consolidada (Exclusivo)"]
    T15["T15: URG-10 (SQL), URG-16, URG-19 (SQL), URG-28\nMigración wave4 + supabase/config.toml + test SQL"]
  end

  L1 --> L2
  L2 --> L3
  L3 --> PAUSE
  PAUSE --> L4
```

### Tabla de Verificación de No-Colisión de Archivos por Lote

| Lote | Tarea | IDs de Auditoría | Archivos Exclusivos de la Tarea | ¿Colisión en el Lote? |
|---|---|---|---|---|
| **Lote 1** | **T1** | `URG-01`, `URG-03` | `apps/web/lib/payments/{stripe-webhooks,plans,stripe-client,guards,manual-adapter,index,suscripcion-negocio}.ts`, `apps/web/app/api/webhooks/stripe/route.ts`, `apps/web/app/api/negocio/suscripcion/portal/route.ts`, `apps/web/tests/payments.test.ts` | **0 colisiones** |
| **Lote 1** | **T2** | `URG-02`, `URG-04`, `URG-21` | `apps/web/lib/security/turnstile.ts`, `apps/web/components/security/TurnstileWidget.tsx`, `apps/web/app/api/auth/{register,logout,callback}/route.ts`, `apps/web/proxy.ts`, `apps/web/app/(negocio)/layout.tsx`, `apps/web/lib/auth/negocio-access.ts`, `apps/web/tests/auth.test.ts` | **0 colisiones** |
| **Lote 1** | **T3** | `URG-24`, `URG-33` | `apps/web/app/{layout,global-error}.tsx`, `apps/web/app/globals.css`, `package.json`, `apps/web/package.json`, `turbo.json`, `.github/workflows/ci.yml` | **0 colisiones** |
| **Lote 1** | **T4** | `URG-05`, `URG-23` | `apps/web/lib/types/index.ts`, `apps/web/app/(negocio)/personal/page.tsx`, `apps/web/lib/utils/{personal-colaboradores,dashboard-details,personal-role}.ts`, `apps/web/lib/hooks/{use-personal-mutations,use-personal-actions,use-modal-colaborador-edit,use-confirm-dialog,use-register-brand,use-horarios-especiales-state,use-modal-colaborador-create,use-modal-servicio-form,use-modal-sucursal-form,use-onboarding-form,use-reportes-filters,use-shell-actions,use-sucursales-mutations}.ts`, `apps/web/components/negocio/modales/ModalEditarColaborador.tsx`, `apps/web/components/negocio/personal/{PersonalHorarioRow,PersonalModals,PersonalColaboradorActions,PersonalColaboradorCard,PersonalHorarios,PersonalDirectorio,PersonalColaboradorRow}.tsx` | **0 colisiones** |
| **Lote 1** | **T5** | `URG-22`, `URG-25` | `apps/web/app/(beneificios)/**` (`[DELETE]`), `apps/web/app/(beneficios)/{layout.tsx,beneficios/page.tsx}` (`[NEW]`), `apps/web/components/beneficios/index.ts`, `apps/web/tests/{processing-overlay.test.tsx,errors.test.tsx,dashboard-views.test.tsx,landing.test.ts,onboarding-ui.test.tsx,extended-views.test.tsx,query-infrastructure.test.ts,shell.test.ts,shell-navigation.test.tsx}` | **0 colisiones** |
| **Lote 2** | **T6** | `INC-03`, `URG-09`, `URG-18`, `URG-27`, `URG-29` | `apps/web/lib/backend/sucursales/servicio.ts`, `apps/web/lib/backend/profesionales/{crear-profesional,actualizar-profesional,asignar-servicios,eliminar-profesional}.ts`, `apps/web/app/api/negocio/profesionales/route.ts`, `apps/web/lib/backend/servicios/catalogo.ts`, `apps/web/lib/backend/personal/{directorio,agregar-personal,actualizar-personal}.ts`, `apps/web/lib/backend/auth/registrar-cuenta.ts`, `apps/web/tests/{profesionales-api,personal-api,operaciones-bajas}.test.ts` | **0 colisiones** |
| **Lote 2** | **T7** | `URG-17`, `URG-20` | `apps/web/lib/security/rate-limit.ts`, `apps/web/lib/backend/reservas/{disponibilidad,crear-reserva}.ts`, `apps/web/app/api/cliente/{disponibilidad,catalogo}/route.ts`, `apps/web/lib/backend/profesionales/consultar-profesionales.ts`, `apps/web/tests/{security,disponibilidad}.test.ts` | **0 colisiones** |
| **Lote 2** | **T8** | `URG-08` | `apps/web/app/api/negocio/upload/route.ts` (`[NEW]`), `apps/web/components/negocio/ImageUploadButton.tsx`, `apps/web/app/not-found.tsx`, `apps/web/tests/image-upload.test.ts` | **0 colisiones** |
| **Lote 2** | **T9** | `URG-10`, `URG-19` (TS) | `apps/web/lib/backend/reservas/citas-negocio.ts`, `apps/web/lib/hooks/{use-cita-drawer-state,use-agenda-ui}.ts`, `apps/web/app/(negocio)/agendas/page.tsx`, `apps/web/components/negocio/modales/{CitaDetailDrawer,CitaDetailTicketSection}.tsx`, `apps/web/lib/schedules/special.ts`, `apps/web/app/api/negocio/horarios-especiales/route.ts`, `apps/web/tests/{citas-api.test.ts,cita-detail-drawer.test.tsx,horarios-especiales.test.ts}` | **0 colisiones** |
| **Lote 2** | **T10** | `URG-11`, `URG-30` (parcial), `URG-32` (parcial) | `apps/web/lib/hooks/use-configuracion-form.ts`, `apps/web/components/negocio/configuracion/{ConfiguracionForm,ConfiguracionHeader,ConfiguracionTabHorarios,ConfiguracionTabRecordatorios,ConfiguracionTabUsuarios,ConfiguracionTabSuscripcion}.tsx`, `apps/web/tests/configuracion.test.tsx` | **0 colisiones** |
| **Lote 2** | **T11** | `URG-12`, `URG-13`, `URG-32` (parcial) | `apps/web/lib/utils/{dashboard-metrics,dashboard-series}.ts`, `apps/web/app/(negocio)/dashboard/page.tsx`, `apps/web/components/negocio/dashboard/{DashboardCitas,DashboardCitasViews,DashboardCitaRow,DashboardCitaCard,DashboardSubscriptionCard}.tsx` | **0 colisiones** |
| **Lote 3** | **T12** | `URG-06`, `URG-14`, `URG-15`, `URG-23` (parcial), `URG-31` | `apps/web/components/cliente/{BookingPortal,BookingStepHora,BookingStepDatos,BookingMobileBar,BookingStepFecha,BookingStepServicio,BookingCalendar,BookingCalendarGrid,BookingConfirmationTicket,BookingSummaryTicket,PortalSkeletons}.tsx`, `apps/web/lib/hooks/{use-booking-form,use-cita-manual-form}.ts`, `apps/web/components/negocio/modales/ModalCitaManualClientFields.tsx`, `apps/web/app/api/cliente/reservas/route.ts`, `apps/web/lib/utils/calendar-event.ts`, `apps/web/tests/{booking-portal.test.tsx,reservas.test.ts}` | **0 colisiones** |
| **Lote 3** | **T13** | `URG-30` | `apps/web/app/(negocio)/{personal/PersonalView.tsx,configuracion/ConfiguracionView.tsx,sucursales/page.tsx}`, `apps/web/components/negocio/sucursales/{SucursalesHeader,SucursalesBranchList,SucursalesBranchRow,SucursalesServiceCatalog,SucursalesServiceRow}.tsx`, `apps/web/components/negocio/shell/SidebarNav.tsx`, `apps/web/lib/utils/shell-navigation.ts`, `apps/web/tests/{personal.test.tsx,sucursales-servicios.test.tsx}` | **0 colisiones** |
| **Lote 3** | **T14** | `URG-07`, `URG-26` | `apps/web/playwright.config.ts`, `apps/web/e2e/playwright-existing.config.ts` (`[DELETE]`), `apps/web/e2e/{booking.pw.ts,booking-branches.pw.ts}`, `apps/web/scripts/verify-wave3-remote.ts` | **0 colisiones** |
| **Lote 4** | **T15** | `URG-10` (SQL), `URG-16`, `URG-19` (SQL), `URG-28` | `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql` (`[NEW]`), `supabase/config.toml`, `supabase/tests/wave3_role_matrix_rollback.sql` | **0 colisiones (Lote exclusivo tras PAUSA)** |

---

## Tareas Numeradas por Lote (Proposed Changes)

### Lote 1 — Blindaje de Pagos, Seguridad, Build Offline, Ciclos SCC y Tests

---

#### Tarea `T1` — Blindaje de Webhooks Stripe, Plan `business` Enterprise, Pasarela Manual y Errores DB de Suscripción
- **IDs de auditoría que resuelve:** `URG-01`, `URG-03`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [stripe-webhooks.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-webhooks.ts)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/webhooks/stripe/route.ts)
  - `[MODIFY]` [plans.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/plans.ts)
  - `[MODIFY]` [stripe-client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/stripe-client.ts)
  - `[MODIFY]` [guards.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts)
  - `[MODIFY]` [manual-adapter.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/manual-adapter.ts)
  - `[MODIFY]` [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts)
  - `[MODIFY]` [suscripcion-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/suscripcion-negocio.ts)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/suscripcion/portal/route.ts)
  - `[MODIFY]` [payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts)
- **Cambios técnicos exactos:**
  1. En `lib/payments/stripe-webhooks.ts`:
     - **Cerrar fail-open (`URG-01.1`):** Si `!webhookSecret`, permitir el retorno `{ received: true, event: "unverified", handled: false }` **únicamente** cuando `process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test"` y una bandera explícita `process.env.ALLOW_UNVERIFIED_STRIPE_WEBHOOKS === "true"` esté presente; en cualquier otro caso (incluido producción o por defecto), lanzar `new Error("STRIPE_WEBHOOK_SECRET no está configurado.")` para que el endpoint devuelva HTTP `500` y Stripe reintente.
     - **Idempotencia atómica (`URG-01.2`):** Reclamar el evento ANTES de aplicar efectos haciendo `INSERT INTO stripe_webhook_events (event_id, event_type)` al inicio. Si devuelve `error.code === "23505"`, retornar `{ received: true, event: event.type, handled: false, message: "Evento ya procesado previamente." }`. Si `aplicarEventoVerificado` lanza error, eliminar el reclamo (`DELETE FROM stripe_webhook_events WHERE event_id = event.id`) antes de relanzar el error para permitir reintento limpio de Stripe.
     - **Validación de pago y suscripción en `checkout.session.completed` (`URG-01.3`):** Verificar que `session.payment_status === "paid" || session.payment_status === "no_payment_required"`. Si `subscriptionId` existe, exigir que `stripe.subscriptions.retrieve(subscriptionId)` tenga éxito (relanzar si falla) y mapear `estado = resolveStatus(sub.status)` (aceptando `"active"` o `"trialing"` en lugar de forzar `"active"` a ciegas). Si falta `negocioId`, retornar `{ received: true, event: event.type, handled: false, message: "Evento sin negocio_id asociado." }`.
     - **Verificación de filas afectadas y handler `invoice.paid` (`URG-01.4`):** En `customer.subscription.updated`, `customer.subscription.deleted` e `invoice.payment_failed`, encadenar `.select("id").maybeSingle()`; si `!data`, lanzar error (o retornar `handled: false`) para no silenciar eventos desordenados. Añadir `case "invoice.paid": case "invoice.payment_succeeded":` que actualice `estado: "active"` por `subscription_external_id = subId` cuando `subId` exista.
  2. En `lib/payments/plans.ts` y `lib/payments/stripe-client.ts` (`URG-03.1`):
     - En `buildSubscriptionCheckoutLineItem`, si `!priceId` y el monto calculado (`intervalo === "anual" ? planConfig.precio_anual_mxn : planConfig.precio_mensual_mxn`) es `<= 0` (caso `business` sin `STRIPE_PRICE_BUSINESS_*`), lanzar un error tipado con `status = 400` y `code = "ENTERPRISE_QUOTE_REQUIRED"` (`"El plan Business requiere cotización empresarial o un identificador de precio configurado en Stripe."`).
     - En `lib/payments/suscripcion-negocio.ts` (`procesarCambioSuscripcionNegocio`), si `pasarela === "stripe"` y `plan_nombre === "business"` sin `stripe_price_id_mensual`/`anual` configurado, devolver `apiError("El plan Business requiere cotización personalizada. Solicítalo mediante atención empresarial.", undefined, { status: 400, code: "ENTERPRISE_QUOTE_REQUIRED" })`.
  3. En `lib/payments/manual-adapter.ts` (`URG-03.2`):
     - En `registrarSolicitudPago`, consultar primero la suscripción actual del negocio (`adminClient.from("suscripciones").select("*").eq("negocio_id", params.negocioId).maybeSingle()`).
     - Si ya existe una suscripción vigente (`estado === "active" || estado === "trialing"`), **no degradar** `estado` a `"paused"` ni sobrescribir `plan_nombre`, `limite_sucursales` o `limite_profesionales` vigentes; únicamente actualizar `notas_admin` registrando la solicitud de cambio/pago pendiente (`Solicitud pendiente para plan ${params.planNombre} (${params.intervalo}) vía ${params.metodo}...`) y retornar la fila actual sin bloquear la operación del negocio. Solo usar `estado: "paused"` cuando no exista suscripción previa o cuando la suscripción previa ya estuviera vencida/cancelada.
  4. En `lib/payments/guards.ts` (`URG-03.3`):
     - Eliminar el bloque `if (suscripcion.plan_nombre === "free") { return true; }` en `isSubscriptionActive` (líneas 21–24).
  5. En `lib/payments/index.ts`, `lib/payments/suscripcion-negocio.ts` y `app/api/negocio/suscripcion/portal/route.ts` (`URG-03.4`):
     - En `getSubscriptionUsage` (`lib/payments/index.ts:74-90`), desestructurar `{ data: sucursales, error: sucListError }` y `{ count: profCount, error: profError }`; si `sucListError || profError`, lanzar `new Error(...)` en vez de devolver `0` silenciosamente.
     - En `obtenerNegocioParaSuscripcion` (`lib/payments/suscripcion-negocio.ts:36-44`), si `error` está presente, lanzar `error` (para que la frontera `apiError` responda `500`) en lugar de retornar `null` (que se confundía con `404`).
     - En `app/api/negocio/suscripcion/portal/route.ts:17-22`, desestructurar `{ data: suscripcion, error: subError }` y si `subError` existe, lanzar `subError` antes de comprobar `!suscripcion?.customer_external_id`; además incluir `success: false` en el `400` y `success: true` en el `200` para uniformizar el contrato.
  6. En `tests/payments.test.ts`: actualizar y añadir pruebas unitarias para: fallo `500` cuando falta `STRIPE_WEBHOOK_SECRET`, idempotencia atómica con `23505`, rechazo `400 ENTERPRISE_QUOTE_REQUIRED` al intentar checkout Stripe de `business` sin `STRIPE_PRICE_BUSINESS_*`, preservación de suscripción `trialing`/`active` en `ManualGatewayAdapter.registrarSolicitudPago`, y propagación de errores DB en `getSubscriptionUsage` y `portal/route.ts`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/payments.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, todas las aserciones de `payments.test.ts` en verde y `tsc` con exit code `0`.
  - Aserción en código: ningún archivo de `lib/payments/` supera las 250 líneas (`wc -l apps/web/lib/payments/*.ts`).
- **Riesgos y mitigación:**
  - *Riesgo:* Tests existentes de webhooks en `payments.test.ts` que llamaban a `processStripeWebhookEvent` sin `STRIPE_WEBHOOK_SECRET` esperando `{ event: "unverified" }`.
  - *Mitigación:* En `payments.test.ts`, verificar explícitamente el rechazo por defecto cuando falta `STRIPE_WEBHOOK_SECRET` y probar el modo desarrollo solo con `ALLOW_UNVERIFIED_STRIPE_WEBHOOKS="true"`.

---

#### Tarea `T2` — Blindaje de Turnstile, Protección de las 8 Rutas Privadas en `proxy.ts` y Limpieza de Cookie `agendur_business`
- **IDs de auditoría que resuelve:** `URG-02`, `URG-04`, `URG-21`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [turnstile.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/turnstile.ts)
  - `[MODIFY]` [TurnstileWidget.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/security/TurnstileWidget.tsx)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/register/route.ts)
  - `[MODIFY]` [proxy.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/proxy.ts)
  - `[MODIFY]` [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/layout.tsx)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/logout/route.ts)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/callback/route.ts)
  - `[MODIFY]` [negocio-access.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/auth/negocio-access.ts)
  - `[MODIFY]` [auth.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/auth.test.ts)
- **Cambios técnicos exactos:**
  1. En `lib/security/turnstile.ts` y `components/security/TurnstileWidget.tsx` (`URG-02`):
     - En `TurnstileWidget.tsx`, definir localmente `const TURNSTILE_DEV_SITE_KEY = "1x00000000000000000000AA"` y eliminar `import { TURNSTILE_TEST_SITE_KEY } from "@/lib/security/turnstile"` para cortar el acoplamiento cliente→servidor (`REGLAS_BACKEND.md` §5). Usar `TURNSTILE_DEV_SITE_KEY` como fallback **solo** cuando `process.env.NODE_ENV !== "production"`; en producción sin `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`, invocar `onError?.("Configuración anti-spam no disponible")` y renderizar aviso accesible.
     - En `lib/security/turnstile.ts`, eliminar el fallback incondicional `|| TURNSTILE_TEST_SECRET_KEY`. Permitir `TURNSTILE_TEST_SECRET_KEY` **únicamente** cuando `process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test"`. Si `process.env.NODE_ENV === "production"` y falta `process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY`, retornar `{ success: false, error: "Servicio de verificación anti-spam no disponible temporalmente." }`.
     - Añadir `signal: AbortSignal.timeout(5000)` al `fetch` de `siteverify`.
  2. En `apps/web/proxy.ts` y `apps/web/app/(negocio)/layout.tsx` (`URG-04`):
     - En `proxy.ts:69-74`, ampliar `isProtectedRoute` para cubrir los **8 segmentos** de `app/(negocio)/`: `/dashboard`, `/agendas`, `/onboarding`, `/sucursales`, `/personal`, `/configuracion`, `/pagos` y `/reportes`.
     - En `proxy.ts:28`, cerrar el *fail-open*: si `!supabaseUrl || !supabaseKey` y la ruta es `isProtectedRoute`, redirigir de inmediato a `/login?redirectTo=${encodeURIComponent(pathname)}` en lugar de dejar pasar la petición.
     - En `app/(negocio)/layout.tsx`, usar `useAuthMe()` y `useRouter()` para redirigir al cliente a `/login` si `authError` es `ApiClientError` con `status === 401`, evitando además disparar `useSucursales()` / `useServicios()` cuando la ruta sea `/onboarding` o cuando no haya sesión activa.
  3. En `app/api/auth/logout/route.ts`, `app/api/auth/callback/route.ts` y `lib/auth/negocio-access.ts` (`URG-21`):
     - En `logout/route.ts:26-30`, incluir `cookie.name === "agendur_business"` en la condición de borrado y además expirar explícitamente `"agendur_business"` en `response.cookies.set("agendur_business", "", { maxAge: 0, expires: new Date(0), path: "/", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" })`.
     - En `callback/route.ts:25-27`, construir el `NextResponse.redirect(`${origin}${next}`)` en una variable `redirectResponse` y borrar la cookie `"agendur_business"` (`redirectResponse.cookies.set("agendur_business", "", { maxAge: 0, path: "/", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" })`) antes de retornarla. Además, validar `!rawNext.startsWith("/\\")` en línea 16.
     - En `lib/auth/negocio-access.ts:171`, cambiar `const access = selected ? accesses.find(a => a.negocioId === selected) : accesses[0];` a `const access = (selected ? accesses.find(a => a.negocioId === selected) : undefined) ?? accesses[0];` para que una cookie `agendur_business` obsoleta de otra sesión haga fallback seguro al primer negocio accesible del usuario autenticado en vez de bloquear todo el panel con `403 BUSINESS_ACCESS_DENIED`.
  4. En `tests/auth.test.ts`: añadir pruebas verificando que `proxy.ts` redirige a `/login` en `/personal`, `/configuracion`, `/pagos` y `/reportes` sin sesión y cuando faltan variables Supabase, que `logout` y `callback` expiran `agendur_business`, que `verifyTurnstileToken` falla cerrado en `NODE_ENV === "production"` sin secret key, y reemplazar `expect([401, 500])` / `expect([200, 500])` por `expect(401)` y `expect(200)`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/auth.test.ts tests/negocio-access.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail` y `tsc` exit `0`.
  - Aserción en código: `TurnstileWidget.tsx` no importa de `@/lib/security/turnstile` y `app/(negocio)/layout.tsx` se mantiene `<= 100` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* Superar las 100 líneas en `app/(negocio)/layout.tsx` al añadir el guard cliente.
  - *Mitigación:* Mantener la lógica compacta (3 líneas con `useAuthMe` / `useEffect`) verificando con `wc -l apps/web/app/\(negocio\)/layout.tsx` (`<= 100` líneas).

---

#### Tarea `T3` — Desacople de `next/font/google` a Variables CSS Locales, Script `typecheck` y Alineación de Bun `1.4.2` en CI
- **IDs de auditoría que resuelve:** `URG-24`, `URG-33` (y scripts de `URG-07`)
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx)
  - `[MODIFY]` [global-error.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/global-error.tsx)
  - `[MODIFY]` [globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css)
  - `[MODIFY]` [package.json](file:///home/localhostdiluk/Escritorio/Agendur/package.json)
  - `[MODIFY]` [package.json](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/package.json)
  - `[MODIFY]` [turbo.json](file:///home/localhostdiluk/Escritorio/Agendur/turbo.json)
  - `[MODIFY]` [ci.yml](file:///home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml)
- **Cambios técnicos exactos:**
  1. En `apps/web/app/globals.css` (`URG-24`):
     - Dentro de `:root` (líneas 8–82), declarar las 3 variables tipográficas con stacks locales de alta fidelidad y métricas estables (`REGLAS_FRONTEND.md` §6):
       ```css
       --font-bricolage: "Bricolage Grotesque", "Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
       --font-inter: "Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
       --font-space-mono: "Space Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
       ```
  2. En `apps/web/app/layout.tsx` y `apps/web/app/global-error.tsx` (`URG-24`):
     - Eliminar `import { Bricolage_Grotesque, Inter, Space_Mono } from "next/font/google";` y las llamadas `Bricolage_Grotesque(...)`, `Inter(...)` y `Space_Mono(...)`.
     - En `<html ...>`, conservar `className="h-full antialiased scroll-smooth"` (en `layout.tsx`) y `className="h-full antialiased"` (en `global-error.tsx`), ya que `--font-bricolage`, `--font-inter` y `--font-space-mono` quedan definidas globalmente en `:root` de `globals.css` y mapeadas en `@theme inline`.
  3. En `package.json`, `apps/web/package.json`, `turbo.json` y `.github/workflows/ci.yml` (`URG-33`, `URG-07`):
     - En `apps/web/package.json`: añadir `"typecheck": "next typegen && tsc --noEmit"` y `"test:e2e": "playwright test"` en `"scripts"`.
     - En `package.json` (raíz): añadir `"typecheck": "turbo run typecheck --filter=web"` y `"test:e2e": "bun --cwd apps/web run test:e2e"` en `"scripts"`, y actualizar `"packageManager": "bun@1.4.2"`.
     - En `turbo.json`: añadir la tarea `"typecheck": { "outputs": [] }`.
     - En `.github/workflows/ci.yml`: actualizar `bun-version: 1.4.2` y añadir el paso `- run: bun run typecheck` antes de `- run: bun run lint`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun run typecheck && bun run build`
  - Resultado esperado: `bun run typecheck` exit `0` y `bun run build` (`next build` con Turbopack) exit `0` en entorno **100% offline** sin ningún intento de conexión a `fonts.googleapis.com`.
- **Riesgos y mitigación:**
  - *Riesgo:* Algún test de UI podría verificar la presencia de `font-bricolage`, `font-sans` o `font-mono` en el markup.
  - *Mitigación:* Las clases de utilidad de Tailwind (`font-bricolage`, `font-sans`, `font-mono`, `font-[family-name:var(--font-bricolage)]`) usan exactamente los nombres de variables `--font-bricolage`, `--font-inter` y `--font-space-mono`, por lo que el HTML renderizado por los componentes no cambia.

---

#### Tarea `T4` — Ruptura del Ciclo SCC de 42 Archivos (`UnifiedColaborador` y Auto-imports en Hooks) y Corrección de Eliminación de Colaborador
- **IDs de auditoría que resuelve:** `URG-05`, `URG-23`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/types/index.ts)
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/page.tsx)
  - `[MODIFY]` [personal-colaboradores.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/personal-colaboradores.ts)
  - `[MODIFY]` [dashboard-details.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-details.ts)
  - `[MODIFY]` [personal-role.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/personal-role.ts)
  - `[MODIFY]` [use-personal-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-mutations.ts)
  - `[MODIFY]` [use-personal-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-actions.ts)
  - `[MODIFY]` [use-modal-colaborador-edit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-edit.ts)
  - `[MODIFY]` [use-confirm-dialog.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-confirm-dialog.ts)
  - `[MODIFY]` [use-register-brand.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-register-brand.ts)
  - `[MODIFY]` [use-horarios-especiales-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-horarios-especiales-state.ts)
  - `[MODIFY]` [use-modal-colaborador-create.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-create.ts)
  - `[MODIFY]` [use-modal-servicio-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-servicio-form.ts)
  - `[MODIFY]` [use-modal-sucursal-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-sucursal-form.ts)
  - `[MODIFY]` [use-onboarding-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-onboarding-form.ts)
  - `[MODIFY]` [use-reportes-filters.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-reportes-filters.ts)
  - `[MODIFY]` [use-shell-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-actions.ts)
  - `[MODIFY]` [use-sucursales-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-sucursales-mutations.ts)
  - `[MODIFY]` [ModalEditarColaborador.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalEditarColaborador.tsx)
  - `[MODIFY]` [PersonalHorarioRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarioRow.tsx)
  - `[MODIFY]` [PersonalModals.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalModals.tsx)
  - `[MODIFY]` [PersonalColaboradorActions.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalColaboradorActions.tsx)
  - `[MODIFY]` [PersonalColaboradorCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalColaboradorCard.tsx)
  - `[MODIFY]` [PersonalHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarios.tsx)
  - `[MODIFY]` [PersonalDirectorio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalDirectorio.tsx)
  - `[MODIFY]` [PersonalColaboradorRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalColaboradorRow.tsx)
- **Cambios técnicos exactos:**
  1. **Corrección de `handleEliminarColaborador` (`URG-05`):**
     - En `apps/web/lib/hooks/use-personal-mutations.ts:72-78`, reemplazar el bloque `catch (err: unknown)` que eliminaba falsamente al colaborador y llamaba `notify.success(...)` por:
       ```ts
       } catch (err: unknown) {
         const msg = err instanceof Error ? err.message : "No se pudo eliminar al colaborador.";
         notify.error("No se pudo eliminar", msg);
       }
       ```
       (Esto además elimina el warning de ESLint `'err' is defined but never used` en `use-personal-mutations.ts:72`).
  2. **Extracción de `UnifiedColaborador` a `lib/types/index.ts` (`URG-23.1`):**
     - Definir `export interface UnifiedColaborador extends Profesional { serviciosIds: string[]; rol?: string; hora_inicio?: string; hora_fin?: string; dias_laborables?: number[]; horarios?: Array<{ dia_semana: number; hora_inicio: string; hora_fin: string }>; }` en `apps/web/lib/types/index.ts`.
     - En `apps/web/app/(negocio)/personal/page.tsx`, cambiar `export type { UnifiedColaborador } from "./PersonalView"` a `export type { UnifiedColaborador } from "@/lib/types"`.
     - Actualizar los **12 archivos** (`personal-colaboradores.ts`, `use-personal-mutations.ts`, `use-personal-actions.ts`, `use-modal-colaborador-edit.ts`, `ModalEditarColaborador.tsx`, `PersonalHorarioRow.tsx`, `PersonalModals.tsx`, `PersonalColaboradorActions.tsx`, `PersonalColaboradorCard.tsx`, `PersonalHorarios.tsx`, `PersonalDirectorio.tsx`, `PersonalColaboradorRow.tsx`) para importar `type { UnifiedColaborador } from "@/lib/types"` en lugar de `@/app/(negocio)/personal/page`.
  3. **Eliminación de auto-imports del barrel `@/lib/hooks` dentro de `lib/hooks/` e inversiones de capa (`URG-23.2`):**
     - En cada uno de los hooks listados arriba, reemplazar `from "@/lib/hooks"` por imports relativos directos al módulo vecino (`./use-negocio-mutations`, `./use-negocio-queries`, `./use-negocio-horarios`, `./use-confirm-dialog`, `./use-auth-me`).
     - En `use-personal-actions.ts:3`, importar `type { ColaboradorCreadoPayload } from "@/lib/utils/modal-colaborador-constants"` en lugar de `@/components/negocio`.
     - En `lib/utils/personal-colaboradores.ts:2`, tipar `profesionalesData?: { profesionales?: Profesional[] }` y `catalogoData?: { data?: { profesionales?: Profesional[] } }` usando `Profesional` de `@/lib/types` en lugar de `ReturnType<typeof useProfesionales>` de `@/lib/hooks`.
     - En `lib/utils/dashboard-details.ts:1`, mover `AuthMeResponse` a `lib/types/index.ts` (o re-exportarlo desde `use-auth-me.ts`) e importarlo desde `@/lib/types`.
     - En `lib/utils/personal-role.ts:1`, definir `type RoleBadgeVariant = "grape" | "neutral" | "info"` compatible con `BadgeVariant` o mover `BadgeVariant` a `lib/types/index.ts` para no importar `@/components/ui/Badge` desde `lib/utils/`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && grep -rn "@/app/(negocio)/personal/page" apps/web/lib apps/web/components ; cd apps/web && bunx tsc --noEmit && bun run lint`
  - Resultado esperado: `0` ocurrencias de `@/app/(negocio)/personal/page` en `lib/` y `components/`; `0` warnings de ESLint en `use-personal-mutations.ts`; `tsc` exit `0`.
- **Riesgos y mitigación:**
  - *Riesgo:* Algún test podría importar `UnifiedColaborador` desde `@/app/(negocio)/personal/page`.
  - *Mitigación:* `personal/page.tsx` mantiene `export type { UnifiedColaborador } from "@/lib/types"`, garantizando compatibilidad hacia atrás sin ciclo.

---

#### Tarea `T5` — Eliminación de `/cards`, Renombre `(beneificios)` → `(beneficios)` y Limpieza de Contaminación Global `mock.module` en Tests
- **IDs de auditoría que resuelve:** `URG-22`, `URG-25`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[DELETE]` [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(beneificios)/cards/layout.tsx)
  - `[DELETE]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(beneificios)/cards/page.tsx)
  - `[DELETE]` [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(beneificios)/layout.tsx)
  - `[DELETE]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(beneificios)/beneficios/page.tsx)
  - `[NEW]` `apps/web/app/(beneficios)/layout.tsx`
  - `[NEW]` `apps/web/app/(beneficios)/beneficios/page.tsx`
  - `[MODIFY]` [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/beneficios/index.ts)
  - `[MODIFY]` [processing-overlay.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/processing-overlay.test.tsx)
  - `[MODIFY]` [errors.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/errors.test.tsx)
  - `[MODIFY]` [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx)
  - `[MODIFY]` [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts)
  - `[MODIFY]` [onboarding-ui.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/onboarding-ui.test.tsx)
  - `[MODIFY]` [extended-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/extended-views.test.tsx)
  - `[MODIFY]` [query-infrastructure.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/query-infrastructure.test.ts)
  - `[MODIFY]` [shell.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell.test.ts)
  - `[MODIFY]` [shell-navigation.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell-navigation.test.tsx)
- **Cambios técnicos exactos:**
  1. **Eliminación de `/cards` y renombre a `app/(beneficios)/` (`URG-22`):**
     - Eliminar `apps/web/app/(beneificios)/cards/layout.tsx`, `apps/web/app/(beneificios)/cards/page.tsx`, `apps/web/app/(beneificios)/layout.tsx` y `apps/web/app/(beneificios)/beneficios/page.tsx`.
     - Crear `apps/web/app/(beneficios)/layout.tsx` y `apps/web/app/(beneficios)/beneficios/page.tsx` con el mismo contenido funcional pero sin los comentarios borrador `// archivo de cards como referencia base de dj, mañana le continuo`.
     - En `apps/web/components/beneficios/index.ts`, eliminar las líneas 1–3 (`//DJ say:...`) dejando únicamente los 5 re-exports puros.
  2. **Limpieza de contaminación global `mock.module` en `bun:test` (`URG-25`):**
     - En `apps/web/tests/processing-overlay.test.tsx:6-8` y `apps/web/tests/errors.test.tsx:6-8`, completar el mock de `@sentry/nextjs` con `{ captureException: mock(), captureMessage: mock(), init: mock() }` para que nunca deje `Sentry.captureMessage` como `undefined` en el proceso global de Bun cuando `tests/realtime.test.ts` se ejecute después.
     - En los 7 archivos de test que mockean `"next/navigation"` (`dashboard-views.test.tsx`, `landing.test.ts`, `onboarding-ui.test.tsx`, `extended-views.test.tsx`, `query-infrastructure.test.ts`, `shell.test.ts`, `shell-navigation.test.tsx`), unificar la forma del mock para que todos exporten `usePathname`, `useSearchParams: () => new URLSearchParams()`, y `useRouter: () => ({ push: mock(), replace: mock(), prefetch: mock(), back: mock(), forward: mock(), refresh: mock() })`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts && bun test tests/errors.test.tsx tests/realtime.test.ts`
  - Resultado esperado: Exit code `0` (`21 pass, 0 fail`), sin `TypeError: Sentry.captureMessage is not a function`, y `ls apps/web/app/(beneificios)` no debe existir.
- **Riesgos y mitigación:**
  - *Riesgo:* Cache de tipos `.next/types/` referenciando `(beneificios)/cards`.
  - *Mitigación:* Ejecutar `bunx next typegen` tras eliminar `(beneificios)` para regenerar `.next/types/` limpio.

---

### Lote 2 — Desbloqueo Backend y Vistas Operativas Core

---

#### Tarea `T6` — Desbloqueo Backend de Horarios Semanales (`INC-03`), Atomicidad/RBAC de Profesionales y Personal, Bajas Seguras (`23503 -> 409`) y Eliminación de Escaneo `listUsers`
- **IDs de auditoría que resuelve:** `INC-03` (backend), `URG-09`, `URG-18`, `URG-27`, `URG-29`
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts)
  - `[MODIFY]` [crear-profesional.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/crear-profesional.ts)
  - `[MODIFY]` [actualizar-profesional.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/actualizar-profesional.ts)
  - `[MODIFY]` [asignar-servicios.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/asignar-servicios.ts)
  - `[MODIFY]` [eliminar-profesional.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/eliminar-profesional.ts)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/profesionales/route.ts)
  - `[MODIFY]` [catalogo.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/servicios/catalogo.ts)
  - `[MODIFY]` [directorio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/personal/directorio.ts)
  - `[MODIFY]` [agregar-personal.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/personal/agregar-personal.ts)
  - `[MODIFY]` [actualizar-personal.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/personal/actualizar-personal.ts)
  - `[MODIFY]` [registrar-cuenta.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/auth/registrar-cuenta.ts)
  - `[MODIFY]` [profesionales-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/profesionales-api.test.ts)
  - `[MODIFY]` [personal-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal-api.test.ts)
  - `[MODIFY]` [operaciones-bajas.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/operaciones-bajas.test.ts)
- **Cambios técnicos exactos:**
  1. **Desbloqueo de `INC-03` en `lib/backend/sucursales/servicio.ts` y `lib/backend/profesionales/crear-profesional.ts`:**
     - En `lib/backend/sucursales/servicio.ts`, retirar la función muerta `getSucursalesByNegocio` (líneas 13–63, `0` consumidores en producción ni tests, documentado en `OPI-04`/`MEJ-03`) para dejar `servicio.ts` por debajo de 210 líneas (`<= 250`).
     - En `createSucursal` (`servicio.ts`), inmediatamente después de insertar `nuevaSucursal`, verificar si `horarios_sucursal` tiene filas para `nuevaSucursal.id`; si no tiene (o siempre al crear sucursal nueva), insertar el horario semanal por defecto de lunes a sábado (`dia_semana` `1` a `6`, `hora_apertura: "09:00"`, `hora_cierre: "18:00"`, `es_laborable: true`) en `horarios_sucursal` (si falla la inserción del horario, eliminar la sucursal recién creada y lanzar error). Así ninguna sucursal creada desde Onboarding o desde `/sucursales` carecerá de horario base ni disparará `BRANCH_SCHEDULE_REQUIRED`.
     - En `lib/backend/profesionales/crear-profesional.ts`, guardar el resultado de `const parsedHorarios = horarios !== undefined ? parseProfessionalSchedule(horarios) : null;`. Tras insertar `nuevoProfesional` (donde el trigger SQL inicializa con el horario de sucursal), si `parsedHorarios && parsedHorarios.length > 0`, invocar `adminClient.rpc("replace_professional_schedule", { p_profesional_id: nuevoProfesional.id, p_horarios: parsedHorarios })` (o reemplazar en `horarios_profesional`) para que el horario elegido en `ModalNuevoColaborador` se persista realmente.
  2. **Atomicidad y compensación en profesionales y personal (`URG-09`):**
     - En `crear-profesional.ts`: si falla `profesional_servicios.insert` o `replace_professional_schedule`, ejecutar `await adminClient.from("profesionales").delete().eq("id", nuevoProfesional.id)` y lanzar el error (eliminando el `console.error` que devolvía `201` con servicios no guardados).
     - En `asignar-servicios.ts`: validar que todos los IDs de `serviciosIds` sean UUIDs válidos y que `(serviciosNegocio || []).length === uniqueIncomingIds.length` (si algún ID no pertenece al negocio, lanzar error con `status = 400`). Antes de borrar en `profesional_servicios`, leer las asignaciones previas; si falla el `insert` de las nuevas, reinsertar las previas antes de lanzar el error.
     - En `actualizar-profesional.ts`: validar formato y pertenencia de `serviciosIds` ANTES de actualizar la fila en `profesionales`, y traducir `updateError.code === "23503"` (`409 STAFF_HISTORY_SCOPE_LOCKED`) y `updateError.code === "23505"` (`409 STAFF_ALREADY_EXISTS`) a respuestas `409` con `apiError`.
     - En `agregar-personal.ts:132-139`: comprobar el `{ error: cleanupError }` del `.delete()` compensatorio de `profesionales` y adjuntarlo al contexto si falla.
  3. **RBAC `staff:write` y validación de `avatar_url`/`email`/`serviciosIds` (`URG-18`):**
     - En `app/api/negocio/profesionales/route.ts`: cambiar `getAuthenticatedNegocio("branches:write")` en `POST`, `PATCH` y `DELETE` por `getAuthenticatedNegocio("staff:write")`, alineándolo con `ROLE_CAPABILITIES` (`negocio-access.ts:29-51`) y con `/api/negocio/personal`.
     - En `crear-profesional.ts` y `actualizar-profesional.ts`: validar que `email` (cuando no sea `null`) cumpla `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` y `<= 254` chars (`400`), y que `avatar_url` (cuando no sea `null`) tenga longitud `<= 500` y comience con `https://` o `/` (`400`, igual que `configuracion.ts:102-110`).
  4. **Protección de bajas físicas ante `23503` y sede matriz (`URG-27`):**
     - En `eliminarSucursal` (`lib/backend/sucursales/servicio.ts`): si `sucursal.es_matriz` es `true`, retornar `apiError("No puedes eliminar la sucursal matriz del negocio.", undefined, { status: 409, code: "CANNOT_DELETE_MAIN_BRANCH" })`. Si `delError?.code === "23503"`, retornar `apiError("No se puede eliminar la sucursal porque tiene citas o personal asociado.", undefined, { status: 409, code: "BRANCH_IN_USE" })`.
     - En `eliminarProfesional` (`lib/backend/profesionales/eliminar-profesional.ts`) y `eliminarServicio` (`lib/backend/servicios/catalogo.ts`): si `deleteError?.code === "23503"` / `delError?.code === "23503"`, retornar `apiError(..., undefined, { status: 409, code: "RESOURCE_IN_USE" })` en lugar de lanzar `500`.
  5. **Eliminación de escaneo lineal de 100k usuarios y N+1 en `lib/backend/personal/` (`URG-29`):**
     - En `lib/backend/personal/directorio.ts`: limitar `findAuthUserByEmail` a buscar primero en `perfiles_usuario` o acotar `listUsers` a máximo 1 página (`perPage: 1000`, o filtro directo) sin bucle de 100 páginas, y en `consultarPersonal` evitar fallar todo el endpoint si un `getUserById` individual falla, usando el email ya disponible o concurrencia acotada.
     - En `agregar-personal.ts` y `actualizar-personal.ts`: exigir que el usuario a vincular tenga perfil registrado en `perfiles_usuario` y devolver un mensaje uniforme `409 USER_NOT_ELIGIBLE` (`"No fue posible vincular la cuenta indicada. Verifica que el colaborador ya tenga una cuenta activa en Agendur."`) para reducir enumeración.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/profesionales-api.test.ts tests/personal-api.test.ts tests/operaciones-bajas.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, y `wc -l apps/web/lib/backend/sucursales/servicio.ts` `<= 250` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* En `profesionales-api.test.ts` o `operaciones-bajas.test.ts`, algún mock de `requireNegocioAccess` o `MockQueryBuilder` podría simular rol `manager` esperando `200` en `POST /api/negocio/profesionales`, o no tener registrada la tabla `horarios_sucursal` al crear sucursal.
  - *Mitigación:* Verificar los mocks en `profesionales-api.test.ts` y `operaciones-bajas.test.ts`, asegurando que `owner` tenga `staff:write` y `manager` reciba `403`, y eliminar la variable sin usar en `profesionales-api.test.ts:105` (warning de ESLint).

---

#### Tarea `T7` — Endurecimiento de Rate Limiting (IP/Redis/Rutas Públicas) y Disponibilidad/Catálogo Público sin Falsos Slots ni Errores DB Ocultos
- **IDs de auditoría que resuelve:** `URG-17`, `URG-20` (y soporte backend para `URG-06`)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [rate-limit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/rate-limit.ts)
  - `[MODIFY]` [disponibilidad.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/disponibilidad.ts)
  - `[MODIFY]` [crear-reserva.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/crear-reserva.ts)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/disponibilidad/route.ts)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/catalogo/route.ts)
  - `[MODIFY]` [consultar-profesionales.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/profesionales/consultar-profesionales.ts)
  - `[MODIFY]` [security.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/security.test.ts)
  - `[MODIFY]` [disponibilidad.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/disponibilidad.test.ts)
- **Cambios técnicos exactos:**
  1. **Rate Limiting seguro (`URG-17`):**
     - En `lib/security/rate-limit.ts`:
       - En `getClientIp(request)`: confiar en `cf-connecting-ip` solo si `process.env.TRUST_CF_HEADERS === "true"`, y en `x-forwarded-for` tomar el último hop confiable (o el primero validado con formato IP legítimo sin permitir inyección de strings arbitrarios), normalizando a max 64 caracteres.
       - Añadir opción opcional `identifier?: string` en `RateLimitOptions`: cuando se pase `identifier` (o cuando `keyPrefix` ya incluya un ID de recurso como `negocio:checkout:${negocio.id}`), usar ese identificador sin concatenar `:${ip}` (o combinar usuario+negocio) para que un usuario autenticado no evada el límite de checkout rotando IP.
       - En el pipeline Upstash Redis: no insertar con `ZADD` cuando la ventana ya alcanzó `limit` (o eliminar el elemento recién insertado si `currentCount >= limit` en el resultado del pipeline) para que los intentos bloqueados con `429` no extiendan indefinidamente el bloqueo del usuario legítimo.
     - En `app/api/cliente/catalogo/route.ts` y `app/api/cliente/disponibilidad/route.ts`: aplicar `checkRateLimit` (cuando `process.env.NODE_ENV !== "test"`) con `limit: 60, windowMs: 60 * 1000` (`keyPrefix: "cliente:catalogo"` y `"cliente:disponibilidad"`), devolviendo HTTP `429` con `Retry-After` si se excede.
  2. **Disponibilidad pública M:N, validación UUID y propagación de errores DB (`URG-20` y soporte `URG-06`):**
     - En `lib/backend/reservas/disponibilidad.ts`:
       - Eliminar el fallback de las líneas 123–134 que devolvía todos los profesionales activos de la sucursal cuando `profesional_servicios` estaba vacío (ya que `crearReservaCita` y `create_booking_transactional` exigen relación en `profesional_servicios` y fallaban con `400 INVALID_BOOKING_SELECTION`). Si `rels` está vacío, retornar `[]`.
       - Filtrar `servicios` por `.eq("negocio_id", negocioIdDeSucursal)` en la consulta de la línea 77–81 para garantizar que el servicio pertenece al mismo negocio que la sucursal.
       - Si `sucError`, `servError`, `profError`, `relError` o `relsError` ocurren (errores reales de PostgREST distintos de fila no encontrada), **lanzar el error** (`throw sucError`, etc.) en lugar de retornar `[]`.
       - Añadir función o mapa exportado `obtenerDisponibilidadDetallada(params)` (que `obtenerDisponibilidad` delega devolviendo `horarios`) que retorne `{ horarios: string[]; disponiblesPorHora: Record<string, string[]> }` mapeando cada franja `"HH:MM"` a los IDs de profesionales libres en esa franja.
     - En `app/api/cliente/disponibilidad/route.ts`:
       - Validar con regex `UUID` los parámetros `sucursalId`, `servicioId` y (si viene) `profesionalId`; si alguno no es UUID válido, responder `400 INVALID_PARAMS` antes de tocar Postgres (`22P02`).
       - Devolver en el JSON `{ sucursalId, servicioId, fecha, profesionalId: profesionalId || null, horarios, disponiblesPorHora }` (manteniendo `horarios: string[]` intacto y añadiendo `disponiblesPorHora` para que el cliente o `crearReservaCita` sepa qué profesional está libre en cada hora).
     - En `app/api/cliente/catalogo/route.ts`: validar longitud de `slug` (`<= 120`) y comprobar `.error` en las consultas de `negocios` (`negErr`), `sucursales`, `servicios`, `profesionales` y `profesional_servicios`; si hay error de BD, lanzarlo al `catch` (`500`) en vez de devolver arreglos vacíos o `404` falso.
     - En `lib/backend/profesionales/consultar-profesionales.ts:5-11`: si `error` existe en `getNegocioSucursalesIds`, hacer `throw error` en lugar de `return []`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/security.test.ts tests/disponibilidad.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail` y `tsc` exit `0`.
- **Riesgos y mitigación:**
  - *Riesgo:* Pruebas en `disponibilidad.test.ts` que pasen IDs cortos de fixture (ej. `"suc-1"`, `"serv-1"`) al handler `GET /api/cliente/disponibilidad` o a `obtenerDisponibilidad`.
  - *Mitigación:* Revisar los IDs usados en `disponibilidad.test.ts`; en `disponibilidad/route.ts` rechazar sintaxis inválida o caracteres no permitidos garantizando compatibilidad con los fixtures de `disponibilidad.test.ts` y bloqueando errores `22P02`.

---

#### Tarea `T8` — Endpoint Autenticado `POST /api/negocio/upload` para Storage con Cookies `httpOnly` y Detección de Sesión en `app/not-found.tsx`
- **IDs de auditoría que resuelve:** `URG-08`
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[NEW]` `apps/web/app/api/negocio/upload/route.ts`
  - `[MODIFY]` [ImageUploadButton.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/ImageUploadButton.tsx)
  - `[MODIFY]` [not-found.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/not-found.tsx)
  - `[MODIFY]` [image-upload.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/image-upload.test.ts)
- **Cambios técnicos exactos:**
  1. **Crear `apps/web/app/api/negocio/upload/route.ts` (`<= 120` líneas):**
     - Aceptar `POST` con `multipart/form-data` (`file`, `bucket`, `path`).
     - Validar `bucket`:
       - Si `bucket === "logos-negocios"`: exigir `requireNegocioAccess("config:write")` y validar que el primer segmento de `path` (`path.split("/")[0]`) coincida exactamente con `access.negocioId` y no contenga `..`.
       - Si `bucket === "avatars-profesionales"`: exigir `requireNegocioAccess("staff:write")` y validar que el primer segmento de `path` (`sucursalId`) pertenezca a `access.negocioId` en la tabla `sucursales` y no contenga `..`.
       - En cualquier otro caso, retornar `400 INVALID_BUCKET`.
     - Validar archivo en servidor: `file instanceof File`, `["image/jpeg", "image/png", "image/webp"].includes(file.type)` y `file.size > 0 && file.size <= 5 * 1024 * 1024` (5 MB). Además verificar los *magic bytes* del buffer (`PNG`: `89 50 4E 47`, `JPEG`: `FF D8 FF`, `WEBP`: `RIFF....WEBP`) para impedir que se suba HTML o SVG renombrado (`URG-28` defensa en profundidad).
     - Subir mediante `createAdminClient().storage.from(bucket).upload(path, buffer, { contentType: file.type, upsert: true })` y retornar `apiSuccess({ publicUrl })`.
  2. **Actualizar `apps/web/components/negocio/ImageUploadButton.tsx`:**
     - Eliminar `import { createClient } from "@/lib/supabase/client";` (que enviaba peticiones como `anon` porque las cookies `sb-*` son `httpOnly: true`).
     - En `upload(file)`, construir un `FormData` con `file`, `bucket` y `path` y enviarlo a `POST /api/negocio/upload` (`credentials: "same-origin"`). Si la respuesta no es `ok`, lanzar `new Error(payload.error || "No se pudo cargar la imagen")`; si es `ok`, llamar `onUploaded(payload.publicUrl)`.
  3. **Actualizar `apps/web/app/not-found.tsx`:**
     - Eliminar `import { createClient } from "@/lib/supabase/client";`.
     - En el `useEffect`, consultar `fetch("/api/auth/me", { credentials: "same-origin" })`: si `res.ok`, parsear JSON y si `data?.user?.id` existe, llamar `setHasSession(true)`.
  4. **Actualizar `apps/web/tests/image-upload.test.ts`:**
     - Añadir pruebas unitarias para `POST /api/negocio/upload` verificando rechazo `401`/`403`, rechazo de MIME/tamaño/magic bytes inválidos (`image/svg+xml`), rechazo de cross-tenant path (`negocioId` ajeno), y subida exitosa `200` devolviendo `publicUrl`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/image-upload.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail` y `tsc` exit `0`.
  - Aserción en código: ni `ImageUploadButton.tsx` ni `app/not-found.tsx` importan `@/lib/supabase/client`.
- **Riesgos y mitigación:**
  - *Riesgo:* Magic bytes en archivos mock de test que solo contengan `"fake-bytes"`.
  - *Mitigación:* En `image-upload.test.ts`, usar cabeceras binarias reales de 12 bytes para PNG/JPEG/WebP en los `File` de prueba.

---

#### Tarea `T9` — Reparación End-to-End de Notas Internas, Máquina de Estados de Citas en `/agendas` y Validación de Fechas en Horarios Especiales
- **IDs de auditoría que resuelve:** `URG-10` (Backend + Frontend), `URG-19` (TypeScript)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts)
  - `[MODIFY]` [use-cita-drawer-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-drawer-state.ts)
  - `[MODIFY]` [use-agenda-ui.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-agenda-ui.ts)
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/agendas/page.tsx)
  - `[MODIFY]` [CitaDetailDrawer.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/CitaDetailDrawer.tsx)
  - `[MODIFY]` [CitaDetailTicketSection.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/CitaDetailTicketSection.tsx)
  - `[MODIFY]` [special.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/schedules/special.ts)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/horarios-especiales/route.ts)
  - `[MODIFY]` [citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts)
  - `[MODIFY]` [cita-detail-drawer.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/cita-detail-drawer.test.tsx)
  - `[MODIFY]` [horarios-especiales.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/horarios-especiales.test.ts)
- **Cambios técnicos exactos:**
  1. **En `apps/web/lib/backend/reservas/citas-negocio.ts` (`URG-10`):**
     - En `consultarCitasNegocio`: usar `isCalendarDate(fechaInicio)` e `isCalendarDate(fechaFin)` de `@/lib/utils/business-date` en lugar de solo regex `/^\d{4}-\d{2}-\d{2}$/`, para rechazar fechas imposibles como `2026-02-31` con `400 INVALID_DATE_FORMAT` antes de que Postgres arroje `500`.
     - En `actualizarEstadoCitaNegocio`:
       - Aceptar `nuevoEstado` (opcional si viene `notas` / `notas_internas`) y `notas` / `notas_internas` (string de hasta 2000 caracteres o `null`). Exigir que venga al menos `nuevoEstado` o `notas !== undefined`.
       - Consultar `select("id, estado")` de la cita existente.
       - Si se envía `nuevoEstado`, validar la máquina de transiciones permitidas:
         - Desde `"pendiente_pago"` → `"confirmada"` | `"cancelada"`
         - Desde `"confirmada"` → `"completada"` | `"cancelada"` | `"no_asistio"`
         - Desde `"completada"`, `"cancelada"` o `"no_asistio"` (estados terminales) → rechazar cualquier cambio de estado con `409 INVALID_STATE_TRANSITION` (`"No se puede cambiar el estado de una cita finalizada o cancelada."`).
       - Construir el objeto de actualización incluyendo `...(nuevoEstado ? { estado: nuevoEstado } : {})` y `...(notasTexto !== undefined ? { notas_internas: notasTexto } : {})`.
       - Si `updateError?.code === "23P01"`, retornar `apiError("El horario de esta cita entra en conflicto con otra reservación activa.", undefined, { status: 409, code: "SLOT_UNAVAILABLE" })`.
  2. **En `use-cita-drawer-state.ts`, `CitaDetailDrawer.tsx`, `CitaDetailTicketSection.tsx`, `use-agenda-ui.ts` y `agendas/page.tsx` (`URG-10`):**
     - En `use-cita-drawer-state.ts`:
       - Reemplazar `from "@/lib/hooks"` por imports relativos `./use-negocio-citas` y `./use-confirm-dialog`.
       - Inicializar `setNotas(cita.notas_internas ?? "")` (en vez de `cita.notas_cliente ?? ""`).
       - Al resolver `updateCitaMutation.mutateAsync(...)` tanto en `handleGuardarNotas` como en `handleUpdateEstado`, capturar `{ cita: updatedCita }` y llamar `setActiveCita(updatedCita)` y `onCitaUpdated?.(updatedCita)`, usando `const currentCita = activeCita ?? cita;` (y sincronizando `activeCita` cuando cambie `cita?.id` o `cita?.estado` o `cita?.notas_internas`) para que el drawer refleje de inmediato el nuevo estado y las notas guardadas sin quedar congelado en la instantánea anterior.
     - En `CitaDetailDrawer.tsx`:
       - Mostrar `"Confirmar cita"` únicamente cuando `currentCita.estado === "pendiente_pago"`.
       - Cuando `currentCita.estado === "confirmada"`, mostrar `"Marcar completada"` y un botón secundario `"Marcar no asistió"` (`handleUpdateEstado("no_asistio", view.folio)`).
       - Mostrar `"Cancelar cita"` solo cuando `currentCita.estado === "pendiente_pago" || currentCita.estado === "confirmada"` (ocultando botones de mutación de estado cuando la cita ya está en `"completada"`, `"cancelada"` o `"no_asistio"`).
     - En `use-agenda-ui.ts` y `agendas/page.tsx`: cuando `negocioTz` cambie de `undefined` a la zona horaria real del negocio y el usuario no haya navegado manualmente a otra fecha, sincronizar `selectedDate` con `todayStr`, y actualizar `ui.selectedCita` cuando `onCitaUpdated` devuelva la cita actualizada.
  3. **En `lib/schedules/special.ts` y `app/api/negocio/horarios-especiales/route.ts` (`URG-19` TS):**
     - En `lib/schedules/special.ts:16-19`, reemplazar `validDate` por:
       ```ts
       export function validDate(value: unknown): value is string {
         if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
         const ms = Date.parse(`${value}T00:00:00Z`);
         return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
       }
       ```
       evitando que `new Date("2026-99-99T00:00:00Z").toISOString()` lance `RangeError` (`500`).
     - En `app/api/negocio/horarios-especiales/route.ts:43-54` (`queryInput`): si el query param `fecha` fue proporcionado (`fecha !== null`) pero `!validDate(fecha)`, retornar `null` en `queryInput` para que `GET` responda `400 Parámetros de horario inválidos.` en lugar de convertir `fecha` inválida en `null` y devolver todas las excepciones.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/citas-api.test.ts tests/cita-detail-drawer.test.tsx tests/horarios-especiales.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail` y `tsc` exit `0`.
- **Riesgos y mitigación:**
  - *Riesgo:* Límite de 150 líneas en `CitaDetailDrawer.tsx` (actualmente 133 líneas).
  - *Mitigación:* Extraer o compactar el pie de botones de estado en `CitaDetailDrawer.tsx` para mantenerlo estrictamente `<= 145` líneas (`wc -l`).

---

#### Tarea `T10` — Campos `"Próximamente"` en `/configuracion`, Separación de Plantillas, Visibilidad de `"Guardar cambios"`, Limpieza de Fila Ficticia en Usuarios y Badge Real en Suscripción
- **IDs de auditoría que resuelve:** `URG-11`, `URG-30` (parcial en `ConfiguracionForm`), `URG-32` (parcial en `ConfiguracionTabUsuarios` y `ConfiguracionTabSuscripcion`)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [use-configuracion-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-form.ts)
  - `[MODIFY]` [ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx)
  - `[MODIFY]` [ConfiguracionHeader.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionHeader.tsx)
  - `[MODIFY]` [ConfiguracionTabHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx)
  - `[MODIFY]` [ConfiguracionTabRecordatorios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabRecordatorios.tsx)
  - `[MODIFY]` [ConfiguracionTabUsuarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx)
  - `[MODIFY]` [ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx)
  - `[MODIFY]` [configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx)
- **Cambios técnicos exactos:**
  1. **Deshabilitar con badge `"Próximamente"` los 4 campos sin soporte en BD (`URG-11.1`):**
     - En `ConfiguracionTabHorarios.tsx:100-147`: añadir `<PendingBadge label="Próximamente" tooltip="Configuración de ventana de anticipación próximamente disponible" />` junto al título `"Ventana de Anticipación para Reservas"`, y agregar `disabled` + `opacity-60 cursor-not-allowed` a los `<select>` de `anticipacionMinima` y `anticipacionMaxima`.
     - En `ConfiguracionTabRecordatorios.tsx`: reemplazar `<PendingBadge label="Beta" ... />` por `<PendingBadge label="Próximamente" tooltip="Personalización y envío automatizado próximamente disponible" />`, y agregar `disabled` + `opacity-60 cursor-not-allowed` al `<textarea id="templateText">` y a los botones de inserción de variables dinámicas, manteniendo activos los selectores de canal (`WhatsApp`/`SMS`) y momento de envío (`recordatorio`/`confirmacion`/`cancelacion`) para previsualizar cada plantilla.
  2. **Separar el estado de las plantillas por canal y tipo (`URG-11.2`):**
     - En `use-configuracion-form.ts`: cambiar el import `from "@/lib/hooks"` a `from "./use-negocio-mutations"`. Almacenar un mapa de plantillas por canal y tipo (`plantillasPorTipo`) inicializado con textos para `recordatorio`, `confirmacion` y `cancelacion` en `whatsapp` y `sms`, de modo que cambiar `tipoPlantilla` no mezcle ni sobrescriba el texto entre los 3 tipos, conservando las props `plantillaWhatsApp` y `plantillaSMS` apuntando al `tipoPlantilla` activo para compatibilidad.
  3. **Ocultar `"Guardar cambios"` en `"Usuarios y roles"` y `"Plan y facturación"` y añadir `enabled` guards (`URG-11.3`, `URG-30.4`):**
     - En `ConfiguracionHeader.tsx`: aceptar prop opcional `showSave?: boolean` (por defecto `true`) y renderizar el botón `"Guardar cambios"` solo cuando `showSave !== false`.
     - En `ConfiguracionForm.tsx`:
       - Calcular `const isEditableTab = form.activeTab === "perfil" || form.activeTab === "politicas" || form.activeTab === "plantillas";` (ocultando el botón `"Guardar cambios"` del header y del footer cuando `form.activeTab === "usuarios"` o `form.activeTab === "suscripcion"`).
       - Pasar `Boolean(authData?.access?.capabilities.includes("billing:read"))` a `useSuscripcion(...)` y `Boolean(authData?.access?.capabilities.includes("staff:read"))` a `useProfesionales(...)` (si acepta `enabled`, o usar su opción) para evitar peticiones `403` innecesarias.
  4. **Eliminar fila inventada en `ConfiguracionTabUsuarios` y mostrar badge real en `ConfiguracionTabSuscripcion` (`URG-32`):**
     - En `ConfiguracionTabUsuarios.tsx:103-121`: eliminar la fila ficticia `"Gerente de Operaciones / gerencia@negocio.com / Matriz Centro"`. Cuando `(!profesionales || profesionales.length === 0)`, renderizar una fila informativa limpia (`colSpan={5}`): `"Aún no hay especialistas adicionales registrados en el equipo."`.
     - En `ConfiguracionTabSuscripcion.tsx`: aceptar prop opcional `estadoSuscripcion?: string` (pasada desde `ConfiguracionForm` como `suscripcion?.estado`) y mapearla a etiqueta y variante en español: `"active"` → `"Activo"` (`success`), `"trialing"` → `"Periodo de prueba"` (`info` o `success`), `"past_due"` → `"Pago vencido"` (`warning`), `"paused"` → `"En pausa"` (`warning`), `"canceled"` → `"Cancelado"` (`neutral`).
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/configuracion.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, y todos los archivos modificados dentro del límite de 150 líneas (100 para el hook).
- **Riesgos y mitigación:**
  - *Riesgo:* Alguna prueba en `configuracion.test.tsx` o `extended-views.test.tsx` que busque `"Gerente de Operaciones"` o `"Beta"`.
  - *Mitigación:* Actualizar `configuracion.test.tsx` para verificar que no aparece `"Gerente de Operaciones"`, que los 4 campos llevan `"Próximamente"` + `disabled`, y que `"Guardar cambios"` se oculta en las pestañas `"usuarios"` y `"suscripcion"`.

---

#### Tarea `T11` — KPIs Reales sin Piso Ficticio, Resolución de Nombres de Sucursal/Servicio y Traducción de Estado de Suscripción en `/dashboard`
- **IDs de auditoría que resuelve:** `URG-12`, `URG-13`, `URG-32` (parcial en `DashboardSubscriptionCard`)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [dashboard-metrics.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-metrics.ts)
  - `[MODIFY]` [dashboard-series.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-series.ts)
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx)
  - `[MODIFY]` [DashboardCitas.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitas.tsx)
  - `[MODIFY]` [DashboardCitasViews.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitasViews.tsx)
  - `[MODIFY]` [DashboardCitaRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitaRow.tsx)
  - `[MODIFY]` [DashboardCitaCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitaCard.tsx)
  - `[MODIFY]` [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx)
- **Cambios técnicos exactos:**
  1. **KPIs reales y zona horaria del negocio en `/dashboard` (`URG-12`):**
     - En `lib/utils/dashboard-metrics.ts`:
       - Aceptar `hoy?: string | null` (formato `YYYY-MM-DD` de `getBusinessToday(negocio?.zona_horaria)`) en `getDashboardIncomeMetrics(citas, ingresosConfirmados, hoy)`. Obtener `currentMonthPrefix` y `prevMonthPrefix` a partir de `hoy` (con fallback a `new Date()`).
       - Cuando `anterior === 0 && actual === 0`, devolver `pctText = "0.0%"` en lugar de `"+12.5%"` inventado.
       - Devolver `ingresosMesActual: actual` (sin caer a `ingresosConfirmados` históricos de otros meses cuando el mes actual suma `$0`).
       - En `getDashboardOccupancy(citas)`: cuando `citas.length === 0`, devolver `0` (en lugar de `78`). Con citas reales, calcular `Math.round((activas / citas.length) * 100)` sin el clamp artificial `Math.min(Math.max(..., 55), 96)`.
       - En `getDashboardAbsences(citas)`: contar `c.estado === "cancelada" || c.estado === "no_asistio"`; cuando `citas.length === 0` o `canceladas === 0`, devolver `tasaInasistencias: "0.0"` (en lugar de `"2.4"`).
     - En `lib/utils/dashboard-series.ts`:
       - Aceptar `hoy?: string | null` en `getDashboardDailySeries(citas, rangoCitas, hoy)` y `getDashboardMonthlySeries(citas, hoy)` para anclar las fechas a la zona horaria del negocio en vez de la hora local del navegador.
  2. **Resolución de nombres de sucursal y servicio en tabla y tarjetas de citas (`URG-13`):**
     - En `app/(negocio)/dashboard/page.tsx`: invocar `const { data: serviciosResponse } = useServicios();` y pasar `hoy` a las funciones de métricas/series, además de pasar `sucursales={sucursalesList}` y `servicios={serviciosResponse?.servicios ?? []}` a `<DashboardCitas ... />` (manteniendo `dashboard/page.tsx` `<= 100` líneas).
     - En `DashboardCitas.tsx` y `DashboardCitasViews.tsx`: recibir `sucursales?: Sucursal[]` y `servicios?: Servicio[]`, construir mapas `sucursalMap` y `servicioMap` (`id -> nombre`) y pasar `sucursalNombre` y `servicioNombre` a `DashboardCitaRow` y `DashboardCitaCard`.
     - En `DashboardCitaRow.tsx` y `DashboardCitaCard.tsx`: mostrar `sucursalNombre ?? cita.sucursal_id ?? cita.sucursalId ?? "—"` y `servicioNombre ?? (cita as { nombre_servicio_snapshot?: string }).nombre_servicio_snapshot ?? cita.servicio_id ?? cita.servicioId ?? "—"`.
  3. **Traducción de enum de suscripción en `DashboardSubscriptionCard.tsx` (`URG-32`):**
     - En `DashboardSubscriptionCard.tsx:32-43`, mapear `suscripcion?.estado` a etiquetas legibles en español: `"active"` → `"Activo"`, `"trialing"` → `"En prueba"`, `"past_due"` → `"Pago pendiente"`, `"paused"` → `"En pausa"`, `"canceled"` → `"Cancelado"`, y si `!suscripcion?.estado` mostrar `"Sin plan"`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/dashboard-views.test.tsx tests/dashboard-visual-alignment.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, y `wc -l apps/web/app/\(negocio\)/dashboard/page.tsx` `<= 100` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `dashboard/page.tsx` tiene actualmente 97 líneas (límite 100).
  - *Mitigación:* Compactar imports y llamadas a `useMemo` en `dashboard/page.tsx` para que quede en ~92 líneas (`<= 100`).

---

### Lote 3 — Portal Público de Reservas, RBAC en Vistas, Playwright E2E y Script Staging

---

#### Tarea `T12` — Resolución de `"Cualquier profesional disponible"`, Normalización E.164, Aislamiento `.dark`/Contraste en Tickets y Calendario Público con Zona Horaria/Teclado/TZID
- **IDs de auditoría que resuelve:** `URG-06`, `URG-14`, `URG-15`, `URG-23` (ciclo en `BookingPortal.tsx`), `URG-31`
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[MODIFY]` [BookingPortal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingPortal.tsx)
  - `[MODIFY]` [BookingStepHora.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepHora.tsx)
  - `[MODIFY]` [BookingStepDatos.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepDatos.tsx)
  - `[MODIFY]` [BookingMobileBar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingMobileBar.tsx)
  - `[MODIFY]` [BookingStepFecha.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepFecha.tsx)
  - `[MODIFY]` [BookingStepServicio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepServicio.tsx)
  - `[MODIFY]` [BookingCalendar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingCalendar.tsx)
  - `[MODIFY]` [BookingCalendarGrid.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingCalendarGrid.tsx)
  - `[MODIFY]` [BookingConfirmationTicket.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingConfirmationTicket.tsx)
  - `[MODIFY]` [BookingSummaryTicket.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingSummaryTicket.tsx)
  - `[MODIFY]` [PortalSkeletons.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/PortalSkeletons.tsx)
  - `[MODIFY]` [use-booking-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-booking-form.ts)
  - `[MODIFY]` [use-cita-manual-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-manual-form.ts)
  - `[MODIFY]` [ModalCitaManualClientFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalCitaManualClientFields.tsx)
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/reservas/route.ts)
  - `[MODIFY]` [calendar-event.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/calendar-event.ts)
  - `[MODIFY]` [booking-portal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/booking-portal.test.tsx)
  - `[MODIFY]` [reservas.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/reservas.test.ts)
- **Cambios técnicos exactos:**
  1. **Resolución de `"Cualquier profesional disponible"` (`URG-06`):**
     - En `BookingPortal.tsx` y `use-booking-form.ts`:
       - Romper también el ciclo directo `BookingPortal.tsx -> ./` (`URG-23`) importando los subcomponentes desde sus archivos vecinos (`./PortalSkeletons`, `./BookingConfirmation`, etc.) en lugar de `"./"`.
       - Pasar `disponiblesPorHora = (disponibilidad.data as { disponiblesPorHora?: Record<string, string[]> } | undefined)?.disponiblesPorHora` a `useBookingForm`.
       - En `useBookingForm.handleBooking`: cuando `!profesionalActivo?.id` (`"Cualquier profesional disponible"`), elegir el primer profesional de `profesionalesDisponibles` cuyo ID esté incluido en `disponiblesPorHora?.[horaDisponible]`; si `disponiblesPorHora` no viene, iterar por los candidatos de `profesionalesDisponibles` reintentando automáticamente con el siguiente profesional elegible si `reserva.mutateAsync` devuelve `ApiClientError` con `status === 409`, antes de declarar que el horario se ocupó. Además corregir la errata de copy en la línea 77 a `"Ese horario acaba de ocuparse. Por favor elige otro horario disponible."`.
  2. **Normalización y validación de teléfono E.164 con espacios (`URG-14`):**
     - Crear un normalizador `const normalizePhone = (raw: string) => raw.replace(/[\s\-().]/g, "").trim();`.
     - En `BookingStepDatos.tsx:89`: cambiar `pattern="\+?[1-9][0-9]{7,14}"` por `pattern="\+?[1-9][0-9\s\-]{7,19}"` para que el formato del placeholder `"+52 55 1234 5678"` sea válido en HTML5.
     - En `use-booking-form.ts:66` y `use-cita-manual-form.ts:76` (además de reemplazar `from "@/lib/hooks"` por `./use-auth-me` y `./use-catalogo` en `use-cita-manual-form.ts`): enviar `clientePhone: normalizePhone(telefono) || null` (y `normalizePhone(clientePhone) || undefined`).
     - En `ModalCitaManualClientFields.tsx:81-91`: añadir `pattern="\+?[1-9][0-9\s\-]{7,19}"` y `placeholder="+52 55 1234 5678"`.
     - En `app/api/cliente/reservas/route.ts:61-62,91`: normalizar `const cleanPhone = typeof clientePhone === "string" ? clientePhone.replace(/[\s\-().]/g, "").trim() : null;` antes de validar `/^\+?[1-9]\d{7,14}$/` y antes de pasarlo a `crearReservaCita`.
  3. **Aislamiento de modo oscuro `.dark` y contraste WCAG AA en tickets del portal (`URG-15`):**
     - En `BookingPortal.tsx:75` y `PortalSkeletons.tsx:19`: fijar esquema claro explícito en el contenedor raíz del portal público usando variables de paleta papel/tinta (`bg-[var(--paper,#F3EEDF)] text-[#211A26] [--surface:#FFFFFF] [--surface-alt:#F0ECE0] [--border:#E7E1D3] [--text-primary:#211A26] [--text-secondary:#6B6355] [--text-muted:#736A5A]`) con `style={{ colorScheme: "light" }}`, aislando completamente al portal público cuando `<html>` tenga la clase `.dark` de una sesión previa del panel.
     - En `BookingMobileBar.tsx:32,35`: usar `text-[#211A26]` y `text-[#6B6355]` sobre `bg-[#FFFFFF]`.
     - En `BookingSummaryTicket.tsx` y `BookingConfirmationTicket.tsx`: reemplazar todas las etiquetas con `text-[#A39C8C]` (contraste `2.73:1` sobre blanco) por `text-[#736A5A]` (token `--text-muted` con contraste `>= 4.6:1` WCAG AA sobre `#FFFFFF`).
  4. **Calendario público con zona horaria del negocio, foco accesible al cambiar de mes, estado sin sedes y `.ics` con `TZID` (`URG-31`):**
     - En `BookingCalendar.tsx` y `BookingStepFecha.tsx`: recibir `timeZone?: string | null` (`sucursalActiva?.zona_horaria || negocio?.zona_horaria`) y calcular `todayStr` con `getBusinessToday(timeZone) || formatYMD(...)` en lugar de `new Date()` del navegador.
     - En `BookingCalendarGrid.tsx:106`: calcular cuál es la celda que recibe `tabIndex={0}` en el mes visible: si `selectedDate` pertenece al mes visible, esa celda tiene `tabIndex={0}`; si no, y `todayStr` pertenece al mes visible, `isToday` tiene `tabIndex={0}`; en meses futuros donde no está ni `selectedDate` ni `todayStr`, el primer día habilitado (`!isDisabled`) del mes recibe `tabIndex={0}` para que el mes nunca quede inaccesible por teclado.
     - En `BookingStepServicio.tsx:112`: cuando el usuario pulsa uno de los chips de `getNext3Days(fecha)`, permanecer en el paso `"servicio"` o avanzar solo si `horarios.length > 0` tras recargar disponibilidad, mostrando el aviso correspondiente.
     - En `BookingPortal.tsx`: si `sucursales.length === 0`, mostrar un estado vacío claro informando que el negocio no tiene sucursales habilitadas para reservas en línea en lugar de mostrar el calendario vacío.
     - En `lib/utils/calendar-event.ts`: añadir campo opcional `timeZone?: string` a `CalendarEventData`; cuando `event.timeZone` esté presente, emitir `DTSTART;TZID=${event.timeZone}:${startDt}` y `DTEND;TZID=${event.timeZone}:${endDt}` en `downloadIcsFile` (y `&ctz=${encodeURIComponent(event.timeZone)}` en `getGoogleCalendarUrl`).
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/booking-portal.test.tsx tests/reservas.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, y todos los componentes modificados `<= 150` líneas (hooks `<= 100` líneas).
- **Riesgos y mitigación:**
  - *Riesgo:* Algún test en `booking-portal.test.tsx` que busque `#A39C8C` literal en los tickets.
  - *Mitigación:* Revisar `tests/booking-portal.test.tsx` y actualizar la aserción de contraste en el ticket si buscaba el hex antiguo.

---

#### Tarea `T13` — Consistencia RBAC en UI (`/personal`, `/configuracion`, `/sucursales` y `SidebarNav`) y Vistas de Acceso Denegado con Diseño
- **IDs de auditoría que resuelve:** `URG-30`
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[MODIFY]` [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx)
  - `[MODIFY]` [ConfiguracionView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/configuracion/ConfiguracionView.tsx)
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/sucursales/page.tsx)
  - `[MODIFY]` [SucursalesHeader.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesHeader.tsx)
  - `[MODIFY]` [SucursalesBranchList.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchList.tsx)
  - `[MODIFY]` [SucursalesBranchRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchRow.tsx)
  - `[MODIFY]` [SucursalesServiceCatalog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCatalog.tsx)
  - `[MODIFY]` [SucursalesServiceRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceRow.tsx)
  - `[MODIFY]` [SidebarNav.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarNav.tsx)
  - `[MODIFY]` [shell-navigation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/shell-navigation.ts)
  - `[MODIFY]` [personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx)
  - `[MODIFY]` [sucursales-servicios.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sucursales-servicios.test.tsx)
- **Cambios técnicos exactos:**
  1. **Tarjetas de acceso denegado con diseño y retorno al panel en `PersonalView.tsx` y `ConfiguracionView.tsx` (`URG-30.1`, `URG-30.5`):**
     - En `PersonalView.tsx`: además de eliminar la declaración duplicada de `UnifiedColaborador` (importándola de `@/lib/types`), reemplazar el `<p>No tienes permiso para consultar el directorio del personal.</p>` (línea 73) por una tarjeta estructurada (`role="alert"`, `bg-surface border border-border rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-3`) que conserve el texto `"No tienes permiso para consultar el directorio del personal."` e incluya enlace `"Volver al dashboard"` (`href="/dashboard"`). Además, pasar `canWrite={canWriteStaff}` a `PersonalHorarios`.
     - En `ConfiguracionView.tsx`: reemplazar el `<p>No tienes permiso para administrar la configuración.</p>` (línea 29) por el mismo diseño de tarjeta estructurada con enlace a `"/dashboard"`, conservando el copy exacto `"No tienes permiso para administrar la configuración."`.
  2. **Permisos `branches:write` y `services:write` en `/sucursales` (`URG-30.2`):**
     - En `app/(negocio)/sucursales/page.tsx`: calcular `const capabilities = auth?.access?.capabilities;` y `const canWriteBranches = capabilities ? capabilities.includes("branches:write") : true;` y `const canWriteServices = capabilities ? capabilities.includes("services:write") : true;` (usando `true` como default mientras `capabilities` no esté restrictivo en tests estáticos sin `access`, y `false` cuando `access.capabilities` existe y no incluye la capacidad).
     - Pasar `canWriteBranches` y `canWriteServices` a `SucursalesHeader`, `SucursalesBranchList` (`SucursalesBranchRow`) y `SucursalesServiceCatalog` (`SucursalesServiceRow`) para ocultar o deshabilitar los botones `"Agregar Sucursal"`, `"Agregar Servicio"`, `"Pausar"`/`"Activar"` y `"Eliminar"` cuando el rol activo (`receptionist`, `professional`) no tenga permiso de escritura.
  3. **Filtrado por capacidades en `shell-navigation.ts` y `SidebarNav.tsx` (`URG-30.3`):**
     - En `lib/utils/shell-navigation.ts`: añadir propiedad opcional `requiredCapability?: string` a cada ítem de `navModules` (`/personal` → `"staff:read"`, `/configuracion` → `"config:read"`, `/pagos` → `"billing:read"`).
     - En `SidebarNav.tsx`: aceptar prop opcional `capabilities?: string[]`; si `capabilities` está definido, ocultar o renderizar como deshabilitados los módulos cuya `requiredCapability` no esté en `capabilities`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/personal.test.tsx tests/sucursales-servicios.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, y todos los archivos dentro de los límites de líneas (`page.tsx` `<= 100`, componentes `<= 150`).
- **Riesgos y mitigación:**
  - *Riesgo:* Tests existentes de `sucursales-servicios.test.tsx` o `shell.test.ts` que renderizan `SucursalesPage` o `SidebarNav` sin `auth.access.capabilities` y esperan ver los botones/links por defecto.
  - *Mitigación:* Evaluar la restricción solo cuando `Array.isArray(capabilities)` esté presente en `auth?.access`, manteniendo visibles los controles cuando no se inyecta restricción de rol en tests de render estático.

---

#### Tarea `T14` — Reparación de Suite E2E Playwright (`booking.pw.ts` y Configuración Unificada) y Parametrización del Script Staging (`verify-wave3-remote.ts`)
- **IDs de auditoría que resuelve:** `URG-07`, `URG-26`
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[MODIFY]` [playwright.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/playwright.config.ts)
  - `[DELETE]` [playwright-existing.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/playwright-existing.config.ts)
  - `[MODIFY]` [booking.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking.pw.ts)
  - `[MODIFY]` [booking-branches.pw.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/e2e/booking-branches.pw.ts)
  - `[MODIFY]` [verify-wave3-remote.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts)
- **Cambios técnicos exactos:**
  1. **Unificar configuración de Playwright (`URG-07.1`):**
     - Eliminar `apps/web/e2e/playwright-existing.config.ts`.
     - En `apps/web/playwright.config.ts`:
       - Permitir `const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3107";`.
       - Eliminar `channel: "chrome"` fijo (o usarlo solo si `process.env.PLAYWRIGHT_CHANNEL` está definido) para que funcione con el Chromium estándar de Playwright en CI y contenedores Linux.
       - Configurar `reuseExistingServer: !process.env.CI`.
  2. **Reparar `apps/web/e2e/booking.pw.ts` frente al flujo real del wizard y `proxy.ts` (`URG-07.2`):**
     - En la sección de reserva (`/reserva/mi-negocio`, líneas 92–115):
       - Seguir el orden real de pasos del wizard (`useBookingWizard`):
         1. Con 1 sola sucursal (`sucursales.length === 1`), el wizard inicia en el paso `"fecha"` con `branch-1` preseleccionada: elegir la fecha (`2098-01-01`) y hacer clic en `"Continuar"` dentro de `#paso-fecha`.
         2. En `#paso-servicio`, seleccionar el servicio `"Corte"` (`#reserva-servicio-service-1`) y hacer clic en `"Continuar"` dentro de `#paso-servicio`.
         3. En `#paso-hora`, seleccionar profesional `"pro-1"` en `#selector-profesional-visible`, elegir el horario `"10:00"` y hacer clic en `"Continuar"` dentro de `#paso-hora`.
         4. En `#paso-datos` (ahora visible con `display: block`), completar `"Nombre"`, `"Apellidos"`, `"Correo electrónico"`, marcar los checkboxes de privacidad y cancelación, y enviar con `"Confirmar reserva"`.
         5. Tras el `409 SLOT_UNAVAILABLE`, `onSlotConflict` regresa automáticamente al paso `"hora"` y recarga disponibilidad (`["10:30"]`): seleccionar `"10:30"`, avanzar con `"Continuar"` a `#paso-datos` y confirmar con `"Confirmar reserva"`.
     - Para el paso de `/onboarding` (línea 80), interceptar la navegación del documento `/onboarding` en `page.route` o inyectar sesión mock para que el test E2E de frontend mockeado no sea redirigido a `/login` cuando se corre sin backend Supabase vivo.
  3. **Parametrizar `apps/web/scripts/verify-wave3-remote.ts` (`URG-26`):**
     - En `verify-wave3-remote.ts:6-9`, cambiar `const project = "dolpnpuycjfppflcqexe"` a `const project = process.env.WAVE3_REMOTE_PROJECT?.trim() || ""; assert.ok(project, "Set WAVE3_REMOTE_PROJECT to authorize remote fixtures");`, permitiendo ejecutar la batería de verificación contra cualquier proyecto de staging o producción de Supabase sin editar código fuente, y reemplazar los 3 `console.log` por `process.stdout.write`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx tsc --noEmit`
  - Resultado esperado: `tsc` exit `0`, `e2e/playwright-existing.config.ts` eliminado, y `0` `console.log` en `scripts/verify-wave3-remote.ts`.
- **Riesgos y mitigación:**
  - *Riesgo:* En este entorno sandbox local no existen binarios de navegador (`NO_SYSTEM_CHROME`, `NO_MS_PLAYWRIGHT_CACHE`).
  - *Mitigación:* La validación en este entorno verifica la compilación TypeScript estática de `e2e/*.pw.ts` y `playwright.config.ts`; la ejecución con navegador real queda documentada en el checklist de Staging (`URG-26`).

---

### Lote 4 (EXCLUSIVO CON PAUSA OBLIGATORIA) — Migración SQL Consolidada y Límites de Storage

> [!IMPORTANT]
> **REGLA ESTRICTA DEL USUARIO — PAUSA OBLIGATORIA ANTES DE EJECUTAR `T15`:**
> Al finalizar el Lote 3, el orquestador **DEBE DETENERSE** y preguntar al usuario:
> *"Los Lotes 1, 2 y 3 han finalizado. Antes de ejecutar el Lote 4 (Tarea `T15`: Migración SQL consolidada `20261120120000_wave4_urgent_security_and_schedules.sql`), ¿con qué modelo de Gemini deseas que invoque al subagente de base de datos?"*

---

#### Tarea `T15` — Migración SQL Consolidada (`GRANT UPDATE (notas_internas)`, Cierre de Bypass PostgREST `authenticated`, `FOR UPDATE` en RPCs de Horarios y Límites `5 MB`/MIME en Buckets de Storage)
- **IDs de auditoría que resuelve:** `URG-10` (SQL), `URG-16`, `URG-19` (SQL), `URG-28` (y enforcement SQL de `URG-27`)
- **Lote al que pertenece:** `Lote 4 (Exclusivo tras PAUSA OBLIGATORIA)`
- **Archivos exactos que toca:**
  - `[NEW]` `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql`
  - `[MODIFY]` [config.toml](file:///home/localhostdiluk/Escritorio/Agendur/supabase/config.toml)
  - `[MODIFY]` [wave3_role_matrix_rollback.sql](file:///home/localhostdiluk/Escritorio/Agendur/supabase/tests/wave3_role_matrix_rollback.sql)
- **Cambios técnicos exactos:**
  1. **Crear `supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql`** siguiendo el estándar estricto de migraciones del proyecto (`begin; set local lock_timeout = '5s'; set local statement_timeout = '60s';`, bloque de precondiciones `do $$ ... $$`, cambios DDL/DCL/funciones y bloque de postcondiciones `do $$ ... $$` + `commit;`):
     - **`URG-10` (`notas_internas` en `citas`):** Otorgar `grant update (estado, notas_cliente, notas_internas) on public.citas to authenticated;` para que la matriz de permisos de columnas de `citas` incluya `notas_internas`.
     - **`URG-16` y `URG-27` (Enforcement transaccional en BD contra bypass PostgREST `authenticated` y TOCTOU de cuotas de plan):**
       - Crear función trigger `private.enforce_subscription_and_quota()` (`SECURITY DEFINER`, `set search_path = ''`) y triggers `BEFORE INSERT OR UPDATE` sobre `public.sucursales` y `public.profesionales` que:
         1. Adquieran `PERFORM 1 FROM public.suscripciones WHERE negocio_id = v_negocio_id FOR UPDATE;` (serializando altas/reactivaciones concurrentes y cerrando la carrera TOCTOU `OP-06` de `URG-27`).
         2. Verifiquen que la suscripción del negocio esté activa o en `trialing` vigente (cerrando el bypass directo por PostgREST de `assertActiveSubscription`).
         3. Cuando `NEW.activa = true` (en `sucursales`) o `NEW.activo = true` (en `profesionales`), cuenten las filas activas actuales y lancen `RAISE EXCEPTION 'LIMIT_EXCEEDED' USING ERRCODE = 'P0001'` si se supera `limite_sucursales` o `limite_profesionales`.
       - De este modo, **incluso si un cliente autenticado llama directo a PostgREST con su JWT (`authenticated`)**, PostgreSQL aplica transaccionalmente el bloqueo `FOR UPDATE`, valida la vigencia de la suscripción y hace cumplir las cuotas del plan, sin romper las aserciones de permisos por rol de `wave3_role_matrix_rollback.sql`.
     - **`URG-19` (`FOR UPDATE` en RPCs `replace_special_schedule` y `replace_professional_schedule`):**
       - Recrear `public.replace_special_schedule(text, uuid, date, boolean, text, jsonb)` añadiendo al inicio:
         - Si `p_tipo = 'sucursal'`: `perform 1 from public.sucursales s where s.id = p_recurso_id for update; if not found then raise exception 'Branch does not exist' using errcode = '23503'; end if;`
         - Si `p_tipo = 'profesional'`: `perform 1 from public.profesionales p where p.id = p_recurso_id for update; if not found then raise exception 'Professional does not exist' using errcode = '23503'; end if;`
       - Recrear `public.replace_professional_schedule(uuid, jsonb)` cambiando el `if not exists (select 1 from public.profesionales ...)` por `perform 1 from public.profesionales p where p.id = p_profesional_id for update; if not found then raise exception 'Professional does not exist' using errcode = '23503'; end if;` (idéntico a `replace_branch_schedule`).
       - Mantener `revoke all ... from public, anon, authenticated, service_role; grant execute ... to service_role;`.
     - **`URG-28` (Límites de `5 MB` y MIME types en buckets de Storage):**
       - Ejecutar:
         ```sql
         update storage.buckets
         set file_size_limit = 5242880,
             allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
         where id in ('logos-negocios', 'avatars-profesionales');
         ```
       - Verificar en el bloque de postcondiciones que ambos buckets tengan `file_size_limit = 5242880` y `allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']`.
  2. **En `supabase/config.toml` (`URG-28`):**
     - Configurar `file_size_limit = "5MiB"` en `[storage]` y declarar las secciones `[storage.buckets.logos-negocios]` y `[storage.buckets.avatars-profesionales]` con `public = true`, `file_size_limit = "5MiB"` y `allowed_mime_types = ["image/png", "image/jpeg", "image/webp"]`.
  3. **En `supabase/tests/wave3_role_matrix_rollback.sql`:**
     - Añadir aserciones que comprueben `has_column_privilege('authenticated', 'public.citas', 'notas_internas', 'UPDATE')`, los límites `file_size_limit = 5242880` en `storage.buckets`, y el rechazo `LIMIT_EXCEEDED` del trigger de cuotas.
- **Criterio de "terminado" verificable:**
  - Comando: `grep -nE "notas_internas|enforce_subscription_and_quota|for update|5242880|allowed_mime_types" supabase/migrations/20261120120000_wave4_urgent_security_and_schedules.sql`
  - Resultado esperado: Presencia verificada de las 4 secciones con bloques de precondición y postcondición transaccionales (`begin;` ... `commit;`).
- **Riesgos y mitigación:**
  - *Riesgo:* Romper fixtures de `wave3_role_matrix_rollback.sql` que insertan `sucursales` o `profesionales` en negocios de prueba si la suscripción del negocio fixture no está activa.
  - *Mitigación:* Revisar los fixtures de `wave3_role_matrix_rollback.sql` para asegurar que el negocio fixture tenga su fila en `suscripciones` con `trial_ends_at` futuro (o permitir inserción por `service_role` cuando aún se está poblando el fixture inicial si corresponde, y exigir suscripción activa para `authenticated` y cuando existe fila en `suscripciones`).

---

## Verification Plan

### 1. Verificación Automatizada Local (Obligatoria tras cada Lote y al Cierre)

Ejecutar en orden desde `/home/localhostdiluk/Escritorio/Agendur`:

```bash
# 1. Generación de tipos de rutas Next.js y verificación estricta de TypeScript (URG-33)
bun run typecheck

# 2. Linter ESLint sin errores (URG-05, URG-33)
bun run lint

# 3. Prueba de aislamiento contra contaminación global de mock.module (URG-25)
cd apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts && bun test tests/errors.test.tsx tests/realtime.test.ts && cd ../..

# 4. Suite unitaria y de integración completa (47 archivos de test)
bun run test

# 5. Build de producción Next.js 16 (Turbopack) 100% offline sin Google Fonts (URG-24)
bun run build

# 6. Verificación de límites de líneas (REGLAS_FRONTEND.md §1 y REGLAS_BACKEND.md §1)
wc -l apps/web/app/\(negocio\)/layout.tsx apps/web/app/\(negocio\)/dashboard/page.tsx apps/web/app/\(negocio\)/agendas/page.tsx apps/web/app/\(negocio\)/sucursales/page.tsx apps/web/lib/backend/sucursales/servicio.ts

# 7. Verificación de higiene de Git
git diff --check
```

**Resultados esperados:**
- `bun run typecheck` → `exit 0` (`0` errores).
- `bun run lint` → `exit 0` (`0` errores, warning de `use-personal-mutations.ts:72` eliminado).
- `bun test tests/processing-overlay.test.tsx tests/realtime.test.ts` → `exit 0` (`21 pass, 0 fail`).
- `bun run test` → `exit 0` (`0 fail` en los 47 archivos de prueba).
- `bun run build` → `exit 0` (compilación de producción y prerenderizado estático completados offline sin errores de `next/font/google`).

---

### 2. Checklist de Verificación en Ambiente Staging (`URG-26` — `estado desconocido`)

Dado que el entorno local opera sin `.env*`, sin conexión a Supabase remoto y sin binarios de navegador (`NO_SYSTEM_CHROME`), antes del lanzamiento en el día 15 se debe ejecutar el siguiente protocolo en el entorno de **Staging**:

1. **Aplicar y verificar migraciones SQL en Supabase Staging:**
   ```bash
   supabase db push
   psql "$STAGING_DATABASE_URL" -f supabase/tests/wave3_role_matrix_rollback.sql
   ```
   - Confirmar que las 26 migraciones (incluida `20261120120000_wave4_urgent_security_and_schedules.sql`) están aplicadas y que `wave3_role_matrix_rollback.sql` finaliza con `ROLLBACK` sin errores.
2. **Ejecutar el script de verificación remota Wave 3 parametrizado:**
   ```bash
   cd apps/web
   WAVE3_REMOTE_PROJECT="<staging-project-ref>" WAVE3_APP_ORIGIN="https://staging.agendur.app" bun --env-file=.env.staging scripts/verify-wave3-remote.ts
   ```
3. **Ejecutar la suite E2E de Playwright con navegador real (`URG-07`):**
   ```bash
   cd apps/web
   bunx playwright install chromium
   bun run test:e2e
   ```
4. **Checklist manual en Dashboard de Supabase y Proveedores Externos:**
   - [ ] **Supabase Auth:** Activar *Leaked Password Protection* (HaveIBeenPwned), confirmar `minimum_password_length >= 8` y verificar proveedor SMTP de confirmación de correo.
   - [ ] **Supabase Storage:** Confirmar en Dashboard que `logos-negocios` y `avatars-profesionales` muestran límite `5 MB` y tipos permitidos `image/png, image/jpeg, image/webp`, y probar subida real desde `/configuracion` y `/personal` con sesión `httpOnly` vía `POST /api/negocio/upload`.
   - [ ] **Stripe & Turnstile & Upstash Redis:** Verificar que `STRIPE_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`, `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` estén definidos en el entorno de despliegue.
