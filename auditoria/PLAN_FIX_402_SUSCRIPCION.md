# Análisis Arquitectónico, UX/UI (`/modern-web-guidance`) y Plan de Implementación — `HTTP 402` en `GET /api/negocio/citas` y Estado `esta_vencida`

- **Fecha:** `2026-11-22`
- **Documento base:** [auditoria/diagnostico_402_backend.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/diagnostico_402_backend.md)
- **Marco normativo:** [AGENTS.md](file:///home/localhostdiluk/Escritorio/Agendur/AGENTS.md), [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md), [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [Design-system.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md).

---

## 1. Evaluación Arquitectónica: ¿Degradación Elegante en Lectura (`GET`) o Bloqueo `402` en `GET /api/negocio/citas`?

### 1.1 Comparativa rigurosa de alternativas

| Dimensión | Alternativa A: Mantener `402` en `GET /api/negocio/citas` y capturar `402` en UI | Alternativa B (RECOMENDADA): Modo lectura (`200 OK`) en `GET /api/negocio/citas` + `402` estricto en mutaciones (`POST`/`PATCH`) + UI coherente con `esta_vencida` |
|---|---|---|
| **Consistencia de contratos HTTP en el backend** | **Inconsistente:** `GET /api/negocio/citas` seguiría siendo el **único** endpoint `GET` de los 11 endpoints de lectura del panel que lanza `402`. Todos los demás (`GET /api/negocio/sucursales`, `profesionales`, `personal`, `configuracion`, `servicios`, `suscripcion`, `horarios`, `auth/me`) responden `200 OK` sin `assertActiveSubscription`. | **100% consistente:** Todas las rutas `GET` del panel autenticado exigen `requireNegocioAccess("<recurso>:read")` y responden `200 OK`; todas las rutas mutantes operativas (`POST`/`PATCH /api/negocio/citas`, `POST /api/cliente/reservas`, `POST`/`PATCH` de reactivación en `sucursales`, `profesionales`, `personal`, `PUT /api/negocio/configuracion`) exigen `assertActiveSubscription` (`402 SUBSCRIPTION_EXPIRED`). |
| **Gobernanza del Sistema de Diseño (`Design-system.md §1.1`)** | **Contradice la prioridad #1** (*"1. Evitar pérdida de datos y acciones accidentales. 2. Legibilidad, accesibilidad y comprensión de la siguiente acción"*): oculta las citas ya agendadas para el día actual, impide consultar teléfonos de clientes con citas confirmadas y vacía las gráficas de ingresos históricos. | **Cumple `§1.1` y `§4.5`:** El negocio conserva visibilidad de solo lectura sobre su agenda e historial (evitando pánico por aparente pérdida de datos), mientras cualquier intento de agendar o modificar estado recibe feedback claro de renovación (`402`). |
| **Experiencia multi-rol (`owner`, `manager`, `receptionist`, `professional`)** | Los roles sin `billing:read` (`manager`, `receptionist`, `professional`) no consultan `useSuscripcion` (`enabled = false`) ni tienen permisos para pagar. Si `GET /api/negocio/citas` falla con `402`, su calendario queda completamente bloqueado sin que puedan consultar qué clientes atenderán hoy. | Los colaboradores y profesionales pueden **ver** su agenda del día (`appointments:read`), pero la recepción o gerencia no puede crear ni mutar citas (`appointments:write` → `402`) hasta que el `owner` renueve la suscripción. |
| **Falsos errores de red en Dashboard y Agendas** | Requiere ramificar cada consumidor de `useCitasNegocio` (`DashboardCitasTodayKpi`, `DashboardCitasChart`, `DashboardIngresosChart`, `DashboardCitasError`, `AgendaError`) para distinguir `error.status === 402` de un fallo de red real, cuando el resto del Dashboard sí cargó en `200 OK`. | Elimina de raíz los falsos estados `"Sin sincronizar"`, `"SINCRONIZACIÓN EN PAUSA"` y `"No se pudieron consultar las citas"` provocados por `402` en lectura, concentrando el aviso comercial donde pertenece: la tarjeta de suscripción y las acciones mutantes. |
| **Seguridad y control de ingresos (Revenue Guard)** | Bloquea lecturas y escrituras en citas, pero no bloquea lecturas en ningún otro módulo. | **Mantiene el blindaje financiero intacto:** Ni el negocio (`POST`/`PATCH /api/negocio/citas`) ni el portal público (`POST /api/cliente/reservas` vía `crearReservaCita` en [crear-reserva.ts:50](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/crear-reserva.ts#L50)) pueden crear o alterar citas con la suscripción vencida. |

### 1.2 Decisión Arquitectónica Seleccionada: **Alternativa B (`Read-Only Graceful Degradation` + Sincronización de `esta_vencida`)**

En un SaaS B2B multiempresa de gestión de citas, el patrón canónico es **Degradación Elegante a Modo Lectura (*Read-Only Graceful Degradation*)**:
1. **Lecturas autenticadas (`GET`):** Validadas exclusivamente por autenticación, membresía multiempresa y capacidad RBAC (`requireNegocioAccess("appointments:read")`). Nunca deben lanzar `402 Payment Required`.
2. **Mutaciones operativas (`POST`, `PUT`, `PATCH`):** Validadas por capacidad RBAC (`requireNegocioAccess("appointments:write")`) **más** vigencia de suscripción (`assertActiveSubscription(access.negocioId)` → `402 SUBSCRIPTION_EXPIRED`).
3. **Fuente única de verdad de vigencia (`isSubscriptionActive`):** `getSubscriptionUsage` en [apps/web/lib/payments/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts#L110-L121) debe delegar el cálculo de `esta_vencida` directamente en `!isSubscriptionActive(suscripcion)` de [apps/web/lib/payments/guards.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/guards.ts#L20-L42), eliminando la divergencia actual donde `getSubscriptionUsage` evalúa `finPeriodo = new Date(suscripcion.current_period_end)` e ignora suscripciones `trialing` cuyo `trial_ends_at` venció o suscripciones `active` cuyo `current_period_end` expiró.

> **¿Cuándo convendría mantener `402` en un `GET`?** Únicamente en endpoints de *consumo unitario con costo directo por invocación* (por ejemplo, generación de un reporte pesado bajo demanda o llamada a una API externa tarifada por request). Consultar las filas existentes de `public.citas` en PostgreSQL no tiene costo marginal transaccional y es indispensable para la continuidad informativa del panel.

---

## 2. Diagnóstico y Solución UX/UI en Frontend (`esta_vencida` vs `estado === "trialing"`)

### 2.1 Causa de la contradicción visual actual

1. **En [apps/web/lib/payments/index.ts:110-121](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts#L110-L121):**
   ```ts
   const ahora = new Date();
   const finPeriodo = new Date(suscripcion.current_period_end);
   const diffMs = finPeriodo.getTime() - ahora.getTime();
   const diasRestantes = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
   const estaVencida = Boolean(
     finPeriodo < ahora &&
       (suscripcion.estado === "past_due" ||
         suscripcion.estado === "canceled" ||
         (suscripcion.estado === "trialing" &&
           suscripcion.trial_ends_at &&
           new Date(suscripcion.trial_ends_at) < ahora))
   );
   ```
   - Si una fila `trialing` tiene `trial_ends_at < ahora` pero `current_period_end >= ahora` (o si `trial_ends_at` es `null`), `estaVencida` puede divergir de `isSubscriptionActive(suscripcion)`.
   - Si una fila `active` tiene `current_period_end < ahora`, `isSubscriptionActive(suscripcion)` devuelve `false` (bloqueando mutaciones con `402`), pero `estaVencida` en `getSubscriptionUsage` devuelve `false` porque `"active"` no está incluido en el bloque `||` de las líneas `116-120`.
2. **En [apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:13-29](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx#L13-L29):**
   - Solo recibe `suscripcion?: Pick<Suscripcion, "estado" | "intervalo"> | null` y mapea `SUBSCRIPTION_STATUS_MAP[suscripcion.estado]`. Como la columna `estado` en base de datos sigue siendo `"trialing"` tras pasar la fecha `trial_ends_at`, renderiza un `<Badge variant="success" size="sm" dot={true}>En prueba</Badge>` (verde de éxito).
3. **En [apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx:21-28,55-57](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx#L21-L28):**
   - Solo recibe `estadoSuscripcion?: string` y mapea `SUBSCRIPTION_STATUS_BADGE[estadoSuscripcion]`, mostrando `<Badge variant="info" size="sm" dot>Periodo de prueba</Badge>` (morado informativo) aun cuando `suscripcionData.data.esta_vencida` es `true`.

### 2.2 Diseño de la solución conforme a `Design-system.md` y `/modern-web-guidance`

Siguiendo `docs/diseño/Design-system.md` (`§3.3 Paleta semántica`, `§3.4 Uso del color y contraste`, `§12 Accesibilidad`) y las guías recuperadas de `modern-web-guidance` (`color`, `accessibility`, `html`):

1. **Resolución semántica del Badge con prioridad a `estaVencida`:**
   - Cuando `estaVencida === true`:
     - Si `estado === "trialing"` → `{ label: "Prueba vencida", variant: "danger" }` (usa `--danger-text`, `--danger-soft` y punto `bg-danger` definidos en [Badge.tsx:22,31](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/Badge.tsx#L22)).
     - Si `estado === "active"` o `estado === "activa"` o `estado === "past_due"` → `{ label: "Suscripción vencida", variant: "danger" }` en Dashboard y `{ label: "Pago vencido", variant: "danger" }` / `{ label: "Suscripción vencida", variant: "danger" }` en Configuración.
     - Si `estado === "canceled"` → conserva `{ label: "Cancelado", variant: "neutral" }`.
     - Si `estado === "paused"` → conserva `{ label: "En pausa", variant: "warning" }`.
   - Cuando `estaVencida` es `false` o `undefined`:
     - Conserva exactamente las etiquetas actuales (`"Activo"`, `"En prueba"` / `"Periodo de prueba"`, `"Pago pendiente"` / `"Pago vencido"`, `"En pausa"`, `"Cancelado"`, `"Sin plan"`), garantizando compatibilidad regresiva total con las pruebas unitarias existentes ([apps/web/tests/configuracion.test.tsx:457-478](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx#L457-L478)).
2. **No depender solo del color (`WCAG 1.4.1 Use of Color` — guías `color` y `html`):**
   - Además del cambio en la etiqueta del `<Badge variant="danger">`, cuando `estaVencida === true` se muestra un aviso contextual en texto plano (`role="status"`) con icono decorativo marcado con `aria-hidden="true"` (guía `accessibility`):
     - En `DashboardSubscriptionCard.tsx`: texto breve `"Tu periodo de prueba o plan venció. Renueva para agendar o editar citas."` y el CTA primario cambia su copy a `"Renovar plan ahora"` (dirigiendo a `/configuracion?tab=suscripcion`).
     - En `ConfiguracionTabSuscripcion.tsx`: aviso inline con borde `border-danger/30 bg-danger-soft text-[var(--danger-text)]` indicando `"Tu suscripción o periodo de prueba ha expirado. Selecciona un plan abajo para reactivar la creación y edición de citas."`.

---

## 3. Guías Consultadas en `/modern-web-guidance`

Se ejecutó el flujo obligatorio de `modern-web-guidance` (`search` + `retrieve`):

1. **Búsquedas ejecutadas (`--skill-version 2026_11_10-47b4c80e`):**
   - `bunx modern-web-guidance@latest search "status badge accessibility" --skill-version 2026_11_10-47b4c80e`
   - `bunx modern-web-guidance@latest search "inline error alert" --skill-version 2026_11_10-47b4c80e`
   - `bunx modern-web-guidance@latest search "relative expiration date" --skill-version 2026_11_10-47b4c80e`
   - `bunx modern-web-guidance@latest search "date time formatting" --skill-version 2026_11_10-47b4c80e`
2. **Guías recuperadas (`retrieve`):**
   - `bunx modern-web-guidance@latest retrieve "accessibility,color,html,progress,calculate-event-differentials"`

### Aplicación específica de cada guía al plan de código

- **`color`**: Aplicamos diferenciación textual explícita (`"Prueba vencida"` / `"Suscripción vencida"`) acompañada de un mensaje de acción e icono de alerta en lugar de cambiar únicamente el color del badge, y utilizamos los tokens semánticos `bg-danger-soft`, `text-[var(--danger-text)]` y `border-danger/20` para asegurar contraste de estado (`"Do not denote success/errors ONLY with color. Use icons or text (WCAG 1.4.1 Use of Color)."`).
- **`accessibility`**: Ocultamos los iconos SVG decorativos (`Sparkles`, `ArrowUpRight`, `AlertCircle`, `CreditCard`, `ExternalLink`, `Check`) del árbol de accesibilidad con `aria-hidden="true"` y anunciamos el aviso de vencimiento mediante una región de estado no intrusiva (`role="status"`) sin interrumpir el foco del teclado (`"Apply aria-hidden="true" to decorative <svg> elements to prevent screen readers from announcing them."`).
- **`html`**: Evitamos transmitir el bloqueo de suscripción solo mediante estilos visuales, asegurando que el cambio de estado se refleje en el contenido textual del badge, el párrafo descriptivo y el texto accesible del enlace de renovación (`"DON'T convey state, interaction, or information using color alone."`).
- **`progress` y `calculate-event-differentials` (evaluadas y descartadas para cambios ad-hoc):** Verificamos `progress` (manteniendo la barra de cuota existente por estabilidad con los tests de marcado estático y el Design System) y `calculate-event-differentials` (`Temporal.Duration`), la cual requiere `temporal-polyfill` en Safari y no aplica porque `Design-system.md §2` y `REGLAS_FRONTEND.md §7` prohíben instalar dependencias nuevas para conteo de días y el cálculo de `esta_vencida` se resuelve en el servidor con `isSubscriptionActive`.

---

## 4. Plan de Implementación Paso a Paso

> **Nota de Gobernanza (`REGLAS_BACKEND.md §7` y `REGLAS_FRONTEND.md §8`):**
> El Paso 1 y el Paso 6 actualizan el contrato de `GET /api/negocio/citas` (de `402` a `200 OK` en modo lectura cuando la suscripción expiró) y su test unitario asociado en [apps/web/tests/citas-api.test.ts:293-303](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts#L293-L303). Este cambio debe ejecutarse con confirmación explícita del usuario.

### Paso 1 — Permitir lectura (`GET`) en `/api/negocio/citas` manteniendo `assertActiveSubscription` en `POST` y `PATCH`
- **Archivo:** [apps/web/app/api/negocio/citas/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts#L19-L58)
- **Cambio exacto:**
  - En `GET(request)` (línea `41`), reemplazar `const access = await getAuthenticatedNegocio("appointments:read");` por `const access = await requireNegocioAccess("appointments:read");`.
  - Mantener `getAuthenticatedNegocio("appointments:write")` (que ejecuta `requireNegocioAccess` + `assertActiveSubscription(access.negocioId)`) intacto en `POST` (línea `66`) y `PATCH` (línea `86`).
- **Líneas (`wc -l`):** `98` líneas → `98` líneas (Límite `route.ts`: `<= 150`).

### Paso 2 — Unificar `esta_vencida` y `dias_restantes` en `getSubscriptionUsage` y completar proyección en `/api/auth/me`
- **Archivo 1:** [apps/web/lib/payments/index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/index.ts#L109-L122)
- **Cambio exacto:**
  - Importar `isSubscriptionActive` desde `./guards`.
  - En `getSubscriptionUsage` (líneas `110-121`), calcular `finPeriodo` tomando `suscripcion.estado === "trialing" && suscripcion.trial_ends_at ? new Date(suscripcion.trial_ends_at) : new Date(suscripcion.current_period_end)` y definir `const estaVencida = !isSubscriptionActive(suscripcion);`.
  - Si `estaVencida` es `true`, asegurar `diasRestantes = 0`.
- **Líneas (`wc -l`):** `141` líneas → `136` líneas (Límite módulo backend: `<= 250`; función `getSubscriptionUsage`: `48` líneas `<= 60`).
- **Archivo 2:** [apps/web/app/api/auth/me/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/me/route.ts#L78-L83)
- **Cambio exacto:**
  - Ampliar la proyección `.select("plan_nombre, estado, intervalo, trial_ends_at, current_period_end, limite_sucursales, limite_profesionales, pasarela")` en la línea `80` para que el fallback `auth.suscripcion` incluya `trial_ends_at` e `intervalo`.
- **Líneas (`wc -l`):** `143` líneas → `143` líneas (Límite `route.ts`: `<= 150`).

### Paso 3 — Propagar `estaVencida` a `DashboardBanners` y `DashboardSubscriptionCard`
- **Archivo 1:** [apps/web/lib/utils/dashboard-details.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/dashboard-details.ts#L3-L29)
  - Agregar `estaVencida?: boolean;` en `DashboardBannerDetailsOptions`.
  - Calcular un fallback puro si `estaVencida` no viene definido de `useSuscripcion`: evaluar si `suscripcion` tiene `estado === "canceled" || estado === "past_due" || estado === "paused"` o fecha `trial_ends_at` / `current_period_end` vencida frente a `Date.now()`, y retornar `estaVencida` en el objeto de `getDashboardBannerDetails`.
  - **Líneas (`wc -l`):** `38` líneas → `~52` líneas (Límite utilidad `.ts`: `<= 100`).
- **Archivo 2:** [apps/web/app/(negocio)/dashboard/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/dashboard/page.tsx#L41-L44)
  - En la llamada a `getDashboardBannerDetails` (línea `43`), pasar `estaVencida: suscripcionResponse?.data.esta_vencida`.
  - **Líneas (`wc -l`):** `92` líneas → `92` líneas (Límite `page.tsx`: `<= 100`).
- **Archivo 3:** [apps/web/components/negocio/dashboard/DashboardBanners.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardBanners.tsx#L7-L70)
  - Añadir `estaVencida?: boolean;` en `DashboardBannersProps` y pasarlo a `<DashboardSubscriptionCard estaVencida={estaVencida} ... />`.
  - **Líneas (`wc -l`):** `74` líneas → `77` líneas (Límite componente `.tsx`: `<= 150`).

### Paso 4 — Actualizar `DashboardSubscriptionCard.tsx` con estado vencido accesible
- **Archivo:** [apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx#L6-L93)
- **Cambio exacto:**
  - Añadir `estaVencida?: boolean;` a `DashboardSubscriptionCardProps`.
  - Definir función auxiliar local `resolveSubscriptionStatus(estado?: string, estaVencida?: boolean): { label: string; variant: BadgeVariant }`:
    - Si `estaVencida`:
      - `estado === "trialing"` → `{ label: "Prueba vencida", variant: "danger" }`
      - `estado === "canceled"` → `{ label: "Cancelado", variant: "neutral" }`
      - `estado === "paused"` → `{ label: "En pausa", variant: "warning" }`
      - default → `{ label: "Suscripción vencida", variant: "danger" }`
    - Si no `estaVencida`: usar `SUBSCRIPTION_STATUS_MAP[estado]`.
  - Cuando `estaVencida === true`, renderizar bloque `<p role="status" className="text-xs text-[var(--danger-text)] bg-danger-soft border border-danger/20 rounded-lg px-2.5 py-1.5">Tu periodo de prueba o plan venció. Renueva para agendar o editar citas.</p>`.
  - Añadir `aria-hidden="true"` al icono `<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />`.
- **Líneas (`wc -l`):** `93` líneas → `~114` líneas (Límite componente `.tsx`: `<= 150`).

### Paso 5 — Actualizar `ConfiguracionForm.tsx` y `ConfiguracionTabSuscripcion.tsx`
- **Archivo 1:** [apps/web/components/negocio/configuracion/ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx#L108-L122)
  - Pasar `estaVencida={suscripcionData?.data.esta_vencida}` a `<ConfiguracionTabSuscripcion ... />`.
  - **Líneas (`wc -l`):** `142` líneas → `143` líneas (Límite componente `.tsx`: `<= 150`).
- **Archivo 2:** [apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx#L7-L127)
  - Añadir `estaVencida?: boolean;` a `ConfiguracionTabSuscripcionProps`.
  - Si `estaVencida === true` y `estadoSuscripcion === "trialing"`, resolver `statusBadge = { label: "Prueba vencida", variant: "danger" as const }`; si `estaVencida === true` y `estadoSuscripcion === "active" || estadoSuscripcion === "activa" || estadoSuscripcion === "past_due"`, resolver `{ label: "Suscripción vencida", variant: "danger" as const }`.
  - Renderizar aviso inline con `role="status"` cuando `estaVencida === true` y añadir `aria-hidden="true"` a los iconos decorativos (`Sparkles`, `CreditCard`, `ExternalLink`, `Check`).
  - **Líneas (`wc -l`):** `127` líneas → `~141` líneas (Límite componente `.tsx`: `<= 150`).

### Paso 6 — Actualizar y ampliar pruebas unitarias focales
- **[apps/web/tests/citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts#L293-L303):**
  - En `describe("GET /api/negocio/citas")`: verificar que `GET /api/negocio/citas` retorna `200 OK` con las citas del negocio en modo lectura aun cuando `assertActiveSubscription` rechazaría con `SubscriptionExpiredError`.
  - En `describe("POST /api/negocio/citas")`: añadir test explícito `"debería retornar 402 SUBSCRIPTION_EXPIRED si la suscripción del negocio ha expirado"` (complementando el test de `402` ya existente en `describe("PATCH /api/negocio/citas")`).
- **[apps/web/tests/payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts):**
  - Añadir aserción en `getSubscriptionUsage` verificando que cuando `estado === "trialing"` con `trial_ends_at` en el pasado (incluso si `current_period_end` fuera futuro) o `estado === "active"` con `current_period_end` en el pasado, `esta_vencida` es `true` y `dias_restantes` es `0`.
- **[apps/web/tests/configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx) y [apps/web/tests/dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx):**
  - Conservar intactos todos los casos existentes (`estaVencida` omitido o `false`) y agregar aserciones para `estaVencida={true}` con `estado="trialing"` verificando que renderiza `"Prueba vencida"` y el aviso `role="status"`.

---

### Modern Web Guidance

- **`color`**: Reemplacé el estado ambiguo donde un trial vencido mantenía un badge verde/informativo por una variante semántica `danger` acompañada de la etiqueta explícita `"Prueba vencida"` y un bloque textual explicativo, evitando que el usuario dependa solo del color para identificar el bloqueo (`"Do not denote success/errors ONLY with color. Use icons or text (WCAG 1.4.1 Use of Color)."`).
- **`accessibility`**: Añadí `aria-hidden="true"` a los iconos SVG decorativos de las tarjetas de suscripción y expuse el mensaje contextual de expiración mediante `role="status"` para que los lectores de pantalla anuncien el estado sin robar el foco del teclado (`"Apply aria-hidden="true" to decorative <svg> elements to prevent screen readers from announcing them."`).
- **`html`**: Estructuré la tarjeta de suscripción para que tanto el badge como el texto de estado y el llamado a la acción comuniquen semánticamente la expiración del plan sin depender exclusivamente del estilo visual (`"DON'T convey state, interaction, or information using color alone."`).
