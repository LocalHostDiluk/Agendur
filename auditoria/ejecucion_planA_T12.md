# Ejecución de Tarea `T12` — Plan A (Lote 3)

- **IDs de auditoría resueltos:** `INC-13` (puntos 1, 2 y 3: cobertura unitaria de route handlers críticos; el punto 4 de roles en `citas-api.test.ts` corresponde a `T9`)
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L578-L604)

## 1. Cambios implementados

1. **Archivo creado:** [route-handlers-coverage.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/route-handlers-coverage.test.ts) (1,443 líneas, 19 casos `it`, sin `mock.module` global; todos los `spyOn` y variables de entorno temporales se restauran en `afterEach` mediante `createRestorerRegistry()` y se inicializa `getAdminClient()` en `beforeAll` para evitar contaminar `cachedAdminClient`).
2. **`POST /api/auth/business` ([apps/web/app/api/auth/business/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/auth/business/route.ts), líneas 220–407):**
   - Rechazo `403` cuando el header `Origin` difiere de `new URL(request.url).origin` o falta (sin invocar `createClient`).
   - Rechazo `401` cuando `auth.getUser()` no devuelve sesión activa.
   - Rechazo `403` cuando el `negocioId` enviado no pertenece a `listNegocioAccess(user)` (verificando que `cookies().set` no se invoque).
   - Éxito `200` cuando el usuario tiene acceso al `negocioId`, verificando la escritura de la cookie `agendur_business` con `httpOnly: true`, `sameSite: "lax"`, `path: "/"` y `maxAge: 7 * 86400`.
3. **`GET`, `PUT` y `DELETE /api/negocio/horarios-especiales` ([apps/web/app/api/negocio/horarios-especiales/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/horarios-especiales/route.ts), líneas 409–996):**
   - `GET 200` para `tipo=profesional` consultando `excepciones_horario_profesional` y mapeando `hora_inicio` → `inicio` y `hora_fin` → `fin`.
   - `GET 404` cuando el recurso no existe o no pertenece al negocio, y cuando queda fuera del alcance `sucursalIds`/`sucursalId` (`receptionist`) o `profesionalIds`/`profesionalId` (`professional`).
   - `GET 403` ante `NegocioAccessError` (`code: "BUSINESS_ACCESS_DENIED"`) ejecutando `resolveNegocioAccess()` real con cuenta sin negocio activo.
   - `PUT 200` invocando `rpc("replace_special_schedule", ...)` tanto para bloques horarios válidos (ordenados por `parseSpecialSchedule` y con `motivo` recortado) como para cierre total (`cerrado: true`, `bloques: []`).
   - `PUT 404` cuando el recurso no pertenece al negocio (sin invocar `rpc`) y `PUT 403` cuando el rol (`receptionist` o `professional`) carece de `branches:write` vía `requireNegocioAccess("branches:write")` real.
   - `DELETE 200` eliminando excepciones en `excepciones_horario_sucursal` y `excepciones_horario_profesional` por `tipo`, `recursoId` y `fecha` válida; `DELETE 400` cuando falta `fecha`; `DELETE 404` cuando el recurso no pertenece al negocio (sin invocar `delete`) y `DELETE 403` sin `branches:write`.
4. **`GET/POST /api/negocio/suscripcion` y `POST /api/negocio/suscripcion/portal` ([suscripcion/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/suscripcion/route.ts) y [portal/route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/suscripcion/portal/route.ts), líneas 998–1442):**
   - `GET /api/negocio/suscripcion 200` retornando `{ success: true, ok: true, data: { negocio, suscripcion, sucursales_usadas, sucursales_creadas, sucursales_limite, sucursales_disponibles, profesionales_usados, profesionales_limite, profesionales_disponibles, esta_vencida, dias_restantes } }`, `404` cuando el negocio no existe y `403` cuando el rol (`manager`) carece de `billing:read`.
   - `POST /api/negocio/suscripcion 200` con pasarelas `manual` y `transferencia` ejecutando `ManualGatewayAdapter.prototype.createCheckoutSession` (`estado: "pending_confirmation"`, `sessionId` `manual_pending_*`, `redirectUrl` sanitizado); `200` con pasarela `stripe` retornando `{ checkoutUrl, sessionId }` y validando sanitización de `successUrl`/`cancelUrl`; `400` ante `INVALID_PLAN`, `INVALID_INTERVAL` e `INVALID_GATEWAY`; y `404` si el negocio no existe.
   - `POST /api/negocio/suscripcion/portal 200` validando sanitización de `returnUrl` (URL absoluta mismo origen y ruta relativa permitidas; orígenes externos/maliciosos `https://evil.example/...`, `//evil.example/...` y `javascript:alert(1)` redirigidos al fallback `${origin}/dashboard`) y `400` cuando la suscripción es nula o carece de `customer_external_id` sin invocar a Stripe.

## 2. Archivos tocados

| Archivo | Estado | Líneas |
|---|---|---:|
| [apps/web/tests/route-handlers-coverage.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/route-handlers-coverage.test.ts) | Creado | 1443 |
| [auditoria/ejecucion_planA_T12.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T12.md) | Creado | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/route-handlers-coverage.test.ts && bun test tests/route-handlers-coverage.test.ts tests/payments.test.ts tests/horarios-especiales.test.ts tests/auth.test.ts && bunx tsc --noEmit && bun run lint`:
   - `bun test tests/route-handlers-coverage.test.ts`: **19 pass, 0 fail, 103 expect() calls**.
   - `bun test` (4 archivos combinados): **90 pass, 0 fail, 430 expect() calls** (exit `0`, sin fugas entre suites).
   - `bunx tsc --noEmit`: **exit 0** (`0` errores en todo el proyecto).
   - `bun run lint`: **exit 0** (`0 errors, 3 warnings` en archivos ajenos a `T12`).
2. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bunx eslint tests/route-handlers-coverage.test.ts && git diff --check tests/route-handlers-coverage.test.ts`:
   - **exit 0** (`0 errors, 0 warnings`).
