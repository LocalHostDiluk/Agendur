# Plan de Implementación — Categoría A (`INCOMPLETO`: `INC-01`..`INC-18`)

- **Proyecto:** `/home/localhostdiluk/Escritorio/Agendur`
- **Documentos fuente:**
  - [AUDITORIA.md](file:///home/localhostdiluk/Escritorio/Agendur/AUDITORIA.md) (sección `A. INCOMPLETO`: `INC-01` a `INC-18`, más `OPI-01`)
  - [cierre_plan_b.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/cierre_plan_b.md)
- **Reglas de ingeniería aplicables:**
  - [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) (§1 límites de líneas: `page.tsx`/`layout.tsx`/`loading.tsx` `<= 100`, componentes `.tsx` `<= 150`, hooks/utils `.ts` `<= 100`)
  - [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md) (§1 límites de líneas: `app/api/**/route.ts` `<= 150`, módulos backend `<= 250`, funciones `<= 60`)
- **Horizonte objetivo:** Entrega de producción en máximo 15 días

---

## Objetivo y Alcance del Plan (Categoría A. INCOMPLETO: INC-01..INC-18)

Este plan define la ejecución técnica completa, organizada en **3 lotes secuenciales de tareas paralelizables con 0 colisiones de archivos** (`T1` a `T13`), para resolver la totalidad de los **18 hallazgos de la categoría `A. INCOMPLETO` (`INC-01`..`INC-18`)** bajo la estrategia aprobada `OPI-01` tras el cierre del Plan B (`511 pass, 0 fail`, build offline `42/42` rutas):

1. **Línea 1 — Recorte MVP y Honestidad de UI (`OPI-01`: `INC-01`, `INC-02`, `INC-04`, `INC-08`, `INC-09`, `INC-10`, `INC-16`):**
   - **`INC-01` y `INC-02` (`/pagos` y `/reportes` 100% simulados):** En `shell-navigation.ts` y `MobileNavigation.tsx`, marcar `/pagos` y `/reportes` con `disabled: true, badge: "Pronto"` (alineado con `README.md`); redirigir los enlaces `"Mejorar plan o gestionar"` de `DashboardSubscriptionCard.tsx` y `"Ver Pagos y Facturación"` de `DashboardIngresosChart.tsx` a `/configuracion?tab=suscripcion`; y en las vistas `/pagos` (`PagosHeaderBanner.tsx`) y `/reportes` (`ReportesHeaderFilters.tsx`) mostrar un aviso visible `"Vista previa con datos simulados — Próximamente"` manteniendo compatibilidad con sus suites unitarias.
   - **`INC-04` (Anticipo obligatorio sin pasarela en portal):** En `ConfiguracionTabHorarios.tsx`, deshabilitar el switch y controles de porcentaje de anticipo obligatorio en línea con `<PendingBadge label="Próximamente" />` y `disabled`.
   - **`INC-08` (Controles del Shell):** En `use-shell-header.ts` y `HeaderNotifications.tsx`, iniciar `hasUnreadNotifications = false` (eliminando el punto naranja `bg-flame` falso por defecto); en `HeaderSearchOverlay.tsx`, `Header.tsx` y `use-shell-header.ts`, conectar búsqueda rápida real de secciones del panel para navegar al pulsar `Enter` o clic; y en `SidebarBranchSelector.tsx`, `SidebarBranchDropdown.tsx` y `use-shell-branch.ts`, conectar el filtro/alcance de sucursal activa (con opción `"Todas las sedes"` e indicador claro de sede activa).
   - **`INC-09` (`/login`):** En `app/(auth)/login/page.tsx`, deshabilitar el botón `"Continuar con Google"` con badge `"Próximamente"`; en `use-login-form.ts` y `LoginFormFields.tsx`, validar y renderizar `emailError` y `passwordError` inline y dotar a `"¿Olvidaste tu contraseña?"` de acción real de solicitud/orientación de recuperación.
   - **`INC-10` (Stub de WhatsApp y confirmación/cancelación en portal):** En `whatsapp-service.ts`, eliminar el `console.log` en producción devolviendo `{ enviado: false, idMensaje: "" }` cuando no exista proveedor configurado; actualizar los textos en `use-cita-drawer-state.ts`, `ConfirmDialog.tsx`, `BookingStepDatos.tsx` y `BookingConfirmation.tsx` para no prometer envíos automáticos por WhatsApp ni declarar `"¡Listo! Tu cita está confirmada."` cuando la cita nace en `pendiente_pago`, y mostrar en `BookingConfirmation.tsx` la `negocio.politica_cancelacion` real del negocio.
   - **`INC-16` (Realtime huérfano):** En `DashboardCitas.tsx:43`, retirar la promesa `"en tiempo real"`.

2. **Línea 2 — Flujos Operativos Core y Legales (`INC-03` UI, `INC-05`, `INC-06`, `INC-07`, `INC-11`, `INC-15`):**
   - **`INC-03` (UI de horarios semanales):** Conectar `GET/PUT /api/negocio/sucursales/horarios` y `GET/PUT /api/negocio/profesionales/horarios` mediante `use-negocio-horarios.ts` en `PersonalHorarios.tsx`, `PersonalHorarioRow.tsx`, `ModalEditarColaborador.tsx` (`use-modal-colaborador-edit.ts`) y en la edición de sucursal en `/sucursales`, permitiendo editar y guardar horarios semanales reales de sedes y especialistas.
   - **`INC-05` (UI de contratación y upgrade de suscripciones):** Conectar `POST /api/negocio/suscripcion` en `ConfiguracionTabSuscripcion.tsx`, `ConfiguracionPlanesSelector.tsx` y `use-configuracion-portal.ts` para contratar/mejorar plan (`Starter`, `Pro`, solicitud `Business`), y mostrar el botón de portal Stripe (`POST /api/negocio/suscripcion/portal`) únicamente cuando `suscripcion?.customer_external_id` exista.
   - **`INC-06` (`/api/negocio/personal` en frontend):** Conectar `GET/POST/PATCH /api/negocio/personal` en `ConfiguracionTabUsuarios.tsx`, `ConfiguracionForm.tsx`, `use-negocio-queries.ts` y `use-negocio-mutations.ts` para listar colaboradores reales y vincular o cambiar rol (`manager`, `receptionist`, `professional`) y estado activo cuando el usuario posee `staff:write`.
   - **`INC-07` (Cita manual autenticada con profesional y disponibilidad real):** Implementar `POST /api/negocio/citas` autenticado (`appointments:write`) en `app/api/negocio/citas/route.ts` y `lib/backend/reservas/citas-negocio.ts`; en `ModalNuevaCitaManual.tsx`, `ModalCitaManualScheduleFields.tsx`, `use-cita-manual-form.ts`, `use-negocio-citas.ts` y `cita-manual-helpers.ts`, añadir selector de profesional elegible, fecha por defecto en `negocio.zona_horaria`, consulta de disponibilidad real, eliminación del fallback UUID nulo `"00000000-0000-0000-0000-000000000000"` y envío a `POST /api/negocio/citas`.
   - **`INC-11` (Documentos legales definitivos y fallbacks):** Corregir en `lib/backend/auth/validar-registro.ts:142-143` los fallbacks `/terminos` y `/privacidad` a `/legal/terminos` y `/legal/privacidad`; reemplazar los 6 `<PendingField>` en `components/landing/Legal*.tsx` por cláusulas completas sin etiquetas `"Por completar:"`, habilitar indexación en `/legal/terminos` y `/legal/privacidad` y retirar menciones a WhatsApp/anticipos/Realtime como funciones activas.
   - **`INC-15` (Edición de sucursales y servicios):** Implementar `PATCH /api/negocio/sucursales` en `app/api/negocio/sucursales/route.ts` y `lib/backend/sucursales/servicio.ts` (edición de datos y activar/pausar `activa` respetando matriz y cuota de plan), y añadir acción y modal de edición para sucursales y servicios en `SucursalesBranchRow.tsx`, `SucursalesBranchCard.tsx`, `SucursalesServiceRow.tsx`, `SucursalesServiceCard.tsx`, `SucursalesModals.tsx`, `ModalNuevaSucursal.tsx` y `ModalNuevoServicio.tsx`.

3. **Línea 3 — Hardening, Configuración y Cobertura de Tests (`INC-12`, `INC-13`, `INC-14`, `INC-17`, `INC-18`):**
   - **`INC-12` (Sentry cliente y scrubbing PII):** Crear `apps/web/instrumentation-client.ts` y `apps/web/lib/utils/sentry-scrub.ts`, usar `NEXT_PUBLIC_SENTRY_DSN || SENTRY_DSN`, ajustar `tracesSampleRate` por entorno (`0.1` en producción, `1.0` en desarrollo) y añadir `beforeSend`/`beforeBreadcrumb` con scrubbing PII (cookies, tokens, emails, teléfonos) en `sentry.{client,server,edge}.config.ts`, manteniendo `bun run build` offline con `exit 0`.
   - **`INC-17` y `INC-18` (`.env.example`, Auth local y SCA en CI):** Crear `.env.example` documentado en la raíz, ajustar `minimum_password_length = 8` en `supabase/config.toml` y añadir paso de auditoría SCA en `.github/workflows/ci.yml`.
   - **`INC-13` y `INC-14` (Cobertura unitaria de route handlers y hooks críticos):** Añadir pruebas unitarias para `POST /api/auth/business`, handlers HTTP `GET/PUT/DELETE /api/negocio/horarios-especiales`, `GET/POST /api/negocio/suscripcion` y `portal` (`200`/`400`), roles `receptionist`/`professional` en `citas-api.test.ts`, y tests directos de comportamiento para los 7 hooks críticos (`use-booking-wizard`, `use-booking-form`, `use-cita-manual-form`, `use-configuracion-form`, `use-personal-mutations`, `use-login-form`, `use-onboarding-form`).

---

## User Review Required

> [!IMPORTANT]
> **Compatibilidad Estricta de Tests Existentes al Deshabilitar Módulos Mock (`INC-01`, `INC-02`, `INC-08`, `INC-10`):**
> - Las rutas `/pagos` y `/reportes` se deshabilitan en navegación (`disabled: true, badge: "Pronto"` en `shell-navigation.ts` y `MobileNavigation.tsx`), pero sus páginas siguen renderizando sus componentes para acceso directo o previsualización con el banner `"Vista previa con datos simulados — Próximamente"`, actualizando en paralelo `tests/pagos.test.tsx`, `tests/reportes.test.tsx`, `tests/extended-views.test.tsx`, `tests/shell.test.ts` y `tests/shell-navigation.test.tsx`.
> - En `SidebarNav.tsx`, los ítems con `disabled: true` incluirán el atributo `data-href={item.href}` junto con `aria-disabled="true"` para preservar la trazabilidad del destino de cada módulo en las pruebas RBAC de `tests/personal.test.tsx`.
> - Al cambiar `enviarNotificacionWhatsApp` (`whatsapp-service.ts`) para que devuelva `{ enviado: false, idMensaje: "" }` sin `console.log` cuando no exista proveedor configurado, y al actualizar el copy de `ConfirmDialog.tsx` (`cancelar_cita`), la Tarea `T4` actualizará las aserciones correspondientes en `tests/payments.test.ts:658` y `tests/confirm-dialog.test.tsx:142`.

> [!WARNING]
> **Textos Legales Definitivos en `/legal/terminos` y `/legal/privacidad` (`INC-11` — Tarea `T5`):**
> Se reemplazarán los 6 bloques `<PendingField>` (`"Por completar:"`) por cláusulas operativas completas bajo legislación mexicana (LFPDPPP, Código de Comercio y LFPC, jurisdicción en Ciudad de México, bloqueo de 12 meses previo a supresión tras baja de cuenta, SLA objetivo 99.5% y límite de responsabilidad de 3 meses). Si la razón social o domicilio fiscal específico del contribuyente debe figurar con un RFC determinado antes del lanzamiento, podrá parametrizarse o ajustarse en `LegalTermsServiceAndPlans.tsx` y `LegalPrivacyIntroAndRoles.tsx`.

> [!CAUTION]
> **Respeto Estricto a Límites de Líneas (`REGLAS_FRONTEND.md` §1 y `REGLAS_BACKEND.md` §1):**
> Varios archivos a intervenir se encuentran cerca de su límite reglamentario (`SidebarBranchSelector.tsx`: 145/150, `BookingStepDatos.tsx`: 145/150, `ConfiguracionTabSuscripcion.tsx`: 143/150, `ConfiguracionForm.tsx`: 143/150, `use-configuracion-form.ts`: 99/100, `use-cita-manual-form.ts`: 99/100, `lib/backend/sucursales/servicio.ts`: 216/250). Cada tarea incluye la instrucción obligatoria de extracción o compactación y verificación con `wc -l` para garantizar **0 violaciones de tamaño**.

---

## Orden de Ejecución y Agrupación en Lotes Sin Colisión de Archivos

El plan se estructura en **3 lotes secuenciales** (`Lote 1` → `Lote 2` → `Lote 3`). Ningún archivo —incluyendo archivos de código fuente, barrels `index.ts` y archivos de test— es tocado por más de una tarea ni dentro del mismo lote ni entre lotes distintos (**colisión cero intra-lote e inter-lote**).

```mermaid
flowchart TD
  subgraph L1["Lote 1: Recorte MVP, Honestidad UI, Legales y Horarios en Personal (Paralelo)"]
    T1["T1: INC-01, INC-02, INC-16\nBanners Simulación /pagos y /reportes y Enlaces Dashboard"]
    T2["T2: INC-01, INC-02, INC-08\nNav 'Pronto', Campana, Buscador ⌘K y Selector Sucursal"]
    T3["T3: INC-09\nLogin: Google Próximamente, Errores Inline y Reset Password"]
    T4["T4: INC-10\nWhatsApp Stub sin console.log, Copy Honesto y Política en Portal"]
    T5["T5: INC-11\nDocumentos Legales sin PendingField y Fallbacks /legal/*"]
    T6["T6: INC-03 (Personal)\nHooks Horarios Semanales y UI en PersonalHorarios / ModalEditar"]
  end

  subgraph L2["Lote 2: Flujos Operativos Core en Configuración, Sucursales y Agendas (Paralelo)"]
    T7["T7: INC-04, INC-05, INC-06\nConfiguración: Anticipo Disabled, Upgrade Plan y Usuarios /personal"]
    T8["T8: INC-15, INC-03 (Sucursales)\nPATCH /api/negocio/sucursales y Modales Edición Sede/Servicio"]
    T9["T9: INC-07, INC-13 (Citas RBAC)\nPOST /api/negocio/citas, Profesional/Cupo Real en Cita Manual"]
  end

  subgraph L3["Lote 3: Hardening Sentry PII, Config/CI y Cobertura Unitaria (Paralelo)"]
    T10["T10: INC-12\ninstrumentation-client.ts y Scrubbing PII en Sentry"]
    T11["T11: INC-17, INC-18\n.env.example, supabase/config.toml y SCA en CI"]
    T12["T12: INC-13\nTests Unitarios Route Handlers (business, horarios-esp, suscripcion)"]
    T13["T13: INC-14\nTests Unitarios Directos de los 7 Hooks Críticos"]
  end

  L1 --> L2
  L2 --> L3
```

### Matriz de Verificación de 0 Colisiones de Archivos por Lote

| Lote | Tarea | IDs de Auditoría | Archivos Exclusivos de la Tarea | ¿Colisión Intra-Lote / Inter-Lote? |
|---|---|---|---|---|
| **Lote 1** | **T1** | `INC-01`, `INC-02`, `INC-16` | `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx`, `apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx`, `apps/web/components/negocio/dashboard/{DashboardSubscriptionCard,DashboardIngresosChart,DashboardCitas}.tsx`, `apps/web/tests/{pagos,reportes,extended-views,dashboard-views}.test.tsx` | **0 colisiones** |
| **Lote 1** | **T2** | `INC-01`, `INC-02`, `INC-08` | `apps/web/lib/utils/shell-navigation.ts`, `apps/web/components/negocio/shell/{SidebarNav,MobileNavigation,Header,HeaderNotifications,HeaderSearchOverlay,SidebarBranchSelector,SidebarBranchDropdown}.tsx`, `apps/web/lib/hooks/{use-shell-header,use-shell-branch}.ts`, `apps/web/tests/{shell.test.ts,shell-navigation.test.tsx}` | **0 colisiones** |
| **Lote 1** | **T3** | `INC-09` | `apps/web/app/(auth)/login/page.tsx`, `apps/web/components/auth/LoginFormFields.tsx`, `apps/web/lib/hooks/use-login-form.ts`, `apps/web/tests/login-ui.test.tsx` (`[NEW]`) | **0 colisiones** |
| **Lote 1** | **T4** | `INC-10` | `apps/web/lib/backend/notificaciones/whatsapp-service.ts`, `apps/web/lib/hooks/use-cita-drawer-state.ts`, `apps/web/components/ui/ConfirmDialog.tsx`, `apps/web/components/cliente/{BookingStepDatos,BookingConfirmation}.tsx`, `apps/web/tests/{confirm-dialog.test.tsx,payments.test.ts}` | **0 colisiones** |
| **Lote 1** | **T5** | `INC-11` | `apps/web/lib/backend/auth/validar-registro.ts`, `apps/web/app/(landing)/legal/{terminos,privacidad}/page.tsx`, `apps/web/components/landing/{LegalDraftShell,LegalTermsServiceAndPlans,LegalTermsConductAndLaw,LegalPrivacyIntroAndRoles,LegalPrivacyDataAndPurposes,LegalPrivacyProcessorsAndCookies,LegalPrivacyArcoAndSecurity}.tsx`, `apps/web/tests/landing.test.ts` | **0 colisiones** |
| **Lote 1** | **T6** | `INC-03` (Personal) | `apps/web/lib/hooks/use-negocio-horarios.ts`, `apps/web/components/negocio/personal/{PersonalHorarios,PersonalHorarioRow}.tsx`, `apps/web/components/negocio/modales/ModalEditarColaborador.tsx`, `apps/web/lib/hooks/use-modal-colaborador-edit.ts`, `apps/web/tests/personal.test.tsx` | **0 colisiones** |
| **Lote 2** | **T7** | `INC-04`, `INC-05`, `INC-06` | `apps/web/components/negocio/configuracion/{ConfiguracionTabHorarios,ConfiguracionTabSuscripcion,ConfiguracionPlanesSelector,ConfiguracionTabUsuarios,ConfiguracionForm,index}.{tsx,ts}`, `apps/web/lib/hooks/{use-configuracion-portal,use-configuracion-form,use-negocio-queries,use-negocio-mutations}.ts`, `apps/web/tests/configuracion.test.tsx` | **0 colisiones** |
| **Lote 2** | **T8** | `INC-15`, `INC-03` (Sucursales) | `apps/web/app/api/negocio/sucursales/route.ts`, `apps/web/lib/backend/sucursales/servicio.ts`, `apps/web/app/(negocio)/sucursales/page.tsx`, `apps/web/components/negocio/sucursales/{SucursalesBranchList,SucursalesBranchRow,SucursalesBranchCard,SucursalesServiceCatalog,SucursalesServiceRow,SucursalesServiceCard,SucursalesModals}.tsx`, `apps/web/components/negocio/modales/{ModalNuevaSucursal,ModalNuevoServicio}.tsx`, `apps/web/lib/hooks/{use-modal-sucursal-form,use-modal-servicio-form,use-sucursales-mutations}.ts`, `apps/web/tests/sucursales-servicios.test.tsx` | **0 colisiones** |
| **Lote 2** | **T9** | `INC-07`, `INC-13` (Citas RBAC) | `apps/web/app/api/negocio/citas/route.ts`, `apps/web/lib/backend/reservas/citas-negocio.ts`, `apps/web/lib/hooks/{use-negocio-citas,use-cita-manual-form}.ts`, `apps/web/lib/utils/cita-manual-helpers.ts`, `apps/web/components/negocio/modales/{ModalNuevaCitaManual,ModalCitaManualScheduleFields}.tsx`, `apps/web/tests/citas-api.test.ts` | **0 colisiones** |
| **Lote 3** | **T10** | `INC-12` | `apps/web/instrumentation-client.ts` (`[NEW]`), `apps/web/lib/utils/sentry-scrub.ts` (`[NEW]`), `apps/web/sentry.{client,server,edge}.config.ts`, `apps/web/tests/sentry-config.test.ts` (`[NEW]`) | **0 colisiones** |
| **Lote 3** | **T11** | `INC-17`, `INC-18` | `.env.example` (`[NEW]`), `supabase/config.toml`, `.github/workflows/ci.yml` | **0 colisiones** |
| **Lote 3** | **T12** | `INC-13` | `apps/web/tests/route-handlers-coverage.test.ts` (`[NEW]`) | **0 colisiones** |
| **Lote 3** | **T13** | `INC-14` | `apps/web/tests/critical-hooks.test.tsx` (`[NEW]`) | **0 colisiones** |

---

## Tareas Numeradas por Lote (Proposed Changes)

### Lote 1 — Recorte MVP, Honestidad de UI, Documentos Legales y Horarios Semanales en Personal

---

#### Tarea `T1` — Avisos de Vista Previa Simulada en `/pagos` y `/reportes`, Redirección de Enlaces de Dashboard a `/configuracion` y Retiro de Copy `"en tiempo real"`
- **IDs de auditoría que resuelve:** `INC-01` (parcial: vista y enlaces Dashboard), `INC-02` (parcial: vista), `INC-16`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [PagosHeaderBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/pagos/PagosHeaderBanner.tsx)
  - `[MODIFY]` [ReportesHeaderFilters.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx)
  - `[MODIFY]` [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx)
  - `[MODIFY]` [DashboardIngresosChart.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardIngresosChart.tsx)
  - `[MODIFY]` [DashboardCitas.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardCitas.tsx)
  - `[MODIFY]` [pagos.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/pagos.test.tsx)
  - `[MODIFY]` [reportes.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/reportes.test.tsx)
  - `[MODIFY]` [extended-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/extended-views.test.tsx)
  - `[MODIFY]` [dashboard-views.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/dashboard-views.test.tsx)
- **Cambios técnicos exactos:**
  1. En `PagosHeaderBanner.tsx` (`INC-01`, máx. 150 líneas):
     - Mantener `<PendingBadge label="Datos Simulados" ... />` y el subtítulo `"Módulo Visual Preliminar de Transacciones"` (requeridos por tests existentes).
     - Reemplazar el indicador falso `"Stripe Connect Activo"` (líneas 52–55) por `"Vista previa con datos simulados — Próximamente"` para no afirmar que Stripe Connect está conectado en producción.
  2. En `ReportesHeaderFilters.tsx` (`INC-02`, máx. 150 líneas):
     - Añadir entre el bloque `Top Header` y la `Barra de Filtros` un banner informativo idéntico en estilo al de `/pagos` (`rounded-2xl border border-dashed border-amber-500/30 bg-amber-500/5 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3`) que incluya `<PendingBadge label="Datos Simulados" tooltip="Módulo de analítica avanzada en preparación" />` y el texto visible `"Vista previa con datos simulados — Próximamente"`.
  3. En `DashboardSubscriptionCard.tsx:84` y `DashboardIngresosChart.tsx:71` (`INC-01`, `INC-05`):
     - Cambiar `<Link href="/pagos" ...>` por `<Link href="/configuracion?tab=suscripcion" ...>` en ambos componentes, conservando los textos de los botones (`"Mejorar plan o gestionar"` y `"Ver Pagos y Facturación"`) para no romper pruebas de snapshot estático.
  4. En `DashboardCitas.tsx:43` (`INC-16`):
     - Cambiar `"Listado de reservaciones de clientes en tiempo real"` por `"Listado de reservaciones recientes y próximas de clientes"`.
  5. En `tests/pagos.test.tsx`, `tests/reportes.test.tsx`, `tests/extended-views.test.tsx` y `tests/dashboard-views.test.tsx`:
     - En `tests/pagos.test.tsx:38` y `tests/extended-views.test.tsx:302`, reemplazar `expect(html).toContain("Stripe Connect Activo")` por `expect(html).toContain("Vista previa con datos simulados — Próximamente")`.
     - En `tests/reportes.test.tsx` y `tests/extended-views.test.tsx`, añadir aserción `expect(html).toContain("Vista previa con datos simulados — Próximamente")`.
     - En `tests/dashboard-views.test.tsx`, verificar que el enlace de `DashboardSubscriptionCard` apunta a `href="/configuracion?tab=suscripcion"` y que `DashboardCitas` no contiene `"en tiempo real"`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/pagos.test.tsx tests/reportes.test.tsx tests/extended-views.test.tsx tests/dashboard-views.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, todas las pruebas en verde y `wc -l` de los 5 componentes modificados `<= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `ReportesHeaderFilters.tsx` tiene actualmente 117 líneas; añadir un banner muy verboso podría acercarlo a 150 líneas.
  - *Mitigación:* Escribir el bloque del banner en 12 líneas JSX limpias para que `ReportesHeaderFilters.tsx` quede en ~129 líneas (`<= 150`).

---

#### Tarea `T2` — Deshabilitación `"Pronto"` de `/pagos` y `/reportes` en Navegación y Conexión Real de Controles del Shell (`⌘K`, Campana y Selector de Sucursal)
- **IDs de auditoría que resuelve:** `INC-01` (navegación), `INC-02` (navegación), `INC-08`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [shell-navigation.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/shell-navigation.ts)
  - `[MODIFY]` [SidebarNav.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarNav.tsx)
  - `[MODIFY]` [MobileNavigation.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/MobileNavigation.tsx)
  - `[MODIFY]` [use-shell-header.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-header.ts)
  - `[MODIFY]` [Header.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/Header.tsx)
  - `[MODIFY]` [HeaderNotifications.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/HeaderNotifications.tsx)
  - `[MODIFY]` [HeaderSearchOverlay.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/HeaderSearchOverlay.tsx)
  - `[MODIFY]` [use-shell-branch.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-branch.ts)
  - `[MODIFY]` [SidebarBranchSelector.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarBranchSelector.tsx)
  - `[MODIFY]` [SidebarBranchDropdown.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/SidebarBranchDropdown.tsx)
  - `[MODIFY]` [shell.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell.test.ts)
  - `[MODIFY]` [shell-navigation.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/shell-navigation.test.tsx)
- **Cambios técnicos exactos:**
  1. En `lib/utils/shell-navigation.ts` (`INC-01`, `INC-02`, máx. 100 líneas):
     - En `navModules`, cambiar los ítems `/pagos` y `/reportes` a `disabled: true, badge: "Pronto"` (en lugar de `disabled: false, badge: "Nuevo"`).
  2. En `components/negocio/shell/SidebarNav.tsx` (`INC-01`, `INC-02`, máx. 150 líneas):
     - En el bloque `if (item.disabled)` (línea 24), añadir `data-href={item.href}` al `<div key={item.name} data-href={item.href} aria-disabled="true" ...>` para conservar el atributo de ruta en el DOM y mantener compatibilidad con los selectores de filtrado por capacidad en `tests/personal.test.tsx`.
  3. En `components/negocio/shell/MobileNavigation.tsx` (`INC-01`, `INC-02`, máx. 150 líneas):
     - Marcar los ítems `"Pagos"` (`/pagos`) y `"Reportes"` (`/reportes`) con `disabled: true, badge: "Pronto"`.
     - Cuando `item.disabled` sea `true`, renderizar un `<div key={item.href} data-href={item.href} aria-disabled="true" aria-label={`${item.name} (${item.badge})`} className="flex flex-col items-center justify-center flex-1 py-1 h-full text-text-muted/60 font-medium opacity-60 cursor-not-allowed select-none">` mostrando el icono, el nombre y una etiqueta `Pronto` (`text-[9px] font-mono`), sin navegar al hacer clic.
  4. En `lib/hooks/use-shell-header.ts`, `Header.tsx`, `HeaderNotifications.tsx` y `HeaderSearchOverlay.tsx` (`INC-08`):
     - En `use-shell-header.ts` (`<= 100` líneas):
       - Cambiar `useState(true)` de `hasUnreadNotifications` a `useState(false)` para no mostrar un punto naranja falso cuando el panel dice `"Todo al día"`.
       - Usar `useRouter()` y calcular `searchResults` filtrando las secciones activas de `navModules` (`!m.disabled`) por `searchQuery.trim().toLowerCase()` (más atajos rápidos como `"Suscripción y facturación"` → `"/configuracion?tab=suscripcion"` y `"Horarios semanales"` → `"/personal"`).
       - Añadir `handleSearchSubmit(href?: string)` que navegue con `router.push(href || searchResults[0]?.href)` y llame a `closeSearch()`.
     - En `HeaderSearchOverlay.tsx` (`<= 150` líneas) y `Header.tsx` (`<= 150` líneas):
       - Pasar `results={searchResults}` y `onSelectResult={handleSearchSubmit}` a `HeaderSearchOverlay`.
       - En `HeaderSearchOverlay`, al pulsar `Enter` en el `<input>`, ejecutar `onSelectResult(results[0]?.href)` si hay coincidencias, y renderizar debajo de la barra una lista desplegable con los resultados de navegación rápida (`<button type="button" onClick={() => onSelectResult(item.href)}>`).
  5. En `lib/hooks/use-shell-branch.ts`, `SidebarBranchSelector.tsx` y `SidebarBranchDropdown.tsx` (`INC-08`):
     - En `use-shell-branch.ts` (`<= 100` líneas): permitir `selectedSucursalId === ""` (o `"todas"`) cuando el negocio tiene múltiples sucursales o seleccionar una sede específica; al cambiar en `handleSelectSucursal(id)`, guardar en `localStorage` (`agendur_selected_sucursal_id`), emitir `window.dispatchEvent(new CustomEvent("agendur:branch-change", { detail: { sucursalId: id } }))` y exponer `activeSucursal` y `activeSucursalName` (mostrando `"Todas las sedes"` cuando `selectedSucursalId === "todas"` y hay `> 1` sucursales, o el nombre de la sede seleccionada).
     - En `SidebarBranchDropdown.tsx` (`<= 150` líneas): cuando `sucursales.length > 1`, incluir opción `"Todas las sedes"` al inicio de la lista junto a cada sucursal individual e indicar claramente `"Filtro de sede activo"`.
     - Mantener `SidebarBranchSelector.tsx <= 150` líneas (actualmente 145 líneas).
  6. En `tests/shell.test.ts` y `tests/shell-navigation.test.tsx`:
     - Actualizar la aserción de badge `"Nuevo"` en `Sidebar` a `"Pronto"` y verificar `aria-disabled="true"` en `/pagos` y `/reportes` tanto en `Sidebar` como en `MobileNavigation`.
     - Actualizar la aserción de `HeaderNotifications`: por defecto `<Header />` no renderiza el punto `"Notificaciones sin leer"` (`hasUnreadNotifications = false`), y probar `<HeaderNotifications notificationsOpen={false} hasUnreadNotifications={true} onToggle={() => {}} />` verificando que sí renderiza `bg-flame` cuando existen notificaciones sin leer.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/shell.test.ts tests/shell-navigation.test.tsx tests/personal.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, y `wc -l` de `shell-navigation.ts`, `use-shell-header.ts`, `use-shell-branch.ts` `<= 100` líneas y componentes `shell/*.tsx` `<= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `SidebarBranchSelector.tsx` tiene 145 líneas y podría superar las 150 líneas si se agrega JSX adicional.
  - *Mitigación:* Realizar los cambios de la opción `"Todas las sedes"` en `use-shell-branch.ts` (70 líneas) y `SidebarBranchDropdown.tsx` (130 líneas), manteniendo `SidebarBranchSelector.tsx` en `<= 145` líneas.

---

#### Tarea `T3` — `/login`: Deshabilitación de `"Continuar con Google"` con `"Próximamente"`, Validación Inline y Flujo `"¿Olvidaste tu contraseña?"`
- **IDs de auditoría que resuelve:** `INC-09`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(auth)/login/page.tsx)
  - `[MODIFY]` [LoginFormFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/auth/LoginFormFields.tsx)
  - `[MODIFY]` [use-login-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts)
  - `[NEW]` [login-ui.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/login-ui.test.tsx)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/hooks/use-login-form.ts` (`INC-09`, máx. 100 líneas):
     - Añadir estados `emailError`, `passwordError`, `resetMessage` y `resetLoading`.
     - En `setEmail` y `setPassword` (o wrappers `handleEmailChange`/`handlePasswordChange`), limpiar el error inline correspondiente al editar.
     - En `handleSubmit`, validar antes del `fetch`:
       - Si `!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())`, fijar `emailError = "Ingresa un correo electrónico válido."` y abortar sin disparar `fetch`.
       - Si `!password || password.length < 6`, fijar `passwordError = "Ingresa tu contraseña (mínimo 6 caracteres)."` y abortar.
       - Si el backend responde con error `400`/`401`, fijar `passwordError = data.error || "Credenciales inválidas. Verifica tu correo y contraseña."` además del `notify.error`.
     - Añadir `handleForgotPassword()`:
       - Si `!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())`, fijar `emailError = "Ingresa tu correo electrónico arriba para enviarte las instrucciones de recuperación."` y mostrar `notify.warning`.
       - Si el correo es válido, invocar `createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/api/auth/callback?next=/configuracion` })` (con manejo seguro en `try/catch`) y fijar `resetMessage = "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Si necesitas ayuda inmediata escribe a soporte@agendur.app."` junto con `notify.info`.
  2. En `apps/web/components/auth/LoginFormFields.tsx` (`INC-09`, máx. 150 líneas):
     - Extender `LoginFormFieldsProps` con `onForgotPassword?: () => void`, `resetLoading?: boolean` y `resetMessage?: string`.
     - Reemplazar el `<span className="text-[12px] text-grape hover:underline cursor-pointer">¿Olvidaste tu contraseña?</span>` (líneas 54–56) por un `<button type="button" onClick={onForgotPassword} disabled={resetLoading} className="text-[12px] text-grape hover:underline cursor-pointer disabled:opacity-50">¿Olvidaste tu contraseña?</button>`.
     - Si `resetMessage` está presente, renderizar un aviso accesible `<p role="status" className="text-[12px] text-text-secondary bg-surface-alt border border-border rounded-md p-2.5">{resetMessage}</p>`.
  3. En `apps/web/app/(auth)/login/page.tsx` (`INC-09`, máx. 100 líneas):
     - Pasar `emailError`, `passwordError`, `onForgotPassword={handleForgotPassword}`, `resetLoading` y `resetMessage` a `<LoginFormFields />`.
     - En el botón `"Continuar con Google"` (líneas 42–53), agregar `disabled`, `aria-disabled="true"`, clases `opacity-60 cursor-not-allowed` y `<PendingBadge label="Próximamente" tooltip="Inicio de sesión con Google próximamente disponible" />`.
  4. Crear `[NEW]` `apps/web/tests/login-ui.test.tsx`:
     - Verificar que `LoginPage` renderiza el botón `"Continuar con Google"` deshabilitado con `"Próximamente"`, que `"¿Olvidaste tu contraseña?"` es un `<button type="button">` interactivo y que `LoginFormFields` muestra `emailError`, `passwordError` y `resetMessage` con `aria-invalid="true"`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/login-ui.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, `login/page.tsx <= 100` líneas, `use-login-form.ts <= 100` líneas y `LoginFormFields.tsx <= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* En entorno local sin variables de Supabase en navegador, `createClient().auth.resetPasswordForEmail` podría lanzar excepción si no hay URL configurada.
  - *Mitigación:* Envolver la llamada en `try/catch` de modo que, incluso si el cliente browser de Supabase no está disponible en local/test, muestre el mensaje orientativo con canal de soporte sin romper la UI.

---

#### Tarea `T4` — Stub de WhatsApp sin `console.log`, Copy Honesto de Confirmación/Cancelación y Política de Cancelación Real en Portal
- **IDs de auditoría que resuelve:** `INC-10`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [whatsapp-service.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/notificaciones/whatsapp-service.ts)
  - `[MODIFY]` [use-cita-drawer-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-drawer-state.ts)
  - `[MODIFY]` [ConfirmDialog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/ConfirmDialog.tsx)
  - `[MODIFY]` [BookingStepDatos.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepDatos.tsx)
  - `[MODIFY]` [BookingConfirmation.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingConfirmation.tsx)
  - `[MODIFY]` [confirm-dialog.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/confirm-dialog.test.tsx)
  - `[MODIFY]` [payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/backend/notificaciones/whatsapp-service.ts` (`INC-10`):
     - Eliminar el `console.log(...)` de producción (líneas 14–16).
     - Retornar `{ enviado: false, idMensaje: "" }` mientras no exista un proveedor externo de WhatsApp configurado (`!process.env.WHATSAPP_API_URL || !process.env.WHATSAPP_ACCESS_TOKEN`).
  2. En `apps/web/lib/hooks/use-cita-drawer-state.ts:68-70` (`INC-10`, máx. 100 líneas):
     - Cambiar `consequences` al cancelar cita de `["Se notificará al cliente por WhatsApp de la cancelación.", "El horario quedará liberado inmediatamente en la agenda."]` a `["La cita quedará registrada como cancelada en el panel.", "El horario quedará liberado inmediatamente en la agenda."]`.
  3. En `apps/web/components/ui/ConfirmDialog.tsx:75-78` (`INC-10`):
     - Cambiar la descripción de `ACTION_CONFIGS.cancelar_cita` a:
       - `en`: `"The appointment will be canceled and the time slot will be released on the schedule."`
       - `es`: `"La cita quedará cancelada y el horario se liberará en la agenda."`
  4. En `apps/web/components/cliente/BookingStepDatos.tsx:95` (`INC-10`, máx. 150 líneas — actualmente 145 líneas):
     - Cambiar `"Aquí te enviaremos el recordatorio de tu cita."` por `"Teléfono de contacto para avisos relacionados con tu cita."`.
  5. En `apps/web/components/cliente/BookingConfirmation.tsx` (`INC-10`, máx. 150 líneas):
     - Determinar `const isConfirmed = cita.estado === "confirmada";`.
     - En el encabezado `<h1>` (línea 59), mostrar `isConfirmed ? "¡Listo! Tu cita está confirmada." : "¡Listo! Tu cita ha sido registrada."` y en el subtítulo `<p>` (línea 63) mostrar `isConfirmed ? "Hemos confirmado tu turno con éxito." : "Tu turno quedó registrado como pendiente de confirmación o pago en sede."`.
     - En el panel desplegable de `"Cancelar cita"` (`showCancelInfo`, líneas 109–118), renderizar `negocio.politica_cancelacion?.trim()` si el negocio la configuró, seguido de la indicación de contacto con el teléfono de `sucursalActiva?.telefono` (o del negocio) para cancelar o reprogramar.
     - Reemplazar el texto `"Te enviaremos un recordatorio por WhatsApp antes de tu cita."` (línea 121) por `"Guarda tu comprobante o agrégalo a tu calendario para tener a la mano los detalles de tu cita."`.
  6. En `apps/web/tests/confirm-dialog.test.tsx:142` y `apps/web/tests/payments.test.ts:658`:
     - En `tests/confirm-dialog.test.tsx:142`, actualizar la aserción de `cancelar_cita` a `expect(html).toContain("La cita quedará cancelada y el horario se liberará en la agenda.");`.
     - En `tests/payments.test.ts:658`, actualizar `expect(res.enviado).toBe(false);` y verificar que `salida` está vacía (`expect(salida).toHaveLength(0)`), confirmando que `whatsapp-service.ts` no emite `console.log` ni PII.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/confirm-dialog.test.tsx tests/payments.test.ts tests/booking-portal.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `0` llamadas a `console.log` en `apps/web/lib/` y `BookingStepDatos.tsx`/`BookingConfirmation.tsx` `<= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `BookingStepDatos.tsx` tiene 145 líneas.
  - *Mitigación:* Reemplazar únicamente el literal de texto en la línea 95 sin agregar líneas nuevas (`145 <= 150`).

---

#### Tarea `T5` — Documentos Legales Definitivos sin `<PendingField>` y Corrección de Fallbacks `/legal/terminos` y `/legal/privacidad`
- **IDs de auditoría que resuelve:** `INC-11`
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [validar-registro.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/auth/validar-registro.ts)
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/legal/terminos/page.tsx)
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(landing)/legal/privacidad/page.tsx)
  - `[MODIFY]` [LegalDraftShell.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalDraftShell.tsx)
  - `[MODIFY]` [LegalTermsServiceAndPlans.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalTermsServiceAndPlans.tsx)
  - `[MODIFY]` [LegalTermsConductAndLaw.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalTermsConductAndLaw.tsx)
  - `[MODIFY]` [LegalPrivacyIntroAndRoles.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyIntroAndRoles.tsx)
  - `[MODIFY]` [LegalPrivacyDataAndPurposes.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyDataAndPurposes.tsx)
  - `[MODIFY]` [LegalPrivacyProcessorsAndCookies.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyProcessorsAndCookies.tsx)
  - `[MODIFY]` [LegalPrivacyArcoAndSecurity.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/landing/LegalPrivacyArcoAndSecurity.tsx)
  - `[MODIFY]` [landing.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/landing.test.ts)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/backend/auth/validar-registro.ts:142-143` (`INC-11`):
     - Cambiar `const termsUrl = process.env.NEXT_PUBLIC_TERMS_URL || "/terminos";` a `const termsUrl = process.env.NEXT_PUBLIC_TERMS_URL || "/legal/terminos";`.
     - Cambiar `const privacyUrl = process.env.NEXT_PUBLIC_PRIVACY_URL || "/privacidad";` a `const privacyUrl = process.env.NEXT_PUBLIC_PRIVACY_URL || "/legal/privacidad";`.
  2. En `apps/web/app/(landing)/legal/terminos/page.tsx:10` y `apps/web/app/(landing)/legal/privacidad/page.tsx:15`:
     - Cambiar `robots: { index: false, follow: false }` a `robots: { index: true, follow: true }`.
  3. En `apps/web/components/landing/LegalDraftShell.tsx` (`<= 150` líneas):
     - Cambiar el valor por defecto `lastUpdated = "Versión Preliminar v1.0 · Septiembre 2026"` a `lastUpdated = "Versión Vigente v1.0 · Septiembre 2026"`.
     - Reemplazar la nota del `<aside>` (líneas 110–116) que menciona `"Los campos con etiqueta Por completar:..."` por `"Consultas legales y de privacidad: soporte@agendur.app y privacidad@agendur.app."`.
  4. En `LegalTermsServiceAndPlans.tsx`, `LegalTermsConductAndLaw.tsx`, `LegalPrivacyIntroAndRoles.tsx`, `LegalPrivacyDataAndPurposes.tsx`, `LegalPrivacyProcessorsAndCookies.tsx` y `LegalPrivacyArcoAndSecurity.tsx` (todos `<= 150` líneas):
     - Eliminar las 6 invocaciones e imports de `<PendingField>` reemplazándolas por cláusulas completas:
       1. *Identidad del operador (Términos §1):* plataforma operada en los Estados Unidos Mexicanos bajo la marca **Agendur** (`agendur.app`), con sede operativa en Ciudad de México y domicilio electrónico oficial para notificaciones legales en `soporte@agendur.app`.
       2. *Facturación y reembolsos (Términos §4):* los cargos cubren periodos prepagados mensuales o anuales no reembolsables salvo cobro duplicado o error técnico imputable a la plataforma conforme a la LFPC; la emisión de comprobantes fiscales se solicita vía `soporte@agendur.app`.
       3. *SLA y límite de responsabilidad (Términos §7):* objetivo de disponibilidad mensual del `99.5%` excluyendo mantenimientos programados; la responsabilidad total acumulada de Agendur frente al Negocio no excederá el monto efectivamente pagado por el Negocio durante los tres (3) meses inmediatos anteriores al evento.
       4. *Jurisdicción (Términos §8):* tribunales competentes con sede en la **Ciudad de México**, Estados Unidos Mexicanos.
       5. *Identidad del Responsable (Privacidad §1):* Agendur, con sede en Ciudad de México y canal oficial de privacidad y protección de datos personales en `privacidad@agendur.app`.
       6. *Plazo de conservación y bloqueo (Privacidad §7):* tras la cancelación o baja de una cuenta, los datos se mantendrán en bloqueo durante un plazo de **12 meses** para cumplimiento de obligaciones legales, fiscales y de auditoría, procediendo posteriormente a su supresión o anonimización definitiva.
     - Retirar las afirmaciones de que el cobro de anticipos en línea, el envío automático por WhatsApp o la sincronización Realtime están activos por defecto hoy, describiendo la gestión de agenda multi-sucursal, reservas públicas y notificaciones por los canales habilitados en la cuenta.
  5. En `apps/web/tests/landing.test.ts`:
     - Añadir un bloque `describe("10. Documentos Legales (/legal/terminos y /legal/privacidad) y validarPayloadRegistro", ...)` que renderice `TermsPage` y `PrivacyPage` y verifique que no contienen `"Por completar:"` ni `"Versión Preliminar"`, y que `validarPayloadRegistro` funciona con los fallbacks `/legal/terminos` y `/legal/privacidad`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/landing.test.ts tests/auth.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `0` apariciones de `"Por completar:"` al renderizar `/legal/terminos` y `/legal/privacidad`, y todos los componentes `Legal*.tsx <= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* Algún test en `tests/auth.test.ts` podría depender del fallback de `termsVersion`/`privacyVersion`.
  - *Mitigación:* `termsVersion` y `privacyVersion` conservan `"v1"` como fallback; solo cambian `termsUrl` (`/legal/terminos`) y `privacyUrl` (`/legal/privacidad`), que siguen cumpliendo `isLegalUrl(...) === true`.

---

#### Tarea `T6` — Hooks de Horarios Semanales (`use-negocio-horarios.ts`) y UI de Edición Semanal en `/personal` (`PersonalHorarios`, `PersonalHorarioRow`, `ModalEditarColaborador`)
- **IDs de auditoría que resuelve:** `INC-03` (hooks + UI en `/personal`)
- **Lote al que pertenece:** `Lote 1`
- **Archivos exactos que toca:**
  - `[MODIFY]` [use-negocio-horarios.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-horarios.ts)
  - `[MODIFY]` [PersonalHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarios.tsx)
  - `[MODIFY]` [PersonalHorarioRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarioRow.tsx)
  - `[MODIFY]` [ModalEditarColaborador.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalEditarColaborador.tsx)
  - `[MODIFY]` [use-modal-colaborador-edit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-edit.ts)
  - `[MODIFY]` [personal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/personal.test.tsx)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/hooks/use-negocio-horarios.ts` (`INC-03`, máx. 100 líneas):
     - Añadir los tipos y hooks para horarios semanales de sucursales y profesionales (compactando el archivo para mantenerse `<= 100` líneas):
       - `BranchScheduleItem` (`{ dia_semana: number; hora_apertura: string; hora_cierre: string }`) y `ProfessionalScheduleItem` (`{ dia_semana: number; hora_inicio: string; hora_fin: string }`).
       - `useBranchWeeklySchedule(sucursalId?: string)` → `GET /api/negocio/sucursales/horarios?sucursalId=${encodeURIComponent(sucursalId!)}` (`queryKey: ["negocio", "horarios-sucursal", sucursalId]`, `enabled: Boolean(sucursalId)`).
       - `useSaveBranchWeeklySchedule()` → `PUT /api/negocio/sucursales/horarios` con `{ sucursalId, horarios }`, invalidando `["negocio", "horarios-sucursal", input.sucursalId]` y `["cliente", "disponibilidad"]`.
       - `useProfessionalWeeklySchedule(profesionalId?: string)` → `GET /api/negocio/profesionales/horarios?profesionalId=${encodeURIComponent(profesionalId!)}` (`queryKey: ["negocio", "horarios-profesional", profesionalId]`, `enabled: Boolean(profesionalId)`).
       - `useSaveProfessionalWeeklySchedule()` → `PUT /api/negocio/profesionales/horarios` con `{ profesionalId, horarios }`, invalidando `["negocio", "horarios-profesional", input.profesionalId]`, `["negocio", "profesionales"]`, `["cliente", "catalogo"]` y `["cliente", "disponibilidad"]`.
  2. En `apps/web/lib/hooks/use-modal-colaborador-edit.ts` (`<= 100` líneas) y `apps/web/components/negocio/modales/ModalEditarColaborador.tsx` (`<= 150` líneas):
     - En `useModalColaboradorEdit`: inicializar `diasLaborables`, `horaInicio` y `horaFin` a partir de `colaborador.horarios` (si tiene filas, tomar los `dia_semana` presentes y `hora_inicio.slice(0, 5)` / `hora_fin.slice(0, 5)`; si está vacío, usar `[1, 2, 3, 4, 5, 6]`, `"09:00"` y `"18:00"`), exponer `toggleDia`, `setHoraInicio`, `setHoraFin`, e invocar `saveProfessionalSchedule.mutateAsync({ profesionalId: colaborador.id, horarios: buildUniformProfessionalSchedule(diasLaborables, horaInicio, horaFin) })` dentro de `handleSubmit` junto con `updateProfesional.mutateAsync`, propagando los nuevos `horarios` a `onColaboradorActualizado`.
     - En `ModalEditarColaborador.tsx`: renderizar `<ColaboradorModalHorarioField diasLaborables={form.diasLaborables} onToggleDia={form.toggleDia} horaInicio={form.horaInicio} onChangeHoraInicio={form.setHoraInicio} horaFin={form.horaFin} onChangeHoraFin={form.setHoraFin} />` debajo de `ColaboradorModalEstadoField`.
  3. En `apps/web/components/negocio/personal/PersonalHorarios.tsx` (`<= 150` líneas) y `apps/web/components/negocio/personal/PersonalHorarioRow.tsx` (`<= 150` líneas):
     - En `PersonalHorarios.tsx`: cuando `canWrite` es `true` y `sucursales.length > 0`, incluir una barra de configuración rápida de **"Horario Semanal de Sucursal"** (selector de sede, chips de días L–D, selectores de apertura/cierre y botón `"Guardar horario de sede"`) conectada a `useBranchWeeklySchedule` y `useSaveBranchWeeklySchedule`.
     - En `PersonalHorarioRow.tsx`: permitir que cada fila muestre el horario real consultado/almacenado y, si se pasa `onEditHorario?: (colab: UnifiedColaborador) => void` cuando `canWrite` es `true`, ofrecer acción para editar su jornada semanal.
  4. En `apps/web/tests/personal.test.tsx`:
     - Añadir pruebas verificando que `PersonalHorarios` muestra el control de horario semanal de sucursal solo cuando `canWrite` es `true`, y que `ModalEditarColaborador` incluye `Horario Laboral Semanal` (`ColaboradorModalHorarioField`).
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/personal.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `use-negocio-horarios.ts <= 100` líneas, `use-modal-colaborador-edit.ts <= 100` líneas, `PersonalHorarios.tsx <= 150` líneas y `ModalEditarColaborador.tsx <= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* En `tests/personal.test.tsx:292-298`, el test verifica `expect(ownerHtml).toContain("Guardar horario")` y `expect(managerHtml).not.toContain("Guardar horario")`.
  - *Mitigación:* Renderizar el bloque de edición de horario semanal de sucursal únicamente cuando `canWrite` (`canWriteStaff`) sea `true`, preservando intacta esa aserción RBAC.

---

### Lote 2 — Flujos Operativos Core en Configuración, Sucursales y Agendas

---

#### Tarea `T7` — `/configuracion`: Anticipo Obligatorio `"Próximamente"`, Contratación/Upgrade Real de Suscripción (`POST /api/negocio/suscripcion`) y Gestión de Personal (`/api/negocio/personal`)
- **IDs de auditoría que resuelve:** `INC-04`, `INC-05`, `INC-06`
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [ConfiguracionTabHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx)
  - `[MODIFY]` [ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx)
  - `[NEW]` [ConfiguracionPlanesSelector.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionPlanesSelector.tsx)
  - `[MODIFY]` [ConfiguracionTabUsuarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx)
  - `[MODIFY]` [ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx)
  - `[MODIFY]` [index.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/index.ts)
  - `[MODIFY]` [use-configuracion-portal.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-portal.ts)
  - `[MODIFY]` [use-configuracion-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-form.ts)
  - `[MODIFY]` [use-negocio-queries.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-queries.ts)
  - `[MODIFY]` [use-negocio-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-mutations.ts)
  - `[MODIFY]` [configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx)
- **Cambios técnicos exactos:**
  1. En `ConfiguracionTabHorarios.tsx` (`INC-04`, máx. 150 líneas):
     - Añadir `<PendingBadge label="Próximamente" tooltip="Cobro de anticipos en línea mediante pasarela próximamente disponible" />` en el encabezado de `"Cobro de Anticipo / Depósito"`.
     - Pasar `disabled={true}` a `<ConfiguracionSwitchToggle id="cobroAnticipo" ... />`.
     - En el slider `<input id="porcentajeAnticipo" type="range" ... />` y en los botones de `"Preajustes rápidos:"` (`[10, 20, 30, 50, 100]`), añadir `disabled` y clase `opacity-60 cursor-not-allowed`.
  2. En `use-configuracion-portal.ts` (`<= 100` líneas), `ConfiguracionTabSuscripcion.tsx` (`<= 150` líneas) y `[NEW] ConfiguracionPlanesSelector.tsx` (`<= 150` líneas) (`INC-05`):
     - En `use-configuracion-portal.ts`:
       - Añadir estados `intervaloPlan` (`"mensual" | "anual"`, default `"mensual"`) y `upgradingPlan` (`PlanNombre | null`, default `null`).
       - Añadir `handleCambiarPlan(planNombre: PlanNombre, pasarela: PasarelaPago = planNombre === "business" ? "manual" : "stripe")` que envíe `POST /api/negocio/suscripcion` con `{ plan_nombre: planNombre, intervalo: intervaloPlan, pasarela, successUrl: window.location.href, cancelUrl: window.location.href }`. Si retorna `checkoutUrl`, asignar `window.location.href = data.checkoutUrl`; si retorna `estado === "pending_confirmation"`, mostrar `notify.success("Solicitud registrada", data.message)`.
     - En `[NEW] ConfiguracionPlanesSelector.tsx` (y exportarlo en `components/negocio/configuracion/index.ts`):
       - Renderizar el bloque `"Gestionar facturación y pagos"` con selector de ciclo (`Mensual` / `Anual`) y las 3 tarjetas de plan (`Starter` `$199 MXN/mes`, `Pro` `$399 MXN/mes`, `Business` `Cotización empresarial`) con botones conectados a `onSelectPlan("starter")`, `onSelectPlan("pro")` y `onSelectPlan("business", "manual")`.
     - En `ConfiguracionTabSuscripcion.tsx`:
       - Añadir prop opcional `customerExternalId?: string | null` (además de `intervaloPlan`, `onChangeIntervalo`, `upgradingPlan`, `onSelectPlan`).
       - Mostrar el botón `"Gestionar en Stripe"` (que invoca `onOpenStripePortal` → `POST /api/negocio/suscripcion/portal`) **solo cuando `Boolean(customerExternalId)` sea `true`**.
       - Renderizar `<ConfiguracionPlanesSelector />` dentro de la pestaña para permitir contratar/mejorar plan en cualquier estado (incluyendo `trialing` sin `customer_external_id`).
       - En `PLAN_HIGHLIGHTS`, ajustar las descripciones de recordatorios y pagos a texto honesto de suscripción.
  3. En `use-negocio-queries.ts` (`<= 100` líneas), `use-negocio-mutations.ts` (`<= 100` líneas), `ConfiguracionTabUsuarios.tsx` (`<= 150` líneas) y `ConfiguracionForm.tsx` (`<= 150` líneas) (`INC-06`):
     - En `use-negocio-queries.ts`: añadir `export interface PersonalMiembro { id: string; kind: "collaborator" | "professional"; usuarioId: string | null; nombre: string; apellido: string; email: string; telefono: string | null; rol: "manager" | "receptionist" | "professional"; sucursalId: string | null; activo: boolean; servicioIds: string[]; }` y `usePersonal(enabled = true)` que consulte `GET /api/negocio/personal` (`queryKey: ["negocio", "personal"]`).
     - En `use-negocio-mutations.ts`: añadir `useCreatePersonal()` (`POST /api/negocio/personal`) y `useUpdatePersonal()` (`PATCH /api/negocio/personal`) invalidando `["negocio", "personal"]` y `["negocio", "profesionales"]`.
     - En `ConfiguracionTabUsuarios.tsx`:
       - Recibir `personal?: PersonalMiembro[]`, `canWriteStaff?: boolean`, `onAddPersonal?: (payload: { email: string; rol: "manager" | "receptionist" | "professional"; sucursalId?: string; nombre?: string; apellido?: string }) => Promise<void>` y `onUpdatePersonal?: (payload: { id: string; kind: "collaborator" | "professional"; rol?: "manager" | "receptionist" | "professional"; sucursalId?: string; activo?: boolean }) => Promise<void>`.
       - Si `canWriteStaff` es `true`, habilitar el botón `"Invitar usuario"` (que despliega un formulario inline compacto para vincular cuenta por `email`, elegir `rol` `manager`/`receptionist`/`professional` y `sucursalId`) y en cada fila de colaborador permitir cambiar `rol` (`manager`/`receptionist`) o alternar `activo`. Si `personal` está presente, listar `personal` (con fallback a `profesionales` cuando `personal` no esté cargado en tests estáticos).
     - En `ConfiguracionForm.tsx` y `use-configuracion-form.ts`:
       - En `use-configuracion-form.ts` (`<= 100` líneas): sincronizar `activeTab` con `?tab=` de `window.location.search` si `initialTab === "perfil"` y existe query param válido.
       - En `ConfiguracionForm.tsx` (`<= 150` líneas): pasar `customerExternalId={suscripcion?.customer_external_id}` y los handlers de `portal` a `ConfiguracionTabSuscripcion`, y conectar `usePersonal(canReadStaff)` + `useCreatePersonal` + `useUpdatePersonal` en `ConfiguracionUsuariosConPermiso`.
  4. En `apps/web/tests/configuracion.test.tsx`:
     - Verificar que `#cobroAnticipo` y `#porcentajeAnticipo` están `disabled` con `"Próximamente"`.
     - Verificar que `ConfiguracionTabSuscripcion` muestra las opciones de contratación (`Starter`, `Pro`, `Business`) y solo muestra `"Gestionar en Stripe"` cuando `customerExternalId` está definido.
     - Verificar que `ConfiguracionTabUsuarios` lista personal de `["negocio", "personal"]` y habilita `"Invitar usuario"` cuando el usuario tiene `staff:write`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/configuracion.test.tsx tests/extended-views.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, hooks `<= 100` líneas y componentes `configuracion/*.tsx <= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `use-configuracion-form.ts` tiene 99 líneas y `ConfiguracionForm.tsx` tiene 143 líneas.
  - *Mitigación:* Mantener las adiciones en `use-configuracion-portal.ts` (74 líneas) y en `[NEW] ConfiguracionPlanesSelector.tsx`, compactando imports en `ConfiguracionForm.tsx` para que permanezca `<= 145` líneas y `use-configuracion-form.ts <= 100` líneas.

---

#### Tarea `T8` — `PATCH /api/negocio/sucursales` y UI de Edición de Sucursales (Datos, Estado `activa` y Horario Semanal) y Servicios en `/sucursales`
- **IDs de auditoría que resuelve:** `INC-15`, `INC-03` (horario semanal de sucursal en `/sucursales`)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/sucursales/route.ts)
  - `[MODIFY]` [servicio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/sucursales/servicio.ts)
  - `[MODIFY]` [page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/sucursales/page.tsx)
  - `[MODIFY]` [SucursalesBranchList.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchList.tsx)
  - `[MODIFY]` [SucursalesBranchRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchRow.tsx)
  - `[MODIFY]` [SucursalesBranchCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesBranchCard.tsx)
  - `[MODIFY]` [SucursalesServiceCatalog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCatalog.tsx)
  - `[MODIFY]` [SucursalesServiceRow.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceRow.tsx)
  - `[MODIFY]` [SucursalesServiceCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesServiceCard.tsx)
  - `[MODIFY]` [SucursalesModals.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/sucursales/SucursalesModals.tsx)
  - `[MODIFY]` [ModalNuevaSucursal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevaSucursal.tsx)
  - `[MODIFY]` [ModalNuevoServicio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevoServicio.tsx)
  - `[MODIFY]` [use-modal-sucursal-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-sucursal-form.ts)
  - `[MODIFY]` [use-modal-servicio-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-servicio-form.ts)
  - `[MODIFY]` [use-sucursales-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-sucursales-mutations.ts)
  - `[MODIFY]` [sucursales-servicios.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sucursales-servicios.test.tsx)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/backend/sucursales/servicio.ts` (`<= 250` líneas) y `apps/web/app/api/negocio/sucursales/route.ts` (`<= 150` líneas) (`INC-15`):
     - En `servicio.ts`: añadir `export async function actualizarSucursal(access: NegocioAccess, body: unknown)`:
       - Validar `id` (string no vacío) y que la sucursal exista y pertenezca a `access.negocioId` (respetando `access.sucursalId`/`access.sucursalIds`; si no existe, `404`).
       - Permitir actualización parcial o completa de `nombre`, `direccion`, `ciudad`, `telefono`, `estado_provincia`, `codigo_postal`, `zona_horaria` y `activa` (booleano).
       - Si se intenta desactivar la sucursal matriz (`existing.es_matriz && input.activa === false`), devolver `apiError("No puedes desactivar la sucursal matriz del negocio.", undefined, { status: 409, code: "CANNOT_DEACTIVATE_MAIN_BRANCH" })`.
       - Si se reactiva una sucursal (`!existing.activa && input.activa === true`), verificar `await assertActiveSubscription(access.negocioId)` y cuota `usage.sucursales_disponibles > 0` (`403`/`409 LIMIT_EXCEEDED` si excede el plan).
       - Ejecutar `.update(updates).eq("id", sucursalId).eq("negocio_id", access.negocioId).select("*").single()` y retornar `{ sucursal }`.
     - En `app/api/negocio/sucursales/route.ts`: exportar `PATCH(request: NextRequest)` que exija `requireNegocioAccess("branches:write")`, invoque `actualizarSucursal(access, body)` y retorne `apiSuccess(result)`.
  2. En `use-sucursales-mutations.ts` (`<= 100` líneas), `use-modal-sucursal-form.ts` (`<= 100` líneas) y `use-modal-servicio-form.ts` (`<= 100` líneas) (`INC-15`, `INC-03`):
     - En `use-sucursales-mutations.ts`: añadir `updatingBranchId` y `handleToggleSucursalActiva(suc: Sucursal)` que llame a `PATCH /api/negocio/sucursales` con `{ id: suc.id, activa: !suc.activa }` y refresque `["negocio", "sucursales"]`.
     - En `use-modal-sucursal-form.ts`: aceptar prop opcional `sucursalToEdit?: Sucursal | null`. Cuando `sucursalToEdit` exista, precargar sus campos y su horario semanal (`useBranchWeeklySchedule(sucursalToEdit.id)` de `use-negocio-horarios.ts`), y al enviar (`handleSubmit`) hacer `PATCH /api/negocio/sucursales` y `saveBranchSchedule.mutateAsync({ sucursalId: sucursalToEdit.id, horarios })`.
     - En `use-modal-servicio-form.ts`: aceptar prop opcional `servicioToEdit?: Servicio | null`. Cuando `servicioToEdit` exista, precargar `nombre`, `descripcion`, `duracion_minutos`, `buffer_minutos`, `precio`, y al enviar invocar `updateServicio.mutateAsync({ id: servicioToEdit.id, ... })`.
  3. En `ModalNuevaSucursal.tsx`, `ModalNuevoServicio.tsx`, `SucursalesModals.tsx`, `SucursalesBranchRow.tsx`, `SucursalesBranchCard.tsx`, `SucursalesBranchList.tsx`, `SucursalesServiceRow.tsx`, `SucursalesServiceCard.tsx`, `SucursalesServiceCatalog.tsx` y `app/(negocio)/sucursales/page.tsx` (`INC-15`, `INC-03`):
     - En `SucursalesBranchRow.tsx` y `SucursalesBranchCard.tsx`: cuando `canWrite` es `true`, añadir botón `"Editar"` (`aria-label="Editar sucursal ${suc.nombre}"`) y botón `"Pausar"`/`"Activar"` (deshabilitado en sede matriz) además de `"Eliminar"`.
     - En `SucursalesServiceRow.tsx` y `SucursalesServiceCard.tsx`: cuando `canWrite` es `true`, añadir botón `"Editar"` (`aria-label="Editar servicio ${s.nombre}"`) junto a `"Pausar"`/`"Activar"` y `"Eliminar"`.
     - En `ModalNuevaSucursal.tsx`: aceptar `sucursalToEdit?: Sucursal | null`, mostrar título `"Editar Sucursal"` o `"Nueva Sucursal"`, e incluir controles de horario semanal de la sede cuando se edita.
     - En `ModalNuevoServicio.tsx`: aceptar `servicioToEdit?: Servicio | null` y mostrar título `"Editar Servicio"` o `"Nuevo Servicio"`.
     - En `app/(negocio)/sucursales/page.tsx` (`<= 100` líneas): gestionar `sucursalToEdit` y `servicioToEdit` y pasarlos a las listas y a `SucursalesModals`.
  4. En `apps/web/tests/sucursales-servicios.test.tsx`:
     - Añadir pruebas para los botones de edición de sucursales y servicios, ocultamiento cuando falta `branches:write`/`services:write`, y pruebas del handler `PATCH /api/negocio/sucursales` (`200` edición, `409 CANNOT_DEACTIVATE_MAIN_BRANCH`, `404` sede ajena).
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/sucursales-servicios.test.tsx tests/operaciones-bajas.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `tsc` exit `0`, `lib/backend/sucursales/servicio.ts <= 250` líneas, `app/(negocio)/sucursales/page.tsx <= 100` líneas, hooks `<= 100` líneas y componentes `<= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `lib/backend/sucursales/servicio.ts` tiene 216 líneas (límite 250).
  - *Mitigación:* Reutilizar `validateSucursalInput` dentro de `actualizarSucursal` en ~28 líneas para que `servicio.ts` quede en `<= 246` líneas (`<= 250`).

---

#### Tarea `T9` — `POST /api/negocio/citas` Autenticado, Selector de Profesional y Disponibilidad Real en `ModalNuevaCitaManual` y Scoping RBAC en `citas-api.test.ts`
- **IDs de auditoría que resuelve:** `INC-07`, `INC-13` (punto 4: roles `receptionist` y `professional` en `citas-api.test.ts`)
- **Lote al que pertenece:** `Lote 2`
- **Archivos exactos que toca:**
  - `[MODIFY]` [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/negocio/citas/route.ts)
  - `[MODIFY]` [citas-negocio.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/reservas/citas-negocio.ts)
  - `[MODIFY]` [use-negocio-citas.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-negocio-citas.ts)
  - `[MODIFY]` [cita-manual-helpers.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/cita-manual-helpers.ts)
  - `[MODIFY]` [use-cita-manual-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-manual-form.ts)
  - `[MODIFY]` [ModalNuevaCitaManual.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx)
  - `[MODIFY]` [ModalCitaManualScheduleFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx)
  - `[MODIFY]` [citas-api.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/citas-api.test.ts)
- **Cambios técnicos exactos:**
  1. En `apps/web/lib/backend/reservas/citas-negocio.ts` (`<= 250` líneas) y `apps/web/app/api/negocio/citas/route.ts` (`<= 150` líneas) (`INC-07`):
     - En `citas-negocio.ts`: añadir `export async function crearCitaManualNegocio(access: NegocioAccess, body: unknown)`:
       - Validar payload (`sucursalId`, `servicioId`, `profesionalId`, `fecha`, `hora`, `clienteNombre`, `clienteApellido`, `clientePhone`, `clienteEmail`, `notasCliente`).
       - Verificar alcance de sede: si `access.sucursalIds` o `access.sucursalId` está restringido y no incluye `sucursalId`, retornar `apiError("No tienes acceso a esa sucursal.", undefined, { status: 403, code: "BUSINESS_ACCESS_DENIED" })`.
       - Verificar que la sucursal pertenece a `access.negocioId` (si no, `404`/`403`).
       - Invocar `crearReservaCita` (de `./crear-reserva`) pasando `aceptaPrivacidad: true, aceptaPoliticaCancelacion: true` y normalizando teléfono (`clientePhone ? `+${clientePhone.replace(/\D/g, "")}` : null`), traduciendo errores con `status`/`code` (`400`, `409 SLOT_UNAVAILABLE`) vía `apiError` y retornando `{ cita }`.
     - En `app/api/negocio/citas/route.ts`: exportar `POST(request: NextRequest | Request): Promise<NextResponse>` que exija `getAuthenticatedNegocio("appointments:write")`, llame a `crearCitaManualNegocio(access, body)` y devuelva `apiSuccess(result, 201)`.
  2. En `apps/web/lib/hooks/use-negocio-citas.ts` (`<= 100` líneas):
     - Añadir `export function useCreateCitaManual()` que ejecute `POST /api/negocio/citas` e invalide `["negocio", "citas"]` y `["cliente", "disponibilidad"]`.
  3. En `apps/web/lib/utils/cita-manual-helpers.ts` (`<= 100` líneas):
     - En `getTodayIsoDate(timeZone?: string | null)`: usar `getBusinessToday(timeZone ?? undefined) || new Date().toISOString().split("T")[0]`.
     - Añadir `getEligibleProfesionales(profesionales: Profesional[], sucursalId: string, servicioId: string): Profesional[]` que filtre profesionales activos de `sucursalId` que tengan asignado `servicioId` (o cuando `serviciosIds` esté vacío).
     - En `resolveProfesionalId(profesionales: Profesional[], sucursalId: string, servicioId: string): string`: retornar `getEligibleProfesionales(profesionales, sucursalId, servicioId)[0]?.id || ""` **eliminando por completo** el fallback `fallbackNegocioId` y el UUID nulo `"00000000-0000-0000-0000-000000000000"`.
  4. En `apps/web/lib/hooks/use-cita-manual-form.ts` (`<= 100` líneas), `ModalCitaManualScheduleFields.tsx` (`<= 150` líneas) y `ModalNuevaCitaManual.tsx` (`<= 150` líneas):
     - En `use-cita-manual-form.ts`:
       - Consultar profesionales con `useProfesionales({ sucursalId, activo: true })` (con fallback a `catalogoData?.data?.profesionales ?? []`), calcular `profesionales = getEligibleProfesionales(...)` y gestionar `selectedProfesionalId` → `profesionalId = selectedProfesionalId || profesionales[0]?.id || ""`.
       - Calcular `fecha = selectedFecha || initialFecha || getTodayIsoDate(auth?.negocio?.zona_horaria)`.
       - Consultar disponibilidad real con `useDisponibilidad({ sucursalId, servicioId, fecha, profesionalId: profesionalId || undefined })`, obteniendo `horariosDisponibles = dispData?.horarios ?? FRANJAS_HORARIAS` y sincronizando `hora` al primer slot disponible si la hora actual no está en `horariosDisponibles`.
       - En `handleSubmit`, exigir `profesionalId` válido (mostrando `notify.warning("Sin profesional disponible", "Selecciona un profesional con horario activo para este servicio.")` si está vacío) y enviar mediante `useCreateCitaManual()` (`POST /api/negocio/citas`).
     - En `ModalCitaManualScheduleFields.tsx` y `ModalNuevaCitaManual.tsx`:
       - Añadir selector `<select id="manual-profesional">` con la lista de `profesionales` elegibles (o `"Sin profesionales disponibles para este servicio"` cuando esté vacía).
       - Renderizar en `<select id="manual-hora">` los `horariosDisponibles` reales.
  5. En `apps/web/tests/citas-api.test.ts` (`INC-07`, `INC-13`):
     - Añadir pruebas para `POST /api/negocio/citas` (`201` cita creada, `401` sin sesión, `403` cuando `professional` intenta crear sin `appointments:write` o `receptionist` intenta agendar en otra sucursal, `400` datos inválidos).
     - Añadir pruebas en `GET /api/negocio/citas` y `PATCH /api/negocio/citas` para los roles `receptionist` (verifica filtro automático por `access.sucursalId` y `403` si pide otra `sucursalId`) y `professional` (verifica filtro automático por `access.profesionalId` en `GET` y rechazo `403` en `PATCH`).
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/citas-api.test.ts tests/agendas.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, `0` ocurrencias de `"00000000-0000-0000-0000-000000000000"` en `apps/web/lib/`, `citas-negocio.ts <= 250` líneas, `use-cita-manual-form.ts <= 100` líneas y componentes `<= 150` líneas.
- **Riesgos y mitigación:**
  - *Riesgo:* `use-cita-manual-form.ts` tiene 99 líneas y `ModalCitaManualScheduleFields.tsx` tiene 139 líneas.
  - *Mitigación:* Mover la derivación pura de opciones y normalización de teléfono a `cita-manual-helpers.ts` (59 líneas) para que `use-cita-manual-form.ts` quede en ~92 líneas (`<= 100`) y compactar props/etiquetas en `ModalCitaManualScheduleFields.tsx` para mantenerlo `<= 148` líneas (`<= 150`).

---

### Lote 3 — Hardening Sentry PII, Configuración/CI y Cobertura Unitaria de Route Handlers y Hooks Críticos

---

#### Tarea `T10` — Telemetría Cliente de Sentry (`instrumentation-client.ts`), Muestreo por Entorno y Scrubbing PII en `beforeSend`/`beforeBreadcrumb`
- **IDs de auditoría que resuelve:** `INC-12`
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[NEW]` [instrumentation-client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/instrumentation-client.ts)
  - `[NEW]` [sentry-scrub.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/sentry-scrub.ts)
  - `[MODIFY]` [sentry.client.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.client.config.ts)
  - `[MODIFY]` [sentry.server.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.server.config.ts)
  - `[MODIFY]` [sentry.edge.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/sentry.edge.config.ts)
  - `[NEW]` [sentry-config.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/sentry-config.test.ts)
- **Cambios técnicos exactos:**
  1. Crear `[NEW]` `apps/web/lib/utils/sentry-scrub.ts` (`<= 100` líneas):
     - Implementar `scrubPiiText(input: string): string` que reemplace correos electrónicos por `"[EMAIL_REDACTED]"`, teléfonos E.164/locales por `"[PHONE_REDACTED]"`, tokens Bearer/JWT (`eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`) por `"[TOKEN_REDACTED]"` y parámetros sensibles en query strings (`token`, `code`, `password`, `secret`, `cookie`) por `"$1=[REDACTED]"`.
     - Implementar `getSentryTracesSampleRate(): number` que lea `process.env.SENTRY_TRACES_SAMPLE_RATE` si es un número válido entre `0` y `1`, o retorne `process.env.NODE_ENV === "production" ? 0.1 : 1.0`.
     - Implementar `scrubSentryEvent<T extends Record<string, unknown>>(event: T): T` (`beforeSend`) que:
       - Elimine `request.cookies` y cabeceras sensibles (`cookie`, `set-cookie`, `authorization`, `x-supabase-auth`).
       - Elimine `user.email`, `user.ip_address` y `user.username` (conservando solo `user.id` si existe).
       - Aplique `scrubPiiText` sobre `event.message`, `exception.values[*].value`, `request.url` y `request.query_string`.
     - Implementar `scrubSentryBreadcrumb<T extends Record<string, unknown>>(breadcrumb: T): T` (`beforeBreadcrumb`) que aplique `scrubPiiText` sobre `breadcrumb.message` y `breadcrumb.data.{url,body,query}`.
  2. Actualizar `apps/web/sentry.client.config.ts`, `apps/web/sentry.server.config.ts` y `apps/web/sentry.edge.config.ts`:
     - Configurar `dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN`, `environment: process.env.NODE_ENV || "development"`, `enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN) && process.env.NODE_ENV !== "test"`, `sendDefaultPii: false`, `tracesSampleRate: getSentryTracesSampleRate()`, `beforeSend: scrubSentryEvent` y `beforeBreadcrumb: scrubSentryBreadcrumb`.
  3. Crear `[NEW]` `apps/web/instrumentation-client.ts`:
     - Importar `"./sentry.client.config"` y exportar `export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;` para que Next.js 16 cargue automáticamente la instrumentación de Sentry en el navegador.
  4. Crear `[NEW]` `apps/web/tests/sentry-config.test.ts`:
     - Probar unitariamente `scrubPiiText`, `scrubSentryEvent`, `scrubSentryBreadcrumb` y `getSentryTracesSampleRate` verificando que cookies, headers `Authorization`, JWTs, correos y teléfonos (`+525512345678`) quedan redactados antes de salir a Sentry.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && bun test apps/web/tests/sentry-config.test.ts && bun run build`
  - Resultado esperado: `0 fail` en `sentry-config.test.ts`, `sentry-scrub.ts <= 100` líneas y `bun run build` offline con `exit 0`.
- **Riesgos y mitigación:**
  - *Riesgo:* Envolver `next.config.ts` con `withSentryConfig` podría alterar la exportación de `nextConfig.headers` verificada en `tests/payments.test.ts:375` o intentar subir sourcemaps en un build offline.
  - *Mitigación:* Usar la convención nativa de Next.js 16 (`instrumentation.ts` + `instrumentation-client.ts`) sin alterar `next.config.ts`, garantizando que `bun run build` funcione 100% offline y que `tests/payments.test.ts:375` permanezca intacto.

---

#### Tarea `T11` — Creación de `.env.example`, Endurecimiento de `supabase/config.toml` y Auditoría SCA en `.github/workflows/ci.yml`
- **IDs de auditoría que resuelve:** `INC-17`, `INC-18`
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[NEW]` [.env.example](file:///home/localhostdiluk/Escritorio/Agendur/.env.example)
  - `[MODIFY]` [config.toml](file:///home/localhostdiluk/Escritorio/Agendur/supabase/config.toml)
  - `[MODIFY]` [ci.yml](file:///home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml)
- **Cambios técnicos exactos:**
  1. Crear `[NEW]` `/home/localhostdiluk/Escritorio/Agendur/.env.example` (`INC-17`):
     - Documentar con valores de ejemplo seguros (sin secretos reales) todas las variables de entorno del proyecto:
       - **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
       - **Stripe (canónicas y nota de compatibilidad legacy):** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_STARTER_MENSUAL`, `STRIPE_PRICE_STARTER_ANUAL`, `STRIPE_PRICE_PRO_MENSUAL`, `STRIPE_PRICE_PRO_ANUAL`, `STRIPE_PRICE_BUSINESS_MENSUAL`, `STRIPE_PRICE_BUSINESS_ANUAL`.
       - **Cloudflare Turnstile:** `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`.
       - **Rate Limiting (Upstash Redis & Cloudflare Proxy):** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `TRUST_CF_HEADERS=false`.
       - **Sentry:** `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN`, `SENTRY_TRACES_SAMPLE_RATE=0.1`.
       - **Versionado Legal:** `NEXT_PUBLIC_TERMS_URL=/legal/terminos`, `NEXT_PUBLIC_PRIVACY_URL=/legal/privacidad`, `NEXT_PUBLIC_TERMS_VERSION=v1`, `NEXT_PUBLIC_PRIVACY_VERSION=v1`.
  2. En `/home/localhostdiluk/Escritorio/Agendur/supabase/config.toml:184` (`INC-17`):
     - Cambiar `minimum_password_length = 6` a `minimum_password_length = 8`.
  3. En `/home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml` (`INC-18`):
     - Añadir el paso de verificación de seguridad de dependencias (`- name: Audit dependencies (SCA)` con `run: bun audit --audit-level=high`) después de `bun install --frozen-lockfile`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && test -f .env.example && grep -n "minimum_password_length = 8" supabase/config.toml && grep -n "bun audit" .github/workflows/ci.yml`
  - Resultado esperado: Exit code `0` confirmando la existencia de `.env.example`, `minimum_password_length = 8` en `supabase/config.toml` y el paso `bun audit` en `.github/workflows/ci.yml`.
- **Riesgos y mitigación:**
  - *Riesgo:* `.gitignore` bloquea `.env.*` salvo `!.env.example`.
  - *Mitigación:* Ya se verificó en `.gitignore:45` que `!.env.example` está explícitamente permitido por git.

---

#### Tarea `T12` — Cobertura Unitaria de Route Handlers (`POST /api/auth/business`, `/api/negocio/horarios-especiales`, `GET/POST /api/negocio/suscripcion` y `portal`)
- **IDs de auditoría que resuelve:** `INC-13` (puntos 1, 2 y 3; el punto 4 de roles en `citas-api.test.ts` se cubre en `T9`)
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[NEW]` [route-handlers-coverage.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/route-handlers-coverage.test.ts)
- **Cambios técnicos exactos:**
  1. Crear `[NEW]` `apps/web/tests/route-handlers-coverage.test.ts` con mocks aislados (`spyOn` con `mockRestore()` en `afterEach`, sin `mock.module` global) cubriendo:
     - **`POST /api/auth/business` (`app/api/auth/business/route.ts`):**
       - Rechazo `403` cuando el header `Origin` no coincide con `new URL(request.url).origin`.
       - Rechazo `401` cuando `auth.getUser()` no devuelve sesión activa.
       - Rechazo `403` cuando el `negocioId` enviado no pertenece a la lista de `listNegocioAccess(user)`.
       - Éxito `200` cuando el usuario tiene acceso al `negocioId`, verificando que setea la cookie `agendur_business` con `httpOnly: true`, `sameSite: "lax"` y `path: "/"`.
     - **`GET`, `PUT` y `DELETE /api/negocio/horarios-especiales` (`app/api/negocio/horarios-especiales/route.ts`):**
       - `GET` `200` para `tipo=profesional` mapeando `hora_inicio`→`inicio` y `hora_fin`→`fin`; `404` cuando el recurso no pertenece al negocio o está fuera del alcance `sucursalId`/`profesionalId`; `403` ante `NegocioAccessError`.
       - `PUT` `200` invocando `rpc("replace_special_schedule", ...)` con bloques válidos y cierre total; `404` cuando el recurso no pertenece al negocio; `403` cuando el rol carece de `branches:write`.
       - `DELETE` `200` eliminando excepciones por `tipo`, `recursoId` y `fecha` válida; `400` cuando falta `fecha`; `404` cuando el recurso no pertenece al negocio.
     - **`GET /api/negocio/suscripcion`, `POST /api/negocio/suscripcion` y `POST /api/negocio/suscripcion/portal`:**
       - `GET /api/negocio/suscripcion` `200` retornando `{ success: true, ok: true, data: { negocio, suscripcion, sucursales_usadas, ... } }` y `404` cuando el negocio no existe.
       - `POST /api/negocio/suscripcion` `200` con pasarela manual/transferencia (`estado: "pending_confirmation"`, `ManualGatewayAdapter`), `200` con pasarela `stripe` (`checkoutUrl`, `sessionId`), y `400` ante `INVALID_PLAN`, `INVALID_INTERVAL` e `INVALID_GATEWAY`.
       - `POST /api/negocio/suscripcion/portal` `200` validando sanitización de `returnUrl` (mismo origen vs origen externo malicioso que cae a `${origin}/dashboard`) y `400` cuando la suscripción no tiene `customer_external_id`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/route-handlers-coverage.test.ts && bunx tsc --noEmit`
  - Resultado esperado: `0 fail` y `tsc` exit `0`.
- **Riesgos y mitigación:**
  - *Riesgo:* Fuga de spies entre tests si falla una aserción intermedia.
  - *Mitigación:* Restaurar todos los `spyOn` en bloques `afterEach` / `finally`.

---

#### Tarea `T13` — Cobertura Unitaria Directa de los 7 Hooks Críticos (`INC-14`)
- **IDs de auditoría que resuelve:** `INC-14`
- **Lote al que pertenece:** `Lote 3`
- **Archivos exactos que toca:**
  - `[NEW]` [critical-hooks.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/critical-hooks.test.tsx)
- **Cambios técnicos exactos:**
  1. Crear `[NEW]` `apps/web/tests/critical-hooks.test.tsx` utilizando `createRoot` + `act` con un harness DOM mínimo aislado (siguiendo el patrón probado en `tests/configuracion.test.tsx` y `tests/booking-portal.test.tsx`, restaurando `globalThis.document`, `globalThis.window` y `globalThis.fetch` en `finally`) para probar directamente el comportamiento y manejo de errores de los **7 hooks críticos**:
     - **`useBookingWizard` (`lib/hooks/use-booking-wizard.ts`):**
       - Paso inicial `"fecha"` cuando `isMultiBranch === false` y `"sucursal"` cuando `isMultiBranch === true`.
       - Transiciones `handleNextStep`, `handlePrevStep`, `handleGoToStep` y reseteo automático de `servicioId`/`hora` + aviso `"Actualizamos los horarios disponibles."` al cambiar de sucursal (`handleSelectSucursal`) o fecha (`handleSelectFecha`).
     - **`useBookingForm` (`lib/hooks/use-booking-form.ts`):**
       - Validación de `isDatosValid` según `email_cliente_requerido`, `telefono_cliente_requerido`, `privacidad` y `politica_cancelacion`.
       - Selección de profesional vía `disponiblesPorHora`, normalización de teléfono E.164, fallback ante conflicto HTTP `409` y disparo de `onSlotConflict`.
     - **`useCitaManualForm` (`lib/hooks/use-cita-manual-form.ts`):**
       - Inicialización de `sucursalId`, `servicioId`, `profesionalId` elegible y `fecha` en la zona horaria del negocio (`negocio.zona_horaria`).
       - Bloqueo de envío si faltan campos requeridos o profesional, y envío exitoso a `POST /api/negocio/citas` invalidando `["negocio", "citas"]` sin usar jamás el UUID nulo `"00000000-0000-0000-0000-000000000000"`.
     - **`useConfiguracionForm` (`lib/hooks/use-configuracion-form.ts`):**
       - Aislamiento de plantillas por tipo (`recordatorio`, `confirmacion`, `cancelacion`) y canal (`whatsapp`, `sms`), validación `isFormValid` (`nombreNegocio` y al menos un medio de contacto) y envío de payload limpio a `PUT /api/negocio/configuracion`.
     - **`usePersonalMutations` (`lib/hooks/use-personal-mutations.ts`):**
       - `handleToggleActivo` (con confirmación Nivel 1 al desactivar) y `handleEliminarColaborador` (con confirmación Nivel 2): verifica que si `deleteProfesional.mutateAsync` o `updateProfesional.mutateAsync` rechaza con error del servidor (`403`/`409`/`500`), **no** elimina ni muta el estado local `setColaboradoresLocales`.
     - **`useLoginForm` (`lib/hooks/use-login-form.ts`):**
       - Validación inline de `emailError` y `passwordError` antes de llamar a `fetch`, manejo de error `401` en `POST /api/auth/login`, redirección a `/dashboard` en éxito y flujo `handleForgotPassword`.
     - **`useOnboardingForm` (`lib/hooks/use-onboarding-form.ts`):**
       - Secuencia completa de `save`: `PUT /api/auth/profile` → `PUT /api/negocio/configuracion` → `POST /api/negocio/sucursales` (`primeraSucursal: true`), manejo de conflicto `409 FIRST_BRANCH_EXISTS` invalidando caché de sucursales, y redirección a `/login` ante `401` de `useAuthMe`.
- **Criterio de "terminado" verificable:**
  - Comando: `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/critical-hooks.test.tsx && bunx tsc --noEmit`
  - Resultado esperado: `0 fail`, los 7 hooks probados directamente con `expect()` de estado y efectos, y `tsc` exit `0`.
- **Riesgos y mitigación:**
  - *Riesgo:* Contaminación de `globalThis.fetch` o `globalThis.document` hacia otros archivos de test.
  - *Mitigación:* Encapsular cada test dentro del helper `withMinimalDom` que guarda y restaura todas las propiedades de `globalThis` en un bloque `try / finally`.

---

## Verification Plan

### Automated Tests

Una vez completados los 3 lotes (`T1` a `T13`), ejecutar la batería completa de verificación local en `/home/localhostdiluk/Escritorio/Agendur`:

1. **Verificación de Tipos (`tsc` + `next typegen`):**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur && bun run typecheck
   ```
   - *Resultado esperado:* `exit 0` (`0` errores de TypeScript).

2. **Linter (`eslint`):**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur && bun run lint
   ```
   - *Resultado esperado:* `exit 0` (`0` errores de ESLint).

3. **Suite Unitaria Completa (`bun test`) y Aislamiento de Módulos:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur && bun run test
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/processing-overlay.test.tsx tests/realtime.test.ts
   cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/errors.test.tsx tests/realtime.test.ts
   ```
   - *Resultado esperado:* `exit 0` (`0 fail` en todos los archivos existentes más los 4 nuevos archivos de test `login-ui.test.tsx`, `sentry-config.test.ts`, `route-handlers-coverage.test.ts`, `critical-hooks.test.tsx`).

4. **Verificación de Límites de Líneas (`REGLAS_FRONTEND.md` §1 y `REGLAS_BACKEND.md` §1) y Marcadores:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur && \
     wc -l apps/web/app/\(auth\)/login/page.tsx apps/web/app/\(negocio\)/sucursales/page.tsx \
           apps/web/lib/utils/shell-navigation.ts apps/web/lib/utils/cita-manual-helpers.ts apps/web/lib/utils/sentry-scrub.ts \
           apps/web/lib/hooks/use-shell-header.ts apps/web/lib/hooks/use-shell-branch.ts apps/web/lib/hooks/use-login-form.ts \
           apps/web/lib/hooks/use-cita-drawer-state.ts apps/web/lib/hooks/use-negocio-horarios.ts \
           apps/web/lib/hooks/use-modal-colaborador-edit.ts apps/web/lib/hooks/use-configuracion-portal.ts \
           apps/web/lib/hooks/use-configuracion-form.ts apps/web/lib/hooks/use-negocio-queries.ts \
           apps/web/lib/hooks/use-negocio-mutations.ts apps/web/lib/hooks/use-modal-sucursal-form.ts \
           apps/web/lib/hooks/use-modal-servicio-form.ts apps/web/lib/hooks/use-sucursales-mutations.ts \
           apps/web/lib/hooks/use-negocio-citas.ts apps/web/lib/hooks/use-cita-manual-form.ts \
           apps/web/lib/backend/sucursales/servicio.ts apps/web/lib/backend/reservas/citas-negocio.ts
   ```
   - *Resultado esperado:*
     - `page.tsx`: `<= 100` líneas.
     - `lib/hooks/*.ts` y `lib/utils/*.ts`: `<= 100` líneas.
     - Componentes `.tsx` (fuera de `components/ui/**`): `<= 150` líneas.
     - `app/api/**/route.ts`: `<= 150` líneas.
     - `lib/backend/**/*.ts`: `<= 250` líneas.
     - `0` ocurrencias de `console.log` en `apps/web/lib/backend/notificaciones/whatsapp-service.ts`, `0` ocurrencias de `"00000000-0000-0000-0000-000000000000"` en `apps/web/lib/`, y `0` ocurrencias de `<PendingField>` en `apps/web/components/landing/Legal*.tsx`.

5. **Build de Producción 100% Offline (`next build`) e Integridad Git:**
   ```bash
   cd /home/localhostdiluk/Escritorio/Agendur && bun run build && git diff --check
   ```
   - *Resultado esperado:* `bun run build` con `exit 0` (`42/42` rutas compiladas) y `git diff --check` con `exit 0` (salida vacía).

### Manual Verification (Checklist Pre-Lanzamiento en Staging)

1. **Navegación y Honestidad UI (`INC-01`, `INC-02`, `INC-04`, `INC-08`, `INC-09`, `INC-10`, `INC-16`):**
   - Verificar en el panel (`Sidebar` y `MobileNavigation`) que `Pagos y facturación` y `Reportes` aparecen deshabilitados con badge `"Pronto"` y que el botón `"Mejorar plan o gestionar"` del Dashboard redirige a `/configuracion?tab=suscripcion`.
   - Abrir `⌘K`/`Ctrl+K` en el Header, escribir `"Calendario"` o `"Configuración"`, pulsar `Enter` y confirmar que navega a la ruta seleccionada; verificar que la campana de notificaciones inicia sin punto naranja falso.
   - En `/login`, confirmar que `"Continuar con Google"` aparece deshabilitado con `"Próximamente"`, que enviar campos inválidos muestra errores inline bajo cada input y que `"¿Olvidaste tu contraseña?"` ejecuta el flujo de recuperación.
   - En `/reserva/[negocioSlug]`, crear una cita y verificar que la pantalla final refleja el estado real (`pendiente_pago` vs `confirmada`) y despliega la `politica_cancelacion` real del negocio al pulsar `"Cancelar cita"`.
2. **Flujos Operativos Core y Legales (`INC-03`, `INC-05`, `INC-06`, `INC-07`, `INC-11`, `INC-15`):**
   - En `/personal` (pestaña `Turnos y Jornadas` y modal `Editar Colaborador`) y en `/sucursales` (modal `Editar Sucursal`), modificar y guardar el horario semanal y verificar que persiste tras recargar.
   - En `/configuracion?tab=suscripcion`, probar la selección de plan `Starter`, `Pro` y solicitud `Business`, y verificar que `"Gestionar en Stripe"` solo aparece cuando el negocio tiene `customer_external_id`.
   - En `/configuracion?tab=usuarios` (como `owner`), vincular un colaborador con rol `manager` o `receptionist` y cambiar su estado activo.
   - En `/agendas`, abrir `"Agendar Cita Manual"`, seleccionar sucursal, servicio, profesional y horario disponible real y confirmar que la cita se crea vía `POST /api/negocio/citas`.
   - Visitar `/legal/terminos` y `/legal/privacidad` y confirmar que no existe ninguna etiqueta `"Por completar:"` ni `"Versión Preliminar"`.
