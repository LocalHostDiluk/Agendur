# Cierre del Plan A (`PLAN_A_INCOMPLETO`) e Inventario `C. MEJORABLE`

- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur`
- **Fecha de cierre:** 2026-11-21
- **Checkpoint / rama de respaldo previa al Plan A:** `backup-pre-plan-a-incompleto` (commit `ef9d8d2`)
- **Documentos base:**
  - [AUDITORIA.md](file:///home/localhostdiluk/Escritorio/Agendur/AUDITORIA.md)
  - [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md)
  - [revision_plan_a_ronda2.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/revision_plan_a_ronda2.md)
  - [cierre_plan_b.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_b.md)

---

## 1. Resumen de Cierre del Plan A (`T1`–`T13`)

La ejecución del Plan A (`A. INCOMPLETO`: `INC-01`..`INC-18`) finalizó en **Ronda 2** con veredicto **`13 APROBADA / 0 RECHAZADA`** sobre **`90` archivos rastreados modificados** y **`8` archivos nuevos** respecto a `backup-pre-plan-a-incompleto` (`ef9d8d2`):
- `.env.example`
- `apps/web/components/negocio/configuracion/ConfiguracionPlanesSelector.tsx`
- `apps/web/instrumentation-client.ts`
- `apps/web/lib/utils/sentry-scrub.ts`
- `apps/web/tests/critical-hooks.test.tsx`
- `apps/web/tests/login-ui.test.tsx`
- `apps/web/tests/route-handlers-coverage.test.ts`
- `apps/web/tests/sentry-config.test.ts`

### Línea base local verificada tras Plan A (`Ronda 2`)

| Verificación | Resultado exacto observado |
|---|---|
| `bun run typecheck` | `exit 0` (`next typegen && tsc --noEmit`, `0` errores) |
| `bun run lint` | `exit 0` (`0` errors, `3` warnings preexistentes en `Modal.tsx:36`, `use-shell-actions.ts:47`, `dashboard-visual-alignment.test.tsx:15`) |
| `bun test` (3 corridas consecutivas sin caché en `apps/web`) | `exit 0` — **`597 pass, 0 fail`, `3,418 expect()` en `51` archivos** (`3.90s`, `3.89s`, `3.93s`; `0` flakiness; ejecutada con mocks locales y `NODE_ENV=test`) |
| Aislamiento `mock.module` y cruce `T7`/`T13` | `processing-overlay.test.tsx + realtime.test.ts` → **`21/21`** (`94 expect()`); `errors.test.tsx + realtime.test.ts` → **`20/20`** (`102 expect()`); cruce `T7`/`T13` → **`61/61`** (`398 expect()`) |
| `bun run build` (offline) | `exit 0` (`Next.js 16.3.4 (Turbopack)`, `42/42` rutas, `Compiled successfully in 1887ms`) |
| Grafo de imports (`Tarjan SCC`) | **`0` ciclos (`0` SCC)** en `444` archivos runtime `.ts`/`.tsx` no-test de `apps/web` |
| Límites de líneas (`wc -l`) | **`0` violaciones** frente a `REGLAS_FRONTEND.md §1` y `REGLAS_BACKEND.md §1` (`ConfirmDialog.tsx` 575L exento en `components/ui/**`; `servicio.ts` `248 <= 250`, `citas-negocio.ts` `245 <= 250`) |
| `git diff --check` | `exit 0` (salida vacía, sin errores de formato ni conflictos) |
| Marcadores y frontera cliente/servidor | `0` `console.log` en `apps/web/lib/`, `0` UUIDs nulos `"00000000-0000-0000-0000-000000000000"` en `lib/`, `0` `<PendingField>`/`"Por completar:"` en `Legal*.tsx`, `0` `@ts-ignore`/`: any`/`as any` añadidos, `0` imports `supabase/{admin,server}` en `components/` o `lib/hooks/` |
| Navegador real (Playwright E2E) | **`estado desconocido`** (`NO_SYSTEM_CHROME`, `NO_MS_PLAYWRIGHT_CACHE`) |
| SQL pendiente / Sentry / Auth SMTP / Red (`bun audit`) | **`estado desconocido`** (`FOR UPDATE` en 2 RPCs de `20261120120000`, telemetría Sentry en vivo, correos SMTP Auth, Stripe/Turnstile/Redis live y `bun audit --audit-level=high` offline) |

### Conteo consolidado de `A. INCOMPLETO` (`INC-01`..`INC-18`)

| Grupo de estado tras Plan A | Conteo | IDs | Detalle resumido |
|---|---:|---|---|
| **Resueltos en código local (flujos core/legales y cobertura prioritaria)** | **7** | `INC-03`, `INC-06`, `INC-07`, `INC-11`, `INC-13`, `INC-14`, `INC-15` | Horarios semanales en UI (`INC-03`), `/api/negocio/personal` (`INC-06`), `POST /api/negocio/citas` + profesional/disponibilidad real (`INC-07`), legales definitivos (`INC-11`), cobertura route handlers `T8`/`T9`/`T12` (`INC-13`), 7 hooks críticos `T13` (`INC-14`) y `PATCH` sedes + edición servicios (`INC-15`). |
| **Resueltos bajo recorte MVP (`OPI-01`)** | **5** | `INC-01`, `INC-02`, `INC-04`, `INC-10`, `INC-16` | `/pagos` y `/reportes` deshabilitados `"Pronto"` con banners simulados (`INC-01`, `INC-02`), anticipo obligatorio `"Próximamente"` (`INC-04`), WhatsApp sin `console.log`/copy honesto/política cancelación (`INC-10`), retiro de `"en tiempo real"` con `/clientes` y SQL Realtime fuera de MVP (`INC-16`). |
| **Resuelto parcialmente en código local** | **1** | `INC-08` | Campana sin punto falso y buscador `⌘K` conectados; `SidebarBranchSelector` soporta `"Todas las sedes"` y emite `agendur:branch-change`, pero `Dashboard`/`Agendas` aún no escuchan el evento para filtrar globalmente. |
| **Resueltos localmente con validación remota/red en `estado desconocido`** | **5** | `INC-05`, `INC-09`, `INC-12`, `INC-17`, `INC-18` | Selector planes/Stripe Portal (`INC-05`), Google `"Próximamente"` + inline/`resetPasswordForEmail` (`INC-09`), Sentry cliente/PII sin `withSentryConfig` (`INC-12`), `.env.example` + `minimum_password_length = 8` (`INC-17`) y `bun audit` en CI (`INC-18`). |
| **Total `A. INCOMPLETO`** | **18** | `INC-01`..`INC-18` | **18/18 atendidos** según alcance `PLAN_A_INCOMPLETO.md` y estrategia `OPI-01`. |

---

## 2. Riesgos Residuales y Pendientes tras el Cierre del Plan A

1. **Bloque de validación viva en Staging, Red y Navegador (`estado desconocido`):**
   - **SQL pendiente en `20261120120000_wave4_urgent_security_and_schedules.sql`:** recrear con `FOR UPDATE` las 2 RPCs `public.replace_special_schedule` y `public.replace_professional_schedule` (bloqueadas previamente por confirmación interactiva MCP ante `delete from`) y registrar la migración en `supabase_migrations.schema_migrations`; ejecutar `wave3_role_matrix_rollback.sql` y `verify-wave3-remote.ts`.
   - **Navegador real:** correr `bun run test:e2e` con Chromium real sobre todos los flujos nuevos/modificados (`INC-03`, `INC-05`, `INC-06`, `INC-07`, `INC-09`, `INC-10`, `INC-15` y Plan B).
   - **Proveedores externos y red:** comprobar entrega real de eventos y scrubbing PII en Sentry (`INC-12`), envío real de correos de recuperación en Supabase Auth/SMTP y *Leaked Password Protection* en Auth Dashboard (`INC-09`, `INC-17`), Checkout/Customer Portal live de Stripe (`INC-05`, `URG-01`), Turnstile (`URG-02`), Upstash Redis (`URG-17`) y ejecución online de `bun audit --audit-level=high` en CI (`INC-18`).
2. **Riesgo por ausencia de `withSentryConfig` y source maps en build (`INC-12`):**
   - Para mantener `bun run build` 100% offline y no alterar `nextConfig.headers`, se usó `instrumentation-client.ts` sin `withSentryConfig`. En producción, los stack traces de cliente en Sentry llegarán minificados mientras no se suban source maps mediante CLI/CI en línea.
3. **Brechas funcionales menores y observaciones de código heredadas:**
   - **`INC-08` (filtro global de sede):** `use-shell-branch.ts` guarda `agendur_selected_sucursal_id` y emite `agendur:branch-change`, pero ninguna vista del panel (`Dashboard`/`Agendas`) consume aún ese evento; el cambio de sede desde el sidebar solo actualiza el selector visualmente.
   - **`INC-01` (copy residual en `/pagos`):** `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx:15` conserva `"de pasarela en tiempo real."` en el subtítulo descriptivo (mitigado por el badge `"Pronto"` en navegación y el aviso `"Vista previa con datos simulados — Próximamente"`).
   - **`INC-03` (atajo en pestaña Horarios):** `apps/web/app/(negocio)/personal/PersonalView.tsx:98` no pasa la prop `onEditHorario` a `<PersonalHorarios>` (la edición de horario semanal del especialista funciona desde `ModalEditarColaborador` en la pestaña Directorio).
   - **`INC-11` (datos fiscales definitivos):** validar comercialmente si se requiere razón social específica y RFC fiscal en `LegalTermsServiceAndPlans.tsx` y `LegalPrivacyIntroAndRoles.tsx` antes del lanzamiento.
   - **`INC-12` (mocks de test):** `tests/processing-overlay.test.tsx:6-10` y `tests/errors.test.tsx:6-10` reemplazan `@sentry/nextjs` omitiendo `captureRouterTransitionStart`; si se ejecutan en el mismo proceso antes que `sentry-config.test.ts` podría quedar `undefined` en ese orden específico.
   - **`INC-13` (handlers restantes):** `POST /api/auth/login` y `GET /api/negocio/configuracion` continúan sin test unitario happy path `200` directo sobre el route handler.
4. **Capacidades pospuestas deliberadamente fuera del MVP (`OPI-01` / `OPI-04`):**
   - Stripe Connect y exportación contable en `/pagos`, analítica real en `/reportes`, cobro de anticipos en reservas, OAuth con Google, integración real con WhatsApp, autocancelación pública por enlace/token, directorio/API `/clientes`, publicación SQL `supabase_realtime`, hooks secundarios (`25+` hooks) y migración masiva de tests UI desde `renderToStaticMarkup`.

---

## 3. Inventario Exacto de `C. MEJORABLE` (`MEJ-01`..`MEJ-17`) Clasificado según `OPI-04`

> [!NOTE]
> **Criterio `OPI-04` (y `OPI-05`) aplicado tras Plan B y Plan A:**
> - Dos elementos que `OPI-04` recomendaba atender antes de entrega ya quedaron resueltos en **Plan B** (`URG-23`: ciclo SCC de 42 archivos eliminado → `0` ciclos en `444` archivos; `URG-16`: guardas SQL `enforce_subscription_and_quota` en PostgREST aplicadas en remoto `dolpnpuycjfppflcqexe`) y las pruebas prioritarias de hooks críticos (`INC-14`) se resolvieron en **Plan A (`T13`)**.
> - Se clasifican los **17** hallazgos de `C. MEJORABLE` en:
>   - **Bloque recomendado antes de entrega (`9`):** ítems explícitos en `OPI-04`/`OPI-05` (`MEJ-02`, `MEJ-03`, `MEJ-12`, `MEJ-16`), la única severidad `Alta` de la categoría (`MEJ-01`), riesgo de `403` tras proxy inverso (`MEJ-10`) y defectos visibles/accesibilidad de esfuerzo `bajo` en rutas públicas/operativas (`MEJ-13`, `MEJ-14`, `MEJ-17`).
>   - **Bloque candidato a posponer post-lanzamiento (`8`):** refactors transversales de arquitectura, estilos, contratos, esquemas `zod`, CSP compleja y pulido visual (`MEJ-04`, `MEJ-05`, `MEJ-06`, `MEJ-07`, `MEJ-08`, `MEJ-09`, `MEJ-11`, `MEJ-15`) que `OPI-04` recomienda diferir para evitar regresiones en la recta final de 15 días.

### Tabla Maestra (`MEJ-01`..`MEJ-17`)

| ID | Título corto | Sev. / Esf. | Estado real observado tras Plan A | Clasificación (`OPI-04`) | Fundamento técnico |
|---|---|---|---|---|---|
| **`MEJ-01`** | Tests con bypass `NODE_ENV !== "test"` y tolerancia `500` en `auth.test.ts` | `Alta` / `medio` | Pendiente | **Recomendado antes de entrega** | Única severidad `Alta` en `C. MEJORABLE`: `auth.test.ts` acepta `[401, 500]` y `[200, 500]`, pudiendo ocultar regresiones `500` en `/api/auth/{me,logout}`, y faltan pruebas de `429`/Turnstile sin depender de un bypass global por `NODE_ENV=test`. |
| **`MEJ-02`** | Dependencias dev/UI pesadas en prod (`shadcn`, `preline`, `blobatar`) e inconsistencias | `Media` / `bajo` | Pendiente | **Recomendado antes de entrega** | **Explícito en `OPI-04`:** mover `shadcn` fuera de `dependencies` y retirar `preline` (`0` usos `data-hs-`) reduce peso de bundle e hidratación antes de producción con esfuerzo `bajo`. |
| **`MEJ-03`** | Código muerto y exports huérfanos (`getSucursalesByNegocio`, `ThemeSwitch`, `ProcessingOverlay`, etc.) | `Media` / `bajo` | Pendiente (`servicio.ts` en `248L`) | **Recomendado antes de entrega** | **Explícito en `OPI-04`:** retirar `getSucursalesByNegocio` (actualizando `tests/public-deactivation.test.ts`) deja `servicio.ts` por debajo de `205` líneas y elimina módulos muertos sin riesgo funcional. |
| **`MEJ-04`** | Duplicación interna, `108` `<button>` / `7` tablas / `7` modales manuales y `fetch()` directo | `Media` / `medio` | Pendiente | **Posponer post-lanzamiento** | **Explícito en `OPI-04`:** migrar `108` botones, `7` tablas y `7` diálogos sin falla funcional activa introduce alto volumen de cambios UI antes de entrega. |
| **`MEJ-05`** | 8 `page.tsx` `"use client"`, queries en `components/` y `(negocio)/layout.tsx` acoplado | `Media` / `medio` | Pendiente | **Posponer post-lanzamiento** | Refactor estructural de capas (`REGLAS_FRONTEND.md`) sin impacto en funcionalidad de usuario; alto riesgo de regresión en rutas activas durante la ventana de entrega. |
| **`MEJ-06`** | `46` `outline-none/hidden` sin `focus-visible:`, `154` hex inline y `6` multi-exports | `Media` / `medio` | Pendiente | **Posponer post-lanzamiento** | Limpieza estética/estilística transversal (~25 archivos); conviene ejecutarla como refactor dedicado post-lanzamiento junto con el alineamiento de tokens. |
| **`MEJ-07`** | `26`–`28` funciones backend `> 60` líneas, contratos `{ ok, success }` y `baseline.sql` | `Media` / `medio` | Pendiente (`servicio.ts` ya `<= 250L`) | **Posponer post-lanzamiento** | **Explícito en `OPI-04`:** dividir `26`–`28` funciones largas en backend y homogenizar contratos JSON toca toda la superficie API con beneficio solo de mantenibilidad interna. |
| **`MEJ-08`** | Desfase tipos `Negocio`/`AuthMeResponse`, `slug` vacío, `isClienteNuevo` frágil y baja propietario | `Media` / `medio` | Pendiente | **Posponer post-lanzamiento** | Refactor de contratos internos y compensación transaccional de baja de cuenta; solo conviene extraer como ajuste puntual `generateSlug` si se prioriza en `Plan C`. |
| **`MEJ-09`** | Validación manual sin Zod y errores UUID `22P02` tratados como `500` en Sentry | `Media` / `medio` | Pendiente | **Posponer post-lanzamiento** | Adoptar `zod` transversalmente es refactor amplio; puede mitigarse puntualmente con validación UUID en `citas-negocio.ts` / `asignarServiciosProfesional` si se atiende en pre-entrega. |
| **`MEJ-10`** | Comprobación `Origin` frágil tras proxies inversos (`business`, `account`) y `/\` en `callback` | `Media` / `bajo` | Pendiente (verificado en `business/route.ts:7` y `account/route.ts:8`) | **Recomendado antes de entrega** | Comparar `origin !== new URL(request.url).origin` puede fallar con `403` en producción detrás de proxy TLS/CDN si difiere el origen interno del público; esfuerzo `bajo` y alto impacto operativo. |
| **`MEJ-11`** | Cabeceras HTTP incompletas (`CSP`, `Permissions-Policy`, `poweredByHeader: false`) | `Media` / `medio` | Pendiente | **Posponer post-lanzamiento** | Una `Content-Security-Policy` estricta mal calibrada sin navegador real puede bloquear Stripe, Turnstile o Supabase; requiere validación E2E en staging (`OPI-03`) tras estabilizar el despliegue *(nota: `poweredByHeader: false` sí es trivial)*. |
| **`MEJ-12`** | Warnings ESLint sin `--max-warnings=0`, `eslint-disable` y `window.location.assign` | `Media` / `bajo` | Parcial (bajó de `5` a **`3` warnings** preexistentes) | **Recomendado antes de entrega** | **Explícito en `OPI-05`:** solo restan `3` warnings (`Modal.tsx:36`, `use-shell-actions.ts:47`, `dashboard-visual-alignment.test.tsx:15`); resolverlos y activar `--max-warnings=0` previene regresiones. |
| **`MEJ-13`** | `<div onClick>` sin teclado en Agendas, `ModalNuevoColaborador` `defaultSucursalId`, `PersonalRolesModal` | `Media` / `bajo` | Parcial (errata `use-booking-form.ts:77` ya corregida en Plan B) | **Recomendado antes de entrega** | Esfuerzo `bajo` y mejora directa de accesibilidad por teclado en Agendas y selección inicial de sede al crear colaborador. |
| **`MEJ-14`** | Landing con `"Foto pendiente"`, métricas sin respaldo (`+500`), bloque muerto y `#main-content` | `Media` / `bajo` | Pendiente (verificado `"Foto pendiente"` en `SocialProofMarquee.tsx:59`) | **Recomendado antes de entrega** | **Citado en `OPI-02` Fase 3:** visible en la portada pública `/` antes de lanzamiento; limpiar cajas `"Foto pendiente"`, bloque muerto de precios en `landing-i18n.ts` y conectar `#main-content` toma esfuerzo `bajo`. |
| **`MEJ-15`** | Riesgo de FOUC en `ThemeProvider`, skeletons desalineados y acento fijo en Portal | `Media` / `medio` | Pendiente | **Posponer post-lanzamiento** | Pulido visual y personalización de marca del portal (`accentColor`) sin bloqueo funcional para el MVP *(hardening `try/catch` en `localStorage` es menor)*. |
| **`MEJ-16`** | Docs obsoletos (`README.md`, `SECURITY.MD`, falta `AGENTS.md`/`CLAUDE.md` raíz) | `Media` / `bajo` | Pendiente | **Recomendado antes de entrega** | **Explícito en `OPI-05`:** alinear `README.md`, completar `SECURITY.MD` y enlazar `docs/reglas/*` desde `AGENTS.md`/`CLAUDE.md` en la raíz asegura traspaso limpio y evita regresiones futuras. |
| **`MEJ-17`** | Badges `"Pendiente"`/`"Próximamente"` obsoletos en Agendas y enlaces imprecisos | `Baja` / `bajo` | Pendiente (verificado en `AgendaFilters.tsx:53` y `AgendaViewTabs.tsx:33`) | **Recomendado antes de entrega** | Contradice funciones ya operativas (filtro profesional y vista mensual en `/agendas`) y enlaza `"/"` si falta `negocioSlug`; ajuste trivial (`bajo` esfuerzo) para consistencia UI. |

---

## 4. Agrupación Propuesta para el Siguiente Bloque (Pre-entrega vs Post-lanzamiento)

1. **Bloque Pre-entrega — Estabilización de Despliegue, Validación Staging y `C. MEJORABLE` Prioritario (`OPI-03` + `OPI-04` + `OPI-05`):**
   - **Validación viva obligatoria (`estado desconocido`):** ejecutar SQL `FOR UPDATE` pendiente en las 2 RPCs de `20261120120000`, `wave3_role_matrix_rollback.sql`, `verify-wave3-remote.ts`, E2E Playwright en Chromium real, Sentry/Auth SMTP/Stripe/Turnstile/Redis live y `bun audit --audit-level=high` online.
   - **Cierres residuales puntuales de `INC-*`:** suscriptor de sucursal a `agendur:branch-change` (`INC-08`), subtítulo residual en `PagosHeaderBanner.tsx:15` (`INC-01`), confirmación legal de razón social/RFC (`INC-11`).
   - **Bloque `MEJ-*` recomendado antes de entrega (`9` ítems):** `MEJ-01`, `MEJ-02`, `MEJ-03`, `MEJ-10`, `MEJ-12`, `MEJ-13`, `MEJ-14`, `MEJ-16`, `MEJ-17`.
2. **Bloque Post-lanzamiento — Deuda Estructural y Evolución de Producto (`OPI-04` + recortes `OPI-01`):**
   - **Refactors diferidos (`8` ítems `MEJ-*`):** `MEJ-04`, `MEJ-05`, `MEJ-06`, `MEJ-07`, `MEJ-08`, `MEJ-09`, `MEJ-11` (CSP completa), `MEJ-15`.
   - **Módulos funcionales diferidos (`OPI-01`):** `/pagos` real (Stripe Connect), `/reportes` dinámicos, cobro de anticipos en reservas, Google OAuth, integración WhatsApp, autocancelación cliente, directorio `/clientes`, publicación SQL `supabase_realtime` y expansión de tests UI/hooks secundarios (`INC-13`, `INC-14`).
