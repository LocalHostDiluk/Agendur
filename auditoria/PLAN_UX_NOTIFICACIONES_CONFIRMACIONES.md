# Plan Integral UX/UI: Sistema de Notificaciones (`sileo`), Cuadros de Confirmación (`ConfirmDialog`) y Modales Nativos (`/modern-web-guidance`)

> **Documento de Auditoría y Plan de Implementación Canónico**
> **Alcance:** `apps/web` (Sistema de diseño de Agendur, `REGLAS_FRONTEND.md`, `modern-web-guidance`).
> **Restricciones:** Cumplimiento estricto de límites `wc -l` (`page.tsx`/`layout.tsx`/`loading.tsx <= 100`, componentes `.tsx <= 150`, hooks/utilidades `.ts <= 100`, `components/ui/**` exento), `0` ciclos SCC, `0` warnings ESLint y compatibilidad total con la suite `bun run test`.

---

## 1. Diagnóstico de Primitivas de Diálogo y Notificaciones (`components/ui/` y `lib/`)

### 1.1 `apps/web/components/ui/Modal.tsx` (226 líneas — Exento por `components/ui/**`)
- **Estado actual:**
  - **Positivo:** Utiliza `<dialog>` nativo con `dialog.showModal()`, `closeTopLayer()` con probe real `canTransitionDisplay()` para el bug de Firefox 129+ (`transition-behavior: allow-discrete`), `aria-labelledby={title ? titleId : undefined}` y `aria-describedby={description ? descriptionId : undefined}`.
  - **Brechas frente a `modern-web-guidance` (`dialog`, `light-dismiss-a-dialog`, `prevent-page-scroll-under-modal-dialog`, `animate-to-from-top-layer`) y `Design-system.md`:**
    1. **Ausencia de `closedby` declarativo:** No declara `closedby="any"` (o prop configurable `closedBy?: "any" | "closerequest" | "none"`), dependiendo únicamente de eventos `onPointerDown`/`onClick` manuales en vez de usar `closedby` con el fallback por coordenadas solo cuando `!('closedBy' in HTMLDialogElement.prototype)`.
    2. **Falta de contención de scroll CSS en top-layer (`globals.css`):** `dialog.modal-dialog` y `dialog.modal-dialog::backdrop` en `apps/web/app/globals.css` no declaran `overscroll-behavior: contain` en `dialog:modal` ni `overflow: hidden; overscroll-behavior: contain;` en `dialog::backdrop`.
    3. **Duración de transición desalineada con `Design-system.md §11.2`:** En `globals.css` (líneas 1395 y 1410), `dialog.modal-dialog` usa `transition-duration: 0.2s` en lugar de `var(--motion-slow)` (`320ms`).
    4. **Falta de variante semántica (`default | warning | destructive`) y protección `isDirty`:** `ModalProps` no ofrece variante de encabezado/borde superior para modales de advertencia o acción sensible ni soporte opcional `preventDismissWhenDirty` (`closedby="none"`).

### 1.2 `apps/web/components/ui/ConfirmDialog.tsx` (575 líneas — Exento por `components/ui/**`) y `apps/web/lib/hooks/use-confirm-dialog.ts` (96 líneas)
- **Estado actual:**
  - Existe `ConfirmDialog` con soporte de 2 niveles (`level: 1 | 2`), diccionario `ACTION_CONFIGS` con 8 acciones base (`logout`, `cancelar_cita`, `descartar_cambios`, `eliminar_sucursal`, `eliminar_servicio`, `eliminar_personal`, `eliminar_cuenta`, `cancelar_suscripcion`) + `"custom"`, `autoFocus` en el botón seguro (`Cancelar` / `Seguir editando`) y protección IME (`e.nativeEvent.isComposing || e.keyCode === 229`) al presionar `Enter` en el input de verificación de Nivel 2.
  - **Brechas técnicas y de diseño detectadas:**
    1. **No usa `<dialog>` nativo ni `top-layer`:** Renderiza `<div className="fixed inset-0 z-50 ..."><div role="alertdialog" aria-modal="true">` y bloquea el scroll mutando `document.body.style.overflow = "hidden"`, lo cual contradice directamente `dialog` y `prevent-page-scroll-under-modal-dialog` de `modern-web-guidance` (causa salto de layout al ocultar la barra de scroll raíz y no marca el documento subyacente como `inert`, permitiendo que `Tab` escape del diálogo hacia el fondo).
    2. **Violación de `Design-system.md §9` y `§11.1` en botón destructivo:** `ConfirmDialog` tiene `useTicketButton = true` por defecto y aplica `.btn-ticket` en Nivel 2, pero `Design-system.md §9` establece expresamente: *"Sin botones con muesca en acciones destructivas"* y `§11.1` restringe la muesca en botón primario únicamente a *"Páginas de error y envío final `Confirmar mi cita` del portal"*. *(Nota de compatibilidad con tests: `apps/web/tests/confirm-dialog.test.tsx` línea 195 verifica explícitamente `useTicketButton={true}` y `useTicketButton={false}`; por tanto, la prop `useTicketButton` debe conservarse pero su valor por defecto en flujos destructivos reales o llamadas de negocio debe ser `false`, manteniendo compatibilidad con las aserciones existentes de `confirm-dialog.test.tsx`).*
    3. **Contraste de botón destructivo (`Design-system.md §3.3` y `§4.1`):** `ConfirmDialog` usa `bg-danger bg-[var(--danger)]` en vez de `bg-[var(--danger-action)]` (`#B93643`, ratio 5.72:1 con texto blanco en claro y oscuro; `--danger` en oscuro es `#E9696B` con apenas 3.14:1 sobre blanco), manteniendo las clases esperadas por `confirm-dialog.test.tsx` o combinándolas de forma compatible.
    4. **Falta de asociación completa en `aria-describedby`:** Cuando un diálogo tiene tanto `description` como `consequences` (ej. un diálogo que explica contexto + lista de bullets), `describedBy` (línea 383) elige `descriptionId` **o** `consequencesId`, ignorando `consequencesId` si `description` existe. Debe concatenar ambos IDs separados por espacio (`[description ? descriptionId : null, consequences?.length ? consequencesId : null].filter(Boolean).join(" ") || undefined`).
    5. **Atributos de input en Nivel 2 (`forms` guide):** Al input de confirmación por texto exacto (línea 530) le faltan `autoCorrect="off"` y `autoCapitalize="none"` para evitar que el teclado móvil altere mayúsculas o corrija el nombre de la sucursal/correo al escribirlo.

### 1.3 Modales Operativos en `apps/web/components/negocio/modales/` y `personal/`
- `ModalNuevaSucursal.tsx` (138 líneas), `ModalNuevoServicio.tsx` (86 líneas), `ModalNuevoColaborador.tsx` (107 líneas), `ModalEditarColaborador.tsx` (117 líneas), `ModalNuevaCitaManual.tsx` (136 líneas) y `PersonalRolesModal.tsx` (121 líneas) construyen manualmente `<div className="fixed inset-0 z-50">` con `useModalEscapeAndScrollLock` (`document.body.style.overflow = "hidden"`), sin `<dialog>` nativo, sin focus containment (`inert`), sin retorno automático de foco al botón invocador y sin confirmación `descartar_cambios` cuando el usuario intenta cerrar con cambios sin guardar (`isDirty`).
- En `ModalNuevoColaborador.tsx` (línea 55), el botón de cerrar usa `focus:outline-hidden` **sin** `focus-visible:outline-2`, violando `REGLAS_FRONTEND.md §6`.

### 1.4 Sistema de Notificaciones Sileo (`lib/utils/toast.ts`, `toast-config.ts`, `toast-dedupe.ts`, `SileoToaster.tsx`)
- **Estado actual:**
  - `notify` centraliza `error`, `warning`, `info`, `success`, `action`, `promise`, `dismiss` y `clear`.
  - **Brechas detectadas:**
    1. **Doble disparo de toast de error en mutaciones:** `apps/web/lib/query/client.ts` (líneas 39–52) define un `MutationCache.onError` global que dispara `notify.error(error.message)` en **toda** mutación fallida. Simultáneamente, todos los hooks y componentes (`use-cita-drawer-state.ts`, `use-personal-mutations.ts`, `use-sucursales-mutations.ts`, `use-configuracion-form.ts`, `use-modal-sucursal-form.ts`, etc.) capturan el `try/catch` de `mutateAsync` y vuelven a llamar `notify.error(...)`. Como `toast-dedupe.ts` no deduplica por ventana temporal (su nombre es `toast-dedupe.ts` pero solo inyecta el botón `"Cerrar"` sin ningún `Map` de deduplicación de `title + description` en ventana de ~1.5 s), el usuario recibe **dos toasts de error seguidos** por cada fallo de red o validación API.
    2. **Llamadas invertidas a `notify.error(title, description)`:** La firma de `notify.error(error: unknown, fallbackDescription?: string)` recibe el objeto `error` en el primer parámetro y el fallback en el segundo. Sin embargo, múltiples archivos llaman `notify.error("No se pudo actualizar", msg)` o `notify.error("Faltan datos", "Selecciona un recurso y una fecha.")` pasando un título estático como `error` y el mensaje real como `fallbackDescription`. En `getHumanErrorMessage`, si el primer string es `"No se pudo guardar"` (< 120 chars y no coincide con `ERROR_RULES`), ignora el segundo parámetro (`fallbackMessage`) y muestra `title: "Atención", description: "No se pudo guardar"`, **perdiendo por completo el mensaje real del error** (`err.message`).
    3. **Toasts sin descripción o con contexto insuficiente:** En `ImageUploadButton.tsx` (`notify.success("Imagen cargada")`), `use-shell-actions.ts` (`notify.error("No se pudo cambiar el negocio")`) y `ConfiguracionTabNegocio.tsx` (`notify.error("No se pudo cargar la vista previa del logotipo.")`) falta descripción orientativa para el usuario.
    4. **Accesibilidad de región de notificaciones (`persistent-toast-notifications` y `accessibility`):** `SileoToaster.tsx` no envuelve ni expone una región semántica identificable (`role="region" aria-label="Notificaciones"`) ni un anunciador `aria-live="polite"` / `ariaNotify` fallback para lectores de pantalla cuando aparecen toasts mientras el foco está en un control.

---

## 2. Auditoría Exhaustiva Flujo por Flujo (Dónde Existen y Dónde Faltan Confirmaciones)

| # | Flujo / Módulo | Acción Específica | Archivos Involucrados (`wc -l`) | ¿Existe Confirmación? | Diagnóstico Detallado y Brechas UX/UI |
|---|---|---|---|---|---|
| **1.1** | **Cerrar sesión (Logout)** | Clic en "Cerrar Sesión" en Sidebar (desktop, tablet colapsado y drawer móvil) | `Sidebar.tsx` (132), `SidebarFooter.tsx` (140), `use-shell-actions.ts` (70) | **Sí** (`type: "logout"`, Nivel 1) | `useShellActions` invoca `confirmAction("logout")` antes de `POST /api/auth/logout`. **Brechas:** (1) En `SidebarFooter.tsx` (líneas 93 y 118) los botones "Cerrar Sesión" y "Colapsar menú" tienen `focus:outline-hidden` sin anillo `:focus-visible`, violando `REGLAS_FRONTEND.md §6`. (2) `handleLogout` hace `fetch` directo y mientras ejecuta la petición el modal ya se cerró; si hay cambios sin guardar en formularios abiertos o si falla la red, redirige igualmente a `/login`. |
| **1.2** | **Cambio de Negocio Activo** | Selector de negocio en `SidebarHeader` (`onSwitchBusiness`) | `SidebarHeader.tsx`, `use-shell-actions.ts` (70) | **No** | Cambiar de negocio limpia `localStorage`, invalida toda la caché y redirige a `/dashboard` inmediatamente al primer clic sin advertir si el usuario está en medio de una edición ni mostrar toast de éxito con el nombre del negocio activado. |
| **2.1** | **Citas (`/agendas` y `/dashboard`)** | **Cancelar cita** desde `CitaDetailDrawer` | `CitaDetailDrawer.tsx` (144), `use-cita-drawer-state.ts` (90) | **Sí** (`type: "cancelar_cita"`, Nivel 1) | Confirma antes de pasar a `"cancelada"`. **Brecha:** No ofrece acción contextual en Sileo ni informa si el cliente tenía anticipo pagado (`monto_anticipo_pagado > 0`) en las consecuencias del diálogo. |
| **2.2** | **Citas (`/agendas`)** | **Marcar como `"no_asistio"`** (Inasistencia) | `CitaDetailDrawer.tsx` (144), `use-cita-drawer-state.ts` (90) | **NO (Falta)** | **Crítico:** En `CitaDetailDrawer.tsx` (línea 121), el botón `"Marcar no asistió"` está justo encima de `"Cancelar cita"` y debajo de `"Marcar completada"`. Un clic accidental marca inmediatamente la cita como `"no_asistio"` sin confirmación. Una vez en `"no_asistio"`, `canCancel` pasa a `false` (línea 38) y **desaparecen todos los botones de acción del drawer**, dejando el cambio irreversible desde la UI. |
| **2.3** | **Citas (`/agendas`)** | **Marcar como `"completada"`** | `CitaDetailDrawer.tsx` (144), `use-cita-drawer-state.ts` (90) | **NO (Falta)** | **Crítico:** Igual que `"no_asistio"`, al pulsar `"Marcar completada"` (línea 112) se ejecuta la mutación de inmediato sin confirmación y desaparecen las acciones del drawer (`canCancel = false`), impidiendo revertir un clic accidental en móvil o escritorio. |
| **2.4** | **Citas (`/agendas`)** | **Descartar notas internas sin guardar o cerrar `ModalNuevaCitaManual` con datos capturados** | `CitaDetailDrawer.tsx` (144), `ModalNuevaCitaManual.tsx` (136) | **NO (Falta)** | Si la recepcionista escribió notas internas en `CitaDetailDrawer` y aún no pulsó `"Guardar notas"`, o llenó datos del cliente en `ModalNuevaCitaManual` y hace clic en el backdrop o `Esc`, el drawer/modal se cierra perdiendo el texto sin mostrar `ConfirmDialog` (`type: "descartar_cambios"`). |
| **2.5** | **Citas (`/dashboard`)** | Listado de citas recientes y próximas (`DashboardCitaRow`, `DashboardCitaCard`) | `DashboardCitas.tsx` (73), `DashboardCitaRow.tsx` (76), `DashboardCitaCard.tsx` (89) | N/A (Solo lectura) | Actualmente las filas/tarjetas del dashboard son solo informativas y llevan a `/agendas` mediante `"Ver agenda completa"`. |
| **3.1** | **Personal (`/personal`)** | **Eliminar colaborador/profesional** | `PersonalView.tsx` (107), `use-personal-mutations.ts` (80), `PersonalColaboradorActions.tsx` (89) | **Sí** (`type: "eliminar_personal"`, Nivel 2) | Pide escribir el nombre completo exacto del colaborador. |
| **3.2** | **Personal (`/personal`)** | **Desactivar / Reactivar colaborador** desde el directorio | `use-personal-mutations.ts` (80), `PersonalColaboradorActions.tsx` (89) | **Parcial** (Solo al desactivar desde el directorio) | Al desactivar desde el botón de fila abre `ConfirmDialog` Nivel 1 (`"¿Desactivar colaborador?"`). **Brechas:** (1) El copy en `use-personal-mutations.ts` línea 25 usa `"¿Estás seguro de desactivar a...?"` — prohibido expresamente por `Design-system.md §1.2` (*"Evitar `¿Estás seguro?`"*). (2) El botón de confirmación usa variante `grape` en vez de destructiva/warning porque `type: "custom"` en Nivel 1 toma `confirmButtonVariant: "grape"` por defecto. (3) Al desactivar al colaborador desde `ModalEditarColaborador` (`ColaboradorModalEstadoField`) y guardar, **no** se advierte de las consecuencias. |
| **3.3** | **Personal y Usuarios (`/configuracion?tab=usuarios` y `/personal`)** | **Cambiar rol (`manager` / `receptionist`) o Desactivar acceso de usuario** en `ConfiguracionTabUsuarios` | `ConfiguracionTabUsuarios.tsx` (141), `ConfiguracionForm.tsx` (143) | **NO (Falta)** | **Crítico:** En `ConfiguracionTabUsuarios.tsx` (líneas 118–121), cambiar el `<select>` de rol entre `Administrador` (acceso total a todas las sedes) y `Recepcionista` (restringido a una sede) dispara `onUpdatePersonal` **instantáneamente en `onChange`** sin confirmación. Asimismo, el botón `"Desactivar"` (línea 128) revoca el acceso al panel de inmediato al primer clic sin confirmación Nivel 1. |
| **3.4** | **Personal (`/personal` tab Horarios)** | **Reducir días laborales o cambiar horario semanal de profesional / horario especial** | `ModalEditarColaborador.tsx` (117), `HorariosEspecialesPanel.tsx` (137), `use-horarios-especiales-state.ts` (94) | **NO (Falta)** | En `HorariosEspecialesPanel.tsx`: (1) Pulsar `"Eliminar"` en una excepción/cierre especial (línea 125) borra la fecha de inmediato sin confirmación. (2) Guardar un `"Cierre completo"` (`cerrado === true`) para una sucursal o profesional en una fecha concreta se ejecuta sin advertir que bloqueará las reservas online de ese día. |
| **4.1** | **Sucursales (`/sucursales`)** | **Eliminar sucursal** | `use-sucursales-mutations.ts` (91), `SucursalesBranchRow.tsx` (119), `SucursalesBranchCard.tsx` (112) | **Sí** (`type: "eliminar_sucursal"`, Nivel 2) | Pide escribir el nombre exacto de la sucursal. |
| **4.2** | **Sucursales (`/sucursales`)** | **Pausar / Desactivar sucursal** (`handleToggleSucursalActiva`) | `use-sucursales-mutations.ts` (91), `SucursalesBranchRow.tsx` (119), `SucursalesBranchCard.tsx` (112) | **NO (Falta)** | **Crítico:** Pulsar `"Pausar"` en una sucursal activa ejecuta `PATCH /api/negocio/sucursales` con `activa: false` al primer clic sin confirmación, ocultando inmediatamente la sede del portal público de reservas. |
| **4.3** | **Sucursales (`/sucursales` y `/personal` tab Horarios)** | **Modificar horario semanal de sucursal o zona horaria de sucursal** | `PersonalHorarios.tsx` (146), `ModalNuevaSucursal.tsx` (138), `use-modal-sucursal-form.ts` (99) | **NO (Falta)** | En `PersonalHorarios.tsx`, si el usuario edita los días de apertura de una sede y cambia de sede en el `<select>` sin guardar, o si reduce días de apertura de una sede activa, no hay aviso. En `ModalNuevaSucursal.tsx`, cerrar el modal con cambios sin guardar (`state !== null`) descarta los cambios sin `ConfirmDialog` (`descartar_cambios`). |
| **5.1** | **Servicios (`/sucursales` tab Catálogo de Servicios)** | **Eliminar servicio** | `use-sucursales-mutations.ts` (91), `SucursalesServiceRow.tsx` (90), `SucursalesServiceCard.tsx` (87) | **Sí** (`type: "eliminar_servicio"`, Nivel 2) | Pide escribir el nombre exacto del servicio. |
| **5.2** | **Servicios (`/sucursales` tab Catálogo de Servicios)** | **Pausar / Desactivar servicio** (`handleToggleServicioActivo`) | `use-sucursales-mutations.ts` (91), `SucursalesServiceRow.tsx` (90), `SucursalesServiceCard.tsx` (87) | **NO (Falta)** | **Crítico:** Pulsar `"Pausar"` en un servicio activo ejecuta `updateServicio.mutateAsync({ id, activo: false })` al primer clic sin confirmación, retirándolo de inmediato del portal público. |
| **5.3** | **Servicios (`ModalNuevoServicio`)** | **Modificar precio o duración de un servicio existente / Cerrar con cambios sin guardar** | `ModalNuevoServicio.tsx` (86), `use-modal-servicio-form.ts` (90) | **NO (Falta)** | Cerrar `ModalNuevoServicio` tras haber editado campos (`state !== null`) pierde los cambios sin mostrar `descartar_cambios`. |
| **6.1** | **Configuración (`/configuracion`)** | **Eliminar cuenta del negocio** | `ConfiguracionForm.tsx` (143), `ConfiguracionDeleteAccountModal.tsx` (28) | **Sí** (`type: "eliminar_cuenta"`, Nivel 2) | Pide escribir el correo electrónico exacto del propietario. |
| **6.2** | **Configuración (`/configuracion`)** | **Cambiar de tab (`perfil`, `politicas`, `usuarios`, `plantillas`, `suscripcion`) con cambios sin guardar (`isDirty`)** | `ConfiguracionForm.tsx` (143), `ConfiguracionTabs.tsx` (102), `use-configuracion-form.ts` (97) | **NO (Falta)** | Si el usuario modifica la política de cancelación, plantillas, moneda o zona horaria y cambia a la pestaña `"Usuarios"` o `"Suscripción"`, el formulario no advierte ni confirma `descartar_cambios`, o mantiene estado sucio oculto sin visibilidad. |
| **6.3** | **Configuración (`/configuracion`)** | **Guardar cambios sensibles: Zona Horaria Oficial (`zonaHoraria`), Moneda Comercial (`monedaPrincipal`) o activar Cobro de Anticipo** | `ConfiguracionTabNegocio.tsx` (150), `ConfiguracionTabPoliticas.tsx`, `use-configuracion-form.ts` (97) | **NO (Falta)** | **Crítico:** Cambiar la `zonaHoraria` o `monedaPrincipal` del negocio altera la interpretación de horarios del portal público y la divisa mostrada en todos los servicios. Se guarda sin pedir confirmación de impacto comercial. |
| **7.1** | **Portal Público Cliente (`/reserva/[negocioSlug]`)** | **Confirmación antes de enviar reserva o mostrar política de cancelación** | `BookingPortal.tsx` (146), `BookingStepDatos.tsx` (145), `BookingConfirmation.tsx` (147), `use-booking-form.ts` (91) | **Parcial** (Inline toggle en `BookingConfirmation`) | En `BookingConfirmation.tsx` (línea 110), el botón `"Cancelar cita"` solo alterna un bloque inline (`showCancelInfo`) que indica llamar por teléfono a la sede. **Brechas:** (1) Cuando el cliente está en el paso final (`BookingStepDatos`) o intenta retroceder/cambiar sucursal después de haber elegido servicio y hora (`use-booking-wizard.ts`), la invalidación ocurre con un banner pero al pulsar `"Cancelar cita"` en el comprobante final el diseño objetivo (`Design-system.md §7.7`) especifica abrir un cuadro de confirmación claro con la política real del negocio y teléfono de contacto accionable (`tel:`). |

---

## 3. Diseño de la Solución Arquitectónica

### 3.1 Evolución de `ConfirmDialog` y `Modal` en `components/ui/` (Cumpliendo `/modern-web-guidance` y `Design-system.md`)

1. **Top-Layer y Contención de Scroll en `apps/web/app/globals.css`:**
   - Añadir las reglas obligatorias de `dialog` y `prevent-page-scroll-under-modal-dialog`:
     ```css
     dialog:modal {
       overscroll-behavior: contain;
     }
     dialog::backdrop {
       overflow: hidden;
       overscroll-behavior: contain;
     }
     ```
   - Alinear la duración de `dialog.modal-dialog` y `dialog.modal-dialog::backdrop` con `var(--motion-slow, 0.32s)` (`Design-system.md §11.2`), manteniendo `0.1s` en `@media (prefers-reduced-motion: reduce)`.
   - Añadir la utilidad `.visually-hidden:where(:not(:focus-within, :active))` para anuncios accesibles de lector de pantalla (`accessibility` y `accessible-error-announcement`).

2. **Mejora de `apps/web/components/ui/Modal.tsx`:**
   - Agregar `closedBy?: "any" | "closerequest" | "none"` (por defecto `"any"`) aplicando el atributo HTML `closedby={closedBy}` en `<dialog>` y limitando el fallback JS de `onPointerDown`/`onClick` solo a cuando `closedBy === "any"`.
   - Agregar prop `onBeforeClose?: () => boolean | Promise<boolean>` para que los modales con formularios (`ModalNuevaSucursal`, `ModalNuevoServicio`, `ModalNuevoColaborador`, `ModalEditarColaborador`, `ModalNuevaCitaManual`) puedan interceptar tanto `Esc` (`onCancel`), clic en backdrop y botón `X` cuando el formulario tenga cambios sin guardar (`isDirty`), disparando `ConfirmDialog` (`type: "descartar_cambios"`).
   - Eliminar cualquier necesidad de `useModalEscapeAndScrollLock` (`document.body.style.overflow = "hidden"`).

3. **Evolución de `apps/web/components/ui/ConfirmDialog.tsx` y `apps/web/lib/types/index.ts`:**
   - **Compatibilidad SSR + `<dialog>` / Top-Layer:**
     - Mantener intactas las firmas de `ConfirmDialogProps`, `ConfirmDialogOptions`, `ACTION_CONFIGS` y los atributos verificados por `apps/web/tests/confirm-dialog.test.tsx` (`role="alertdialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, `max-w-[400px]`, `max-w-[460px]`, `border-t-[3px]`, `autoFocus` en el botón seguro Cancelar).
     - Sustituir la mutación `document.body.style.overflow = "hidden"` por contención CSS (`overscroll-behavior: contain`) y manejo de foco seguro dentro del diálogo (trap de `Tab` / `Shift+Tab` entre los elementos interactivos del diálogo y restauración automática a `document.activeElement` previo al cerrar), garantizando que el teclado nunca escape al documento de fondo y que `renderToStaticMarkup` en `confirm-dialog.test.tsx` siga produciendo exactamente el HTML esperado.
   - **Nuevas variantes y opciones en `ConfirmDialogOptions`:**
     - Permitir `confirmButtonVariant?: "grape" | "danger" | "danger-ghost" | "warning"` en `ConfirmDialogOptions` para que las confirmaciones `"custom"` (como desactivar colaborador, pausar sucursal, pausar servicio, marcar cita como `"no_asistio"` o cambio sensible de configuración) puedan elegir explícitamente `"danger"` o `"grape"` sin quedar forzadas a `"grape"` en Nivel 1.
     - Corregir `aria-describedby` en `ConfirmDialog.tsx` para que combine `[description ? descriptionId : null, consequences?.length ? consequencesId : null].filter(Boolean).join(" ") || undefined`.
     - Añadir `autoCorrect="off"` y `autoCapitalize="none"` al `<input>` de verificación de Nivel 2.
     - Eliminar la frase `"¿Estás seguro...?"` de todos los consumidores (`Design-system.md §1.2`).

### 3.2 Mejora Integral del Sistema de Notificaciones con `sileo` (`lib/utils/toast*.ts` y `SileoToaster.tsx`)

1. **Deduplicación real por ventana de tiempo en `apps/web/lib/utils/toast-dedupe.ts` (<= 100 líneas):**
   - Implementar un registro en memoria `recentToasts = new Map<string, { id: string; timestamp: number }>()` con ventana de `1500ms` sobre la clave `${type}:${title}:${description ?? ""}`.
   - Esto elimina de raíz el problema del **doble toast de error** cuando `MutationCache.onError` (`lib/query/client.ts`) y el bloque `catch` local del hook disparan `notify.error` para la misma mutación fallida.
2. **Normalización inteligente de argumentos en `notify.error` (`apps/web/lib/utils/toast.ts` y `toast-config.ts`):**
   - Detectar cuando `notify.error` es llamado con dos strings (`notify.error("No se pudo guardar", err.message)`): si `typeof error === "string"` y `fallbackDescription` contiene el detalle específico, humanizar `fallbackDescription` a través de `getHumanErrorMessage` y conservar el título contextual si no hubo match en `ERROR_RULES`. Así ningún mensaje de error detallado se pierde ni se reemplaza por un genérico `"Atención: No se pudo guardar"`.
   - Ampliar `ERROR_RULES` en `toast-config.ts` (manteniendo `< 100` líneas) para cubrir conflictos de horario (`409` / `"ocupado"` / `"overlap"`), límite de plan (`"límite"` / `"plan"` / `"suscripción"`) y validación de campos.
3. **Región accesible y anuncios para lectores de pantalla en `apps/web/components/theme/SileoToaster.tsx`:**
   - Envolver el contenedor en `<section aria-label="Notificaciones del sistema">` y conectar un live region polite (`.visually-hidden` con `aria-live="polite"`) o `ariaNotify` (cuando esté disponible en el navegador) desde `toast-dedupe.ts` para cumplir con la guía `persistent-toast-notifications` de `modern-web-guidance`.

---

## 4. Plan de Implementación Paso a Paso por Lotes de Archivos Disjuntos

> **Regla de oro:** Ningún archivo de los lotes siguientes comparte edición simultánea entre lotes, y cada archivo modificado o creado se mantiene estrictamente dentro de su límite de líneas (`wc -l`).

### Lote 1: Fundamentos CSS Top-Layer, Sistema Sileo Deduplicado y Primitivas `Modal` / `ConfirmDialog`

**Archivos del Lote 1 (disjuntos de los demás lotes):**
1. `apps/web/app/globals.css`
2. `apps/web/lib/types/index.ts`
3. `apps/web/lib/utils/toast-dedupe.ts` (actual: 31 líneas → objetivo: ~75 líneas `<= 100`)
4. `apps/web/lib/utils/toast-config.ts` (actual: 95 líneas → objetivo: ~95 líneas `<= 100`)
5. `apps/web/lib/utils/toast.ts` (actual: 84 líneas → objetivo: ~88 líneas `<= 100`)
6. `apps/web/components/theme/SileoToaster.tsx` (actual: 23 líneas → objetivo: ~45 líneas `<= 150`)
7. `apps/web/components/ui/Modal.tsx` (actual: 226 líneas — exento `components/ui/**`)
8. `apps/web/components/ui/ConfirmDialog.tsx` (actual: 575 líneas — exento `components/ui/**`)

**Cambios exactos del Lote 1:**
- En `globals.css`:
  - Añadir `dialog:modal { overscroll-behavior: contain; }` y `dialog::backdrop { overflow: hidden; overscroll-behavior: contain; }`.
  - Ajustar `dialog.modal-dialog` y `dialog.modal-dialog::backdrop` a `transition-duration: var(--motion-slow, 0.32s);`.
  - Añadir clase `.visually-hidden:where(:not(:focus-within, :active))` según `accessibility` de `modern-web-guidance`.
- En `lib/types/index.ts`:
  - Añadir `confirmButtonVariant?: "grape" | "danger" | "danger-ghost";` a `ConfirmDialogOptions`.
- En `lib/utils/toast-dedupe.ts`, `toast-config.ts`, `toast.ts` y `SileoToaster.tsx`:
  - Deduplicación en ventana de `1500ms` para evitar toasts duplicados entre `MutationCache` y `catch` local.
  - Soporte en `notify.error` para preservar tanto el título contextual como el mensaje humanizado del error.
  - Anuncio en live region accesible (`aria-live="polite"`) en `SileoToaster.tsx` sin robar el foco.
- En `components/ui/Modal.tsx`:
  - Añadir `closedBy?: "any" | "closerequest" | "none"` (`closedby={closedBy}`) y `onBeforeClose?: () => boolean | Promise<boolean>`.
- En `components/ui/ConfirmDialog.tsx`:
  - Soportar `confirmButtonVariant` personalizado desde `ConfirmDialogOptions`.
  - Eliminar `document.body.style.overflow = "hidden"` a favor de `overscroll-behavior: contain`, implementar ciclo de foco (`Tab` / `Shift+Tab`) contenido dentro del diálogo y restauración de foco al elemento disparador al cerrar.
  - Concatenar `descriptionId` y `consequencesId` en `aria-describedby` cuando ambos existan.
  - Añadir `autoCorrect="off"` y `autoCapitalize="none"` al input de verificación en Nivel 2.

---

### Lote 2: Shell de Navegación (Logout, Cambio de Negocio y Accesibilidad `:focus-visible`)

**Archivos del Lote 2:**
1. `apps/web/components/negocio/shell/SidebarFooter.tsx` (actual: 140 líneas → objetivo: ~142 líneas `<= 150`)
2. `apps/web/lib/hooks/use-shell-actions.ts` (actual: 70 líneas → objetivo: ~88 líneas `<= 100`)

**Cambios exactos del Lote 2:**
- En `SidebarFooter.tsx`:
  - Reemplazar `focus:outline-hidden` en el botón `"Cerrar Sesión"` (línea 93) y en `"Colapsar menú"` (línea 118) por `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BDA0E8]` (`Design-system.md §3.3`: *"El foco sobre tinta usa #BDA0E8, independientemente del tema global"* y `REGLAS_FRONTEND.md §6`).
- En `use-shell-actions.ts`:
  - En `handleSwitchBusiness(negocioId, negocioNombre?)`: agregar confirmación Nivel 1 con `confirmAction({ type: "custom", level: 1, title: "¿Cambiar de negocio activo?", description: "Se actualizará el panel con las sucursales, agenda y catálogo del negocio seleccionado.", confirmText: "Cambiar negocio", cancelText: "Cancelar" })` y mejorar el toast a `notify.success("Negocio cambiado", "El panel se actualizó al negocio seleccionado.")` y en caso de error `notify.error(err, "No se pudo cambiar el negocio activo.")`.

---

### Lote 3: Citas y Agendas (`CitaDetailDrawer`, Confirmación de `"no_asistio"` / `"completada"`, Protección `isDirty` en Notas y Cita Manual)

**Archivos del Lote 3:**
1. `apps/web/lib/hooks/use-cita-drawer-state.ts` (actual: 90 líneas → objetivo: ~96 líneas `<= 100`)
2. `apps/web/components/negocio/modales/CitaDetailDrawer.tsx` (actual: 144 líneas → objetivo: ~145 líneas `<= 150`)
3. `apps/web/lib/hooks/use-cita-manual-form.ts` (actual: 92 líneas → objetivo: ~96 líneas `<= 100`)
4. `apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx` (actual: 136 líneas → objetivo: ~140 líneas `<= 150`)

**Cambios exactos del Lote 3:**
- En `use-cita-drawer-state.ts`:
  - Extender `handleUpdateEstado` para que, además de `"cancelada"`, pida confirmación Nivel 1 antes de transicionar a estados finales irreversibles:
    - **`"no_asistio"`:** `title: "¿Marcar como inasistencia?"`, `description: "La cita quedará registrada como no asistida y no podrá editarse nuevamente."`, `confirmText: "Sí, marcar inasistencia"`, `confirmButtonVariant: "danger"`.
    - **`"completada"`:** `title: "¿Marcar cita como completada?"`, `description: "La cita se cerrará como atendida en la agenda y reportes."`, `confirmText: "Marcar completada"`, `confirmButtonVariant: "grape"`.
    - **`"cancelada"`:** Si `currentCita.monto_anticipo_pagado > 0`, añadir a `consequences` el recordatorio del anticipo registrado.
  - Añadir `handleRequestClose()` que verifica si `notas.trim() !== (currentCita?.notas_internas ?? "").trim()`; si hay cambios sin guardar en las notas, dispara `confirmAction("descartar_cambios")` antes de ejecutar `onClose()`.
- En `CitaDetailDrawer.tsx`:
  - Conectar el clic en backdrop, tecla `Escape` y botón `X` a `handleRequestClose`.
- En `use-cita-manual-form.ts` y `ModalNuevaCitaManual.tsx`:
  - Calcular `isDirty = Boolean(clienteNombre.trim() || clienteApellido.trim() || clientePhone.trim() || clienteEmail.trim() || notasCliente.trim())`.
  - Si `isDirty` es `true` al intentar cerrar, confirmar con `descartar_cambios` antes de limpiar y cerrar.

---

### Lote 4: Personal, Profesionales y Horarios Especiales (`/personal`)

**Archivos del Lote 4:**
1. `apps/web/lib/hooks/use-personal-mutations.ts` (actual: 80 líneas → objetivo: ~88 líneas `<= 100`)
2. `apps/web/lib/hooks/use-horarios-especiales-state.ts` (actual: 94 líneas → objetivo: ~98 líneas `<= 100`)
3. `apps/web/components/negocio/modales/HorariosEspecialesPanel.tsx` (actual: 137 líneas → objetivo: ~144 líneas `<= 150`)
4. `apps/web/components/negocio/modales/ModalNuevoColaborador.tsx` (actual: 107 líneas → objetivo: ~110 líneas `<= 150`)
5. `apps/web/components/negocio/modales/ModalEditarColaborador.tsx` (actual: 117 líneas → objetivo: ~122 líneas `<= 150`)

**Cambios exactos del Lote 4:**
- En `use-personal-mutations.ts`:
  - En `handleToggleActivo`: eliminar la frase `"¿Estás seguro de desactivar a...?"` (`Design-system.md §1.2`) y usar copy directo con consecuencias claras:
    - `title: \`¿Desactivar a ${colab.nombre} ${colab.apellido ?? ""}?\``
    - `description: "Dejará de aparecer en el portal público de reservas y no podrá recibir nuevas citas hasta que lo reactives."`
    - `confirmText: "Desactivar colaborador"`, `confirmButtonVariant: "danger"`.
  - Corregir las llamadas `notify.error(err, "No se pudo actualizar el estado del colaborador.")` y `notify.error(err, "No se pudo eliminar al colaborador.")` para pasar el objeto `err` como primer argumento.
- En `use-horarios-especiales-state.ts` y `HorariosEspecialesPanel.tsx`:
  - Integrar `useConfirmDialog()` en `useHorariosEspecialesState` y renderizar `<ConfirmDialog {...state.confirmDialogProps} />` en `HorariosEspecialesPanel.tsx`.
  - Confirmar antes de `deleteSchedule(date)` (`title: \`¿Eliminar horario especial del ${date}?\``, `description: "Se restaurará el horario habitual de la semana para esa fecha."`, `confirmText: "Eliminar horario"`, `confirmButtonVariant: "danger"`).
  - Confirmar antes de `saveSchedule()` cuando `cerrado === true` (`title: \`¿Confirmar cierre completo el ${fecha}?\``, `description: "No se podrán agendar citas en línea durante todo el día seleccionado."`, `confirmText: "Guardar cierre"`, `confirmButtonVariant: "danger"`).
  - Corregir llamadas `notify.error(error, "No se pudo guardar el horario especial.")`.
- En `ModalNuevoColaborador.tsx`:
  - Corregir `focus:outline-hidden` en el botón de cerrar (línea 55) añadiendo `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape`.

---

### Lote 5: Sucursales y Catálogo de Servicios (`/sucursales`)

**Archivos del Lote 5:**
1. `apps/web/lib/hooks/use-sucursales-mutations.ts` (actual: 91 líneas → objetivo: ~98 líneas `<= 100`)
2. `apps/web/lib/hooks/use-modal-sucursal-form.ts` (actual: 99 líneas → objetivo: ~99 líneas `<= 100`)
3. `apps/web/lib/hooks/use-modal-servicio-form.ts` (actual: 90 líneas → objetivo: ~96 líneas `<= 100`)

**Cambios exactos del Lote 5:**
- En `use-sucursales-mutations.ts`:
  - En `handleToggleSucursalActiva(suc)`: cuando `suc.activa === true` (pausar sucursal), solicitar confirmación Nivel 1 mediante `confirmDialog.confirm`:
    - `type: "custom"`, `level: 1`, `title: \`¿Pausar ${suc.nombre}?\``, `description: "La sucursal dejará de estar visible en el portal público de reservas hasta que vuelvas a activarla."`, `confirmText: "Pausar sucursal"`, `confirmButtonVariant: "danger"`.
  - En `handleToggleServicioActivo(id, activoActual, nombreServicio?)`: cuando `activoActual === true` (pausar servicio), solicitar confirmación Nivel 1:
    - `type: "custom"`, `level: 1`, `title: "¿Pausar este servicio?"`, `description: "Los clientes ya no podrán seleccionarlo en el portal público de reservas."`, `confirmText: "Pausar servicio"`, `confirmButtonVariant: "danger"`.
- En `use-modal-servicio-form.ts`:
  - Exponer `isDirty: state !== null` para que al editar precio/duración y cerrar sin guardar se prevenga la pérdida accidental.

---

### Lote 6: Configuración del Negocio y Gestión de Usuarios (`/configuracion`)

**Archivos del Lote 6:**
1. `apps/web/lib/hooks/use-configuracion-form.ts` (actual: 97 líneas → objetivo: ~99 líneas `<= 100`)
2. `apps/web/components/negocio/configuracion/ConfiguracionForm.tsx` (actual: 143 líneas → objetivo: ~148 líneas `<= 150`)
3. `apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx` (actual: 141 líneas → objetivo: ~147 líneas `<= 150`)

**Cambios exactos del Lote 6:**
- En `use-configuracion-form.ts` y `ConfiguracionForm.tsx`:
  - Calcular `isDirty` comparando `nombreNegocio`, `giroComercial`, `logoUrl`, `pais`, `zonaHoraria`, `monedaPrincipal`, `porcentajeAnticipo`, `telefonoRequerido`, `emailRequerido`, `notasHabilitadas` y `politicaCancelacion` contra `configuracion` inicial.
  - Usar `useConfirmDialog()` en `ConfiguracionForm.tsx`:
    1. **Cambio de pestaña con cambios sin guardar (`isDirty`):** Al cambiar desde una tab editable (`perfil`, `politicas`, `plantillas`) hacia otra tab con cambios pendientes, mostrar `ConfirmDialog` (`type: "descartar_cambios"`).
    2. **Cambios comerciales sensibles (`zonaHoraria` o `monedaPrincipal` modificadas):** Al pulsar `"Guardar cambios"` cuando `zonaHoraria !== configuracion.zonaHoraria` o `monedaPrincipal !== configuracion.monedaPrincipal`, mostrar `ConfirmDialog` Nivel 1 (`title: "¿Guardar cambios de moneda o zona horaria?"`, `description: "Actualizar la zona horaria o la moneda principal modificará la visualización de precios y horarios en tu portal público de reservas."`, `confirmText: "Guardar cambios"`).
- En `ConfiguracionTabUsuarios.tsx` y `ConfiguracionForm.tsx`:
  - En `handleUpdate` (`ConfiguracionForm.tsx`), antes de ejecutar `updatePersonal.mutateAsync(payload)`:
    - Si se está cambiando el `rol` (`manager` ↔ `receptionist`), pedir confirmación Nivel 1 explicando el cambio de permisos (`"Administrador tiene acceso a todas las sedes y configuración; Recepcionista solo opera la agenda de su sede asignada."`).
    - Si se está desactivando un miembro (`payload.activo === false`), pedir confirmación Nivel 1 (`title: "¿Desactivar acceso del usuario?"`, `description: "El colaborador perderá acceso inmediato al panel de Agendur."`, `confirmText: "Desactivar acceso"`, `confirmButtonVariant: "danger"`).

---

### Lote 7: Portal Público de Reservas (`/reserva/[negocioSlug]`) y Pruebas Unitarias

**Archivos del Lote 7:**
1. `apps/web/components/cliente/BookingConfirmation.tsx` (actual: 147 líneas → objetivo: ~148 líneas `<= 150`)
2. `apps/web/tests/confirm-dialog.test.tsx`
3. `apps/web/tests/toast.test.ts`

**Cambios exactos del Lote 7:**
- En `BookingConfirmation.tsx`:
  - Convertir la acción `"Cancelar cita"` en una experiencia de confirmación clara usando `ConfirmDialog` (`type: "cancelar_cita"`, Nivel 1) que muestre la política de cancelación real del negocio (`politicaCancelacion`) y permita contactar directamente al teléfono de la sede (`tel:${telefonoContacto}`) o cerrar el diálogo manteniendo el comprobante intacto (`Design-system.md §7.7`).
- En `apps/web/tests/confirm-dialog.test.tsx` y `apps/web/tests/toast.test.ts`:
  - Conservar el 100% de los tests existentes sin modificar ni rebajar ninguna aserción.
  - Agregar casos de prueba unitarios para:
    - Concatenación de `aria-describedby` cuando coexisten `description` y `consequences`.
    - `confirmButtonVariant` personalizado en acciones `type: "custom"` de Nivel 1.
    - Deduplicación de toasts idénticos en ventana temporal en `notify.error` / `notify.success` y preservación del mensaje de error detallado cuando se invoca `notify.error(tituloContextual, detalleError)`.

---

## 5. Matriz de Verificación y Cumplimiento Normativo (`REGLAS_FRONTEND.md`)

1. **Límites de líneas (`wc -l`):**
   - Todos los hooks modificados (`use-confirm-dialog.ts`, `use-shell-actions.ts`, `use-cita-drawer-state.ts`, `use-cita-manual-form.ts`, `use-personal-mutations.ts`, `use-horarios-especiales-state.ts`, `use-sucursales-mutations.ts`, `use-modal-sucursal-form.ts`, `use-modal-servicio-form.ts`, `use-configuracion-form.ts`) y utilidades (`toast.ts`, `toast-config.ts`, `toast-dedupe.ts`) permanecen `<= 100` líneas.
   - Todos los componentes de dominio (`SidebarFooter.tsx`, `CitaDetailDrawer.tsx`, `ModalNuevaCitaManual.tsx`, `HorariosEspecialesPanel.tsx`, `ModalNuevoColaborador.tsx`, `ModalEditarColaborador.tsx`, `ConfiguracionForm.tsx`, `ConfiguracionTabUsuarios.tsx`, `BookingConfirmation.tsx`, `SileoToaster.tsx`) permanecen `<= 150` líneas.
2. **Frontera Cliente/Servidor y Cero Ciclos SCC:**
   - Todos los hooks importan `useConfirmDialog` mediante ruta relativa directa (`./use-confirm-dialog`) y no desde el barrel `@/lib/hooks`, preservando `0` ciclos SCC.
3. **Comandos de validación por lote:**
   ```bash
   bun run typecheck
   bun run lint
   bun run test
   ```

---

### Modern Web Guidance

- **`dialog`**: Diseñé la evolución de `Modal.tsx` y `ConfirmDialog.tsx` sobre las reglas de diálogo modal con `aria-labelledby`, foco inicial (`autofocus`) en la acción segura (`Cancelar` / `Seguir editando`) en confirmaciones destructivas y bloqueo de scroll por CSS en lugar de mutar `body` ("**DO** put `autofocus` on the safe action (such as Cancel or Keep) in a destructive confirmation.").
- **`light-dismiss-a-dialog`**: Incorporé el atributo declarativo `closedby="any"` en `Modal.tsx` (y `closedby="none"` cuando hay cambios sin guardar) conservando el listener por coordenadas de `getBoundingClientRect()` como fallback para navegadores sin soporte nativo ("**MANDATORY**: Use `closedby="any"` to enable light-dismiss declaratively.").
- **`prevent-page-scroll-under-modal-dialog`**: Reemplacé el bloqueo legacy `document.body.style.overflow = "hidden"` por contención de scroll pura en CSS sobre `dialog:modal` y `dialog::backdrop` en `globals.css` para evitar saltos de layout al desaparecer la barra de scroll ("**MANDATORY**: Set `overscroll-behavior: contain` on the `<dialog>` element itself (using the `dialog:modal` selector) and the `dialog::backdrop`.").
- **`animate-to-from-top-layer`**: Alineé las transiciones de entrada y salida de `dialog.modal-dialog` y `::backdrop` con `@starting-style`, `overlay`, declaración separada de `transition-behavior: allow-discrete` y el fallback `closeTopLayer` con `[data-closing]` y probe `canTransitionDisplay()` ("**DO NOT**: Use `allow-discrete` in the `transition` shorthand — it will make older browsers ignore the entire `transition` declaration.").
- **`persistent-toast-notifications`**: Definí para `SileoToaster.tsx` y `toast-dedupe.ts` una región accesible con nombre (`role="region" aria-label="Notificaciones del sistema"`), anuncios por live region / `ariaNotify` y la regla de no ocultar errores accionables únicamente en un toast efímero ("**DO** make the container a region, with an accessible name, so that it can be easily identified using a screen reader.").
- **`accessibility`**: Corregí la asociación simultánea de `description` y `consequences` en `aria-describedby` de `ConfirmDialog.tsx`, la utilidad `.visually-hidden:where(:not(:focus-within, :active))` y los indicadores `:focus-visible` obligatorios en botones de `SidebarFooter.tsx` y `ModalNuevoColaborador.tsx` ("**Mandatory - Don't disable browser native focus indicators without providing a replacement custom focus indicator**").
- **`forms`** & **`ime-safe-enter-submit`**: Añadí `autoCorrect="off"` y `autoCapitalize="none"` al campo de confirmación por texto exacto en `ConfirmDialog.tsx` y mantuve la guarda `e.nativeEvent.isComposing || e.keyCode === 229` en `Enter` para evitar envíos prematuros durante composición IME ("**DO** turn off text correction on fields that hold identifiers rather than prose: `autocorrect="off"` (plus `autocapitalize="none"` and `spellcheck="false"`)").
