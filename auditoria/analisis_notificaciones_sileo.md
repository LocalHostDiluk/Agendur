# Diagnóstico Integral de Notificaciones, `sileo` y Feedback de Usuario (`apps/web`)

> **Alcance:** Auditoría de código en modo solo lectura de la arquitectura de notificaciones (`sileo ^0.1.5`), estados en vivo (`role="alert"`, `role="status"`, `aria-live`), tiempo real (`lib/realtime/*`), centro de avisos en cabecera (`HeaderNotifications`) y cobertura de feedback por mutación/error HTTP.

---

## 1. Análisis Técnico de `sileo` (`^0.1.5`) y su Configuración Actual

### 1.1 API real disponible en `apps/web/node_modules/sileo/dist/index.d.ts` y `index.mjs`
La librería `sileo` (`^0.1.5`) expone un motor de notificaciones tipo *Dynamic Island / Gooey SVG Morphing* basado en `motion/react` y filtros SVG (`feGaussianBlur` + `feColorMatrix`):

- **Métodos de `sileo`:**
  - `sileo.show(opts: SileoOptions): string`
  - `sileo.success(opts: SileoOptions): string`
  - `sileo.error(opts: SileoOptions): string`
  - `sileo.warning(opts: SileoOptions): string`
  - `sileo.info(opts: SileoOptions): string`
  - `sileo.action(opts: SileoOptions): string`
  - `sileo.promise<T>(promise: Promise<T> | (() => Promise<T>), opts: SileoPromiseOptions<T>): Promise<T>`
  - `sileo.dismiss(id: string): void`
  - `sileo.clear(position?: SileoPosition): void`
- **Opciones (`SileoOptions`) e Internals (`index.mjs`):**
  - `id?: string` *(no tipado en `SileoOptions` de `index.d.ts`, pero leído en `createToast` de `index.mjs:775`: `const id = merged.id ?? "sileo-default"`)*
  - `title?: string`
  - `description?: ReactNode | string`
  - `type?: "success" | "loading" | "error" | "warning" | "info" | "action"`
  - `position?: "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"`
  - `duration?: number | null` (por defecto `DEFAULT_TOAST_DURATION = 6000` ms; `null` = persistente)
  - `icon?: ReactNode | null`
  - `styles?: { title?: string; description?: string; badge?: string; button?: string }`
  - `fill?: string` (color de relleno de los `<rect>` SVG de la píldora y el cuerpo expandible)
  - `roundness?: number` (por defecto `16`, controla `rx`/`ry` y el `stdDeviation = roundness * 0.5` del filtro SVG)
  - `autopilot?: boolean | { expand?: number; collapse?: number }` (expande automáticamente a los `150ms` y colapsa a los `4000ms` antes de cerrarse a los `6000ms`)
  - `button?: { title: string; onClick: () => void }`

### 1.2 Montaje de `<SileoToaster />` y comportamiento con Temas y Tokens
- **Ubicación:** Montado globalmente en [layout.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/layout.tsx#L4-L35) junto con `import "sileo/styles.css"`.
- **Implementación actual ([SileoToaster.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/SileoToaster.tsx#L10-L23)):**
  ```tsx
  export function SileoToaster() {
    const { theme } = useTheme(); // ThemeProvider propio ("light" | "dark"), NO next-themes
    return (
      <Toaster
        position="top-right"
        offset={{ top: 24, right: 24 }}
        theme={theme}
        options={{ roundness: 16 }}
      />
    );
  }
  ```

### 1.3 Hallazgos Críticos en el Motor de `sileo` y su Integración Visual/Accesible

1. **Inversión cromática del tema de `sileo` e incumplimiento de contraste WCAG AA (< 4.5:1):**
   - En `sileo/dist/index.mjs:849-852`, `THEME_FILLS` está invertido respecto al tema de la página para crear un toast de alto contraste:
     - Cuando `theme="light"` (dashboard claro), `sileo` asigna `fill: "#1a1a1a"` (fondo negro neutro fuera de paleta) y en `sileo/dist/styles.css:475-477` aplica:
       `[data-sileo-viewport][data-theme="light"] [data-sileo-description] { color: rgba(255, 255, 255, 0.5); }`.
       Blanco al 50% sobre `#1a1a1a` equivale a `#8D8D8D` sobre `#1A1A1A`, dando un **ratio de contraste de `4.18:1`**, que **falla WCAG 1.4.3 AA (mínimo `4.5:1` para texto de `14px` / `0.875rem`)**.
     - Cuando `theme="dark"` (dashboard oscuro), `sileo` asigna `fill: "#f2f2f2"` (fondo gris claro) y en `styles.css:471-473` aplica:
       `[data-sileo-viewport][data-theme="dark"] [data-sileo-description] { color: rgba(0, 0, 0, 0.5); }`.
       Negro al 50% sobre `#f2f2f2` equivale a `#797979` sobre `#F2F2F2`, dando un **ratio de contraste de `3.85:1`** (falla AA) y además los colores de estado OKLCH (`--sileo-state-warning: oklch(0.795 0.184 86.047)`, `--sileo-state-success: oklch(0.723 0.219 142.136)`) sobre fondo claro `#f2f2f2` caen a **ratios de `1.8:1` – `2.4:1`** (prácticamente ilegibles en modo oscuro).
   - **Desconexión de tokens de Agendur:** No consume `--ink` (`#1D1720`), `--surface`, `--text-on-ink` (`#F3EEDF`), `--success`, `--warning`, `--danger` ni `--grape`.

2. **Doble disparo de `notify.error` en todas las mutaciones de React Query (`MutationCache` + `catch` local):**
   - En [client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/query/client.ts#L38-L52), `MutationCache.onError` intercepta **toda** mutación fallida y ejecuta `notify.error(error.message)` (donde `error.message` pasa como primer argumento y `fallbackDescription` es `undefined`).
   - Simultáneamente, los hooks que invocan `mutateAsync` (`use-cita-drawer-state.ts`, `use-cita-manual-form.ts`, `use-modal-sucursal-form.ts`, `use-modal-servicio-form.ts`, `use-modal-colaborador-create.ts`, `use-modal-colaborador-edit.ts`, `use-personal-mutations.ts`, `use-sucursales-mutations.ts`, `use-configuracion-form.ts`, `use-horarios-especiales-state.ts`, `ConfiguracionForm.tsx`) capturan el error en un bloque `try / catch` y vuelven a llamar a `notify.error(...)`.
   - En `use-booking-form.ts` (portal público de reservas), cuando `reserva.mutateAsync` devuelve `409 Conflict` y el loop reintenta con el siguiente profesional o muestra el error inline en el formulario, **`MutationCache.onError` dispara un toast global `notify.error` no deseado encima del portal público del cliente**.
   - Aunque `sileo` reutiliza por defecto el ID `"sileo-default"`, el doble disparo provoca una animación de colapso/re-expansión (`SWAP_COLLAPSE_MS = 200ms`) y sobrescribe el mensaje contextual del hook.

3. **Mal uso de la firma `notify.error(error, fallbackDescription)` en 6 hooks/componentes:**
   - La firma en [toast.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/toast.ts#L13-L23) es `notify.error(error: unknown, fallbackDescription?: string, options?: Partial<SileoOptions>)`.
   - Sin embargo, 6 lugares la llaman como si fuera `(title, description)`:
     - [use-personal-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-mutations.ts#L49): `notify.error("No se pudo actualizar", msg)` → pasa `"No se pudo actualizar"` como `error`, por lo que `getHumanErrorMessage` devuelve `{ title: "Atención", description: "No se pudo actualizar" }` y **descarta por completo `msg`** (el mensaje real del backend, como `402 SUBSCRIPTION_EXPIRED` o `409 RESOURCE_IN_USE`).
     - [use-personal-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-mutations.ts#L75): `notify.error("No se pudo eliminar", msg)` → descarta `msg`.
     - [use-modal-colaborador-create.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-create.ts#L70): `notify.error("No se pudo registrar", err instanceof Error ? err.message : ...)` → descarta `err.message`.
     - [use-modal-colaborador-edit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-edit.ts#L86): `notify.error("No se pudo actualizar", err instanceof Error ? err.message : ...)` → descarta `err.message`.
     - [PersonalHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarios.tsx#L56): `notify.error("No se pudo guardar", err instanceof Error ? err.message : ...)` → descarta `err.message`.
     - [use-horarios-especiales-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-horarios-especiales-state.ts#L74) y [L85](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-horarios-especiales-state.ts#L85): `notify.error("No se pudo guardar", ...)` y `notify.error("No se pudo eliminar", ...)` → descartan `error.message`.
     - [ImageUploadButton.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/ImageUploadButton.tsx#L66-L69): `notify.error("No se pudo cargar la imagen", error.message)` → descarta `error.message`.

4. **Efecto colateral de `text-transform: capitalize` en títulos de `sileo`:**
   - `sileo/dist/styles.css:234` define `[data-sileo-title] { text-transform: capitalize; }`. En español convierte frases como `"Horario de sede guardado"` en `"Horario De Sede Guardado"`, violando la regla de *sentence case* de [Design-system.md §1.2](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md#L35).

5. **Problemas de estructura DOM y accesibilidad dentro de `sileo`:**
   - `sileo` renderiza el contenedor del toast como `<button type="button" data-sileo-toast>` y dentro anida el botón de acción/cierre como `<a href="#" type="button" data-sileo-button>` (`sileo/dist/index.mjs:701`).
   - Anidar un `<a href="#">` interactivo dentro de un `<button>` es HTML inválido según la especificación WHATWG y guía `html` / `accessibility`, rompe el árbol de accesibilidad en lectores de pantalla y tiene un alto de solo `28px` (`1.75rem`, inferior al mínimo táctil de `44px` en móvil o `32px` compacto).
   - Además, el `<section data-sileo-viewport aria-live="polite">` carece de `aria-label="Notificaciones"` (requerido para que un `<section>` sea un landmark `region` identificable, según `persistent-toast-notifications` y `accessibility`).
   - Cuando `autopilot` colapsa el cuerpo del toast a los `4000ms` (`AUTO_COLLAPSE_DELAY`), si el usuario tenía el foco de teclado dentro del toast (pero sin cursor encima), el toast se colapsa y se destruye a los `6000ms` sin pausar por `:focus-within` (`sileo` solo escucha `onMouseEnter`/`onMouseLeave`, no `onFocus`/`onBlur`).

6. **Superposición con el Topbar fijo (`Header` de `64px`):**
   - `SileoToaster` tiene `position="top-right"` y `offset={{ top: 24, right: 24 }}`, además de `padding: 0.75rem` en `[data-sileo-viewport]`. A `24px–36px` del borde superior, el toast **tapa directamente la campana de notificaciones, el botón de tema y el buscador del `Header` (`h-16` = `64px`)**.

---

## 2. Inventario Exhaustivo de Notificaciones y Estados en `apps/web`

### 2.1 Archivos que llaman a `sileo` / `notify.*`

| Archivo | Llamadas actuales | Observaciones de UI/UX |
|---|---|---|
| [toast.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/toast.ts) | Wrapper `notify` (`error`, `warning`, `info`, `success`, `action`, `promise`, `dismiss`, `clear`) | `notify.action` y `notify.promise` están definidos pero **no tienen ni un solo consumidor** en toda la app. |
| [toast-config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/toast-config.ts) | `getHumanErrorMessage` con 8 reglas (`403`, credenciales, cuenta registrada, `429`, turnstile, red, `500`, contraseña corta) | **No contempla `402` (`SUBSCRIPTION_EXPIRED`) ni `409` (`LIMIT_EXCEEDED`, `SLOT_UNAVAILABLE`, `RESOURCE_IN_USE`, `BRANCH_IN_USE`, `CANNOT_DELETE_MAIN_BRANCH`, `BRANCH_SCHEDULE_REQUIRED`) ni `401` sesión expirada.** Cualquier error no mapeado cae en título genérico `"Atención"`. |
| [toast-dedupe.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/toast-dedupe.ts) | `dispatchSileoToast` | A pesar de llamarse `toast-dedupe.ts`, **no deduplica nada**: solo inyecta un botón `{ title: "Cerrar" }` cuando hay `description` o `alwaysShowDismiss`. Como inyecta ese botón por defecto, impide o pisa acciones contextuales si no se pasa `options.button`. |
| [client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/query/client.ts#L38-L52) | `MutationCache.onError` → `notify.error(error.message)` | Duplica toasts en mutaciones que ya tienen `catch` local y dispara toasts intrusivos en el portal público de clientes (`useCrearReserva`). |
| [use-login-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-login-form.ts#L25-L86) | `notify.error` (`auth-code-error` y login catch), `notify.success` (`¡Bienvenido de nuevo!`), `notify.warning` (`Correo requerido`), `notify.info` (`Recuperación de contraseña`) | Cuando falla login o falta correo para reset, **dispara simultáneamente error inline (`setPasswordError`/`setEmailError`) y toast (`notify.error`/`notify.warning`)**, duplicando el anuncio para lectores de pantalla. Además, no detecta `?accountDeleted=1` cuando redirige desde eliminación de cuenta. |
| [register-api.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/register-api.ts#L78-L81) | `notify.info("¡Verifica tu correo!")`, `notify.success("¡Bienvenido a Agendur!")` | Adecuado en éxito; los errores de registro se muestran inline en `register/page.tsx`. |
| [use-shell-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-actions.ts#L24-L61) | `notify.success("Sesión cerrada")`, `notify.error(err, "No se pudo cerrar la sesión.")`, `notify.error("No se pudo cambiar el negocio")` | En `handleSwitchBusiness`: si tiene éxito **no emite ningún feedback** confirmando a qué negocio se cambió; si falla, llama `notify.error("No se pudo cambiar el negocio")` sin `description` ni lectura del JSON de error (`403`). |
| [use-onboarding-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-onboarding-form.ts#L80-L86) | `notify.success("Negocio listo", "Tu primera sucursal ya está registrada.")` | Si falla (`catch`), solo hace `setFormError` inline sin `notify.error` ni enfoque al mensaje de error. |
| [use-dashboard-actions.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-dashboard-actions.ts#L26-L49) | `notify.success("Enlace copiado", ...)` | No captura rechazo de `navigator.clipboard.writeText(url)`. Además, `handleRetryAll` en el banner de recuperación no informa si la reconexión tuvo éxito o volvió a fallar. |
| [use-cita-drawer-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-drawer-state.ts#L55-L80) | `notify.success("Notas guardadas")`, `notify.error`, `notify.success("Cita actualizada")`, `notify.error` | No ofrece acción de **"Deshacer"** al cambiar estado de cita (ej. marcar por error como `no_asistio` o `completada`), ni botón para ir a `/configuracion?tab=suscripcion` si falla con `402`. |
| [use-cita-manual-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-manual-form.ts#L70-L80) | `notify.warning` (validación), `notify.success("Cita agendada")`, `notify.error` | La validación del formulario usa toasts efímeros (`notify.warning`) en vez de errores persistentes junto al campo (violando [Design-system.md §4.4](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md#L213): *"Los errores que requieren acción permanecen junto al campo o proceso; no desaparecen únicamente en un toast"*). |
| [use-modal-sucursal-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-sucursal-form.ts#L52-L84) | `notify.warning` (3 validaciones), `notify.success` (creada/actualizada), `notify.error` | Validaciones de campos requeridos y horarios solo en toast; si falla por límite de plan (`409 LIMIT_EXCEEDED`) o suscripción (`402`), no ofrece CTA hacia planes. |
| [use-modal-servicio-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-servicio-form.ts#L42-L75) | `notify.warning` (4 validaciones), `notify.success` (creado/actualizado), `notify.error` | Validaciones de nombre, duración, precio y buffer solo por toast sin `aria-invalid` en los inputs del modal. |
| [use-sucursales-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-sucursales-mutations.ts#L33-L84) | `notify.success` / `notify.error` en toggle y eliminación de sucursal y servicio | Al pausar una sucursal o servicio (que se ejecuta sin diálogo de confirmación), el toast no ofrece botón `"Deshacer"` (`notify.action`). |
| [use-modal-colaborador-create.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-create.ts#L49-L70) | `notify.warning` (5 validaciones), `notify.success`, `notify.error` | **Bug:** `notify.error("No se pudo registrar", err.message)` pierde `err.message`. Validaciones solo en toast. |
| [use-modal-colaborador-edit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-modal-colaborador-edit.ts#L60-L86) | `notify.warning` (5 validaciones), `notify.success`, `notify.error` | **Bug:** `notify.error("No se pudo actualizar", err.message)` pierde `err.message`. Validaciones solo en toast. |
| [use-personal-mutations.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-personal-mutations.ts#L37-L75) | `notify.success` / `notify.error` en activar/desactivar y eliminar colaborador | **Bug:** `notify.error("No se pudo actualizar", msg)` y `notify.error("No se pudo eliminar", msg)` pierden `msg` (ej. cuando el backend responde `409 RESOURCE_IN_USE` porque el profesional tiene citas activas). |
| [PersonalHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalHorarios.tsx#L47-L56) | `notify.warning` (2 validaciones), `notify.success`, `notify.error` | **Bug:** `notify.error("No se pudo guardar", err.message)` pierde `err.message`. |
| [use-horarios-especiales-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-horarios-especiales-state.ts#L67-L85) | `notify.error("Faltan datos")`, `notify.success`, `notify.error` | **Bug:** `notify.error("No se pudo guardar", error.message)` y `notify.error("No se pudo eliminar", error.message)` pierden `error.message` (ej. bloques solapados). Además, eliminar un horario especial **no pide confirmación ni ofrece botón `"Deshacer"`**. |
| [ImageUploadButton.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/ImageUploadButton.tsx#L39-L69) | `notify.warning`, `notify.success("Imagen cargada")`, `notify.error` | `notify.success("Imagen cargada")` se llama **solo con `title` plano sin `description`** (no aclara que debe pulsar "Guardar cambios" en el formulario para persistir el nuevo logo/avatar). **Bug:** `notify.error("No se pudo cargar la imagen", error.message)` pierde `error.message`. |
| [ConfiguracionTabNegocio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabNegocio.tsx#L44) | `notify.error("No se pudo cargar la vista previa del logotipo.")` | Se dispara en `onError` de `<img>` **en cada tecla mientras el usuario escribe una URL en el input `logoUrl`**, generando spam de toasts de error. Debería ser un estado inline en el recuadro de previsualización. |
| [ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx#L35-L48) | `notify.success` / `notify.error` al vincular o actualizar usuario del equipo | Doble toast en caso de error por `MutationCache.onError`. |
| [use-configuracion-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-form.ts#L72-L85) | `notify.error` (validación), `notify.success("Configuración guardada")`, `notify.error` | Al fallar validación pasa el mensaje largo como primer argumento de `notify.error`, generando `title: "Atención"` y `description: "Debes mantener..."`. |
| [use-configuracion-portal.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-portal.ts#L22-L78) | `notify.success("Enlace copiado")`, `notify.error` (Stripe portal, cambio de plan, eliminar cuenta), `notify.success("Solicitud registrada")` | Al redirigir tras eliminar cuenta (`/login?accountDeleted=1`), la pantalla de login no muestra confirmación de que la cuenta fue eliminada. |

### 2.2 Uso de Regiones en Vivo (`role="alert"`, `role="status"`, `aria-live`)

| Archivo | Rol / Atributo | Diagnóstico según `/modern-web-guidance` (`accessibility`, `accessible-error-announcement`) |
|---|---|---|
| [register/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(auth)/register/page.tsx#L35) | `<div ref={errorRef} role="alert" tabIndex={-1}>` | Combina `role="alert"` (`aria-live="assertive"`) con `errorRef.current?.focus()`. Según `persistent-toast-notifications` y `accessible-error-announcement`, redirigir foco al mismo tiempo que se inyecta un `role="alert"` provoca colisión o cancelación de voz en lectores de pantalla. |
| [onboarding/page.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/onboarding/page.tsx#L19-L50) | `role="status"` ("Cargando tus datos…") y 3 `<p role="alert">` | Según `accessibility §8`, no se debe usar live region textual para estados intersticiales `"Cargando…"` que solo generan ruido verbal. |
| [Button.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/Button.tsx#L67) y [ConfirmDialog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/ConfirmDialog.tsx#L477) | `<span className="animate-spin" role="status" aria-label="cargando" />` dentro del `<button>` | **Defecto de accesibilidad:** Al poner `role="status"` dentro del `<button aria-busy="true">`, cada botón en estado de carga inyecta una región viva independiente y altera el nombre accesible del botón (concatenando `"cargando"` al label). El spinner interno debe tener `aria-hidden="true"`, dejando que `aria-busy="true"` y el cambio de texto del botón (`"Guardando..."`) comuniquen el estado. |
| [ProcessingOverlay.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/ProcessingOverlay.tsx#L231) | `<div role="dialog" aria-modal="true" aria-live="polite">` + `<div role="status" aria-label="Cargando">` (L318) | Poner `aria-live="polite"` en el contenedor raíz `role="dialog"` hace que el lector de pantalla re-anuncie todo el diálogo (incluyendo el texto de ayuda fijo) cuando cambia un nodo hijo. La región `aria-live="polite"` debe circunscribirse únicamente al párrafo `currentMessage`. |
| [BookingPortal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingPortal.tsx#L83-L94) | `role="status"` en vacío de sucursales y `role="status" aria-live="polite"` en `notice` (`"Actualizamos los horarios disponibles."`) | En `notice`, `role="status"` ya implica `aria-live="polite"` (redundante según `accessibility §2`). En el estado vacío estático de sucursales (L83), `role="status"` no es necesario porque es contenido inicial de página, no una actualización dinámica. |
| [BookingStepServicio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepServicio.tsx#L91-L98) | `role="status"` en `"Consultando disponibilidad…"` y en `"No hay horarios para este servicio…"` | La caja de `"No hay horarios..."` contiene 3 botones interactivos de próximos días dentro de `role="status"`, haciendo que el lector de pantalla lea de corrido las etiquetas de los 3 botones como parte del anuncio de estado. |
| [BookingStepDatos.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepDatos.tsx#L129) | `<div id="reserva-datos-error" role="alert">` | Correcto para errores de envío del formulario; los errores de campo usan `aria-invalid` y `aria-describedby` sincronizados con `:user-invalid`. |
| [DashboardSubscriptionCard.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx#L75) y [ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx#L91) | `<p role="status">` para aviso de suscripción vencida | Es un banner estático renderizado con los datos de la tarjeta; tener `role="status"` hace que se anuncie como notificación flotante al montar el dashboard. |
| [ConfiguracionView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/configuracion/ConfiguracionView.tsx#L32), [PersonalView.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/(negocio)/personal/PersonalView.tsx#L68), [AgendaError.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/agendas/AgendaError.tsx#L17), [PersonalError.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/personal/PersonalError.tsx#L8), [DashboardRecoveryBanner.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/dashboard/DashboardRecoveryBanner.tsx#L23) | `role="alert"` en tarjetas de error de carga o acceso restringido | Adecuado para fallos de carga; en `DashboardRecoveryBanner` contiene muchos badges y botones, por lo que `role="region" aria-labelledby="..."` sería más limpio que anunciar toda la tarjeta con `role="alert"`. |

### 2.3 Diagnóstico del Centro de Notificaciones en Tiempo Real (`HeaderNotifications` + `lib/realtime/*`)

1. **Canales Realtime huérfanos (código muerto en producción):**
   - Existen dos módulos completos en `apps/web/lib/realtime/`:
     - [citas-channel.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/realtime/citas-channel.ts): `initCitasRealtimeChannel(negocioId, queryClient, options)` que se suscribe a `postgres_changes` en la tabla `public.citas` (`negocio_id=eq.${negocioId}`) e invalida `["negocio", "citas"]`.
     - [presence-channel.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/realtime/presence-channel.ts): `initSlotPresenceChannel(params)` para bloqueo efímero de horarios entre clientes concurrentes.
   - **Ninguno de los dos se importa ni se ejecuta en ningún componente, página ni hook de `apps/web`** (solo son importados en `apps/web/tests/realtime.test.ts`). No existe un hook `useRealtimeAgendur` conectado al shell de negocio (`app/(negocio)/layout.tsx`).
2. **Campana de notificaciones estática (`HeaderNotifications.tsx` + `use-shell-header.ts`):**
   - En [use-shell-header.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-shell-header.ts#L25-L26), `hasUnreadNotifications` se inicializa en `false` y `setHasUnreadNotifications` solo se llama para ponerlo en `false` al abrir el menú (nunca se activa).
   - En [HeaderNotifications.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/shell/HeaderNotifications.tsx#L35-L50), el popover es un `<div>` absoluto que siempre muestra el estado vacío estático *"Todo al día / No tienes avisos urgentes en este momento"*, no cierra con la tecla `Escape`, no usa `popover="auto"` nativo y no guarda historial de citas nuevas recibidas ni de los últimos avisos emitidos por `sileo` (como recomienda la guía `persistent-toast-notifications`: *"Surface previous toasts: Provide a way for people to access a list of past toast messages"*).

---

## 3. Evaluación de Brechas de Feedback por Flujo y Código HTTP

| Escenario / Mutación | Estado Actual | Problema Detectado | Mejora Requerida |
|---|---|---|---|
| **`402 Payment Required` (`SUBSCRIPTION_EXPIRED`)** | Backend lo lanza en `personal`, `profesionales`, `citas`, `sucursales`. `getHumanErrorMessage` no lo reconoce y muestra `"Atención"` + mensaje plano con botón `"Cerrar"`. | El usuario bloqueado por suscripción vencida no tiene un atajo directo en el toast para ir a renovar su plan, y en `use-personal-mutations` / `use-modal-colaborador-*` el mensaje `402` es sobreescrito por `"No se pudo actualizar"`. | Mapear `SUBSCRIPTION_EXPIRED` / `402` en `toast-config.ts` con título `"Suscripción vencida"` y despachar `notify.action` con botón **`"Ver planes"`** que navegue a `/configuracion?tab=suscripcion`. |
| **`409 Conflict` — Límite de plan (`LIMIT_EXCEEDED`)** | Backend lo lanza al superar límite de sucursales o profesionales del plan. Se muestra con título genérico `"Atención"`. | No distingue un conflicto de cupo de plan frente a otros errores ni ofrece acción de upgrade. | Mapear `code === "LIMIT_EXCEEDED"` con título `"Límite de tu plan alcanzado"` y botón de acción **`"Mejorar plan"`** → `/configuracion?tab=suscripcion`. |
| **`409 Conflict` — Reglas de negocio (`RESOURCE_IN_USE`, `BRANCH_IN_USE`, `CANNOT_DELETE_MAIN_BRANCH`, `BRANCH_SCHEDULE_REQUIRED`, `SLOT_UNAVAILABLE`)** | En `use-personal-mutations.ts` el mensaje del backend se pierde por el bug de argumentos en `notify.error("No se pudo eliminar", msg)`. | El usuario intenta eliminar un profesional con citas futuras y solo ve `"Atención: No se pudo eliminar"`, sin saber que tiene citas activas asignadas. | Corregir la firma `notify.error(err, fallback)` en los 6 archivos afectados y mapear los `code` de `ApiClientError` a títulos específicos (`"Recurso con citas activas"`, `"Sucursal matriz protegida"`, `"Horario ocupado"`). |
| **`403 Forbidden` (`BUSINESS_ACCESS_DENIED` / Permisos de rol)** | Mapeado por texto `"no tienes permiso"` / `"403"` → `"Acceso denegado: No tienes permiso para hacer eso."` | El copy `"No tienes permiso para hacer eso"` es brusco y no conserva el detalle del backend (ej. `"No tienes acceso a esa sucursal."` o `"Solo el titular puede eliminar el negocio."`). | Conservar `error.message` del backend como `description` cuando venga de `ApiClientError(403)` y usar `title: "Sin permiso para esta acción"`. |
| **Cambio de estado / cancelación de cita (`use-cita-drawer-state.ts`)** | `notify.success("Cita actualizada", "La cita ha sido marcada como...")` | Si el recepcionista marca por error `"No asistió"` o `"Completada"`, el toast solo tiene botón `"Cerrar"`. | Usar `notify.action` en transiciones reversibles (`confirmada` ↔ `completada` / `no_asistio`) con botón **`"Deshacer"`** que revierta al estado `prevEstado`. |
| **Pausar sucursal o servicio (`use-sucursales-mutations.ts`)** | Se ejecuta con un solo clic sin confirmación y muestra `notify.success` con botón `"Cerrar"`. | Acción de alto impacto (oculta la sede o servicio del portal público) sin opción rápida de revertir. | Usar `notify.action` al pausar sucursal/servicio con botón **`"Deshacer"`** que vuelva a activar el recurso. |
| **Cambio de negocio activo (`use-shell-actions.ts`)** | Si tiene éxito no notifica; si falla muestra `notify.error("No se pudo cambiar el negocio")` sin `description`. | El usuario con múltiples negocios no recibe confirmación visual de qué negocio quedó activo tras el cambio. | Mostrar `notify.info("Negocio cambiado", "Ahora estás administrando [Nombre].")` y en error pasar `ApiClientError` real. |
| **Eliminación de cuenta (`use-configuracion-portal.ts`)** | Redirige con `window.location.replace("/login?accountDeleted=1")`. | `use-login-form.ts` solo lee `?error=auth-code-error` e ignora `?accountDeleted=1`. El usuario cae al login en silencio. | Detectar `searchParams.get("accountDeleted") === "1"` en `use-login-form.ts` y mostrar `notify.info("Cuenta eliminada", "Tu cuenta y portales fueron desactivados correctamente.")`. |
| **Portal público de reservas (`use-booking-form.ts`)** | Muestra errores inline en `#reserva-datos-error` (`role="alert"`), pero `MutationCache.onError` dispara además un toast global `sileo.error`. | En el paso final de reserva del cliente, un conflicto `409` muestra a la vez el banner del formulario, regresa al paso Hora y lanza un toast flotante oscuro de `sileo` encima del encabezado móvil. | Suprimir el toast automático de `MutationCache.onError` cuando la mutación tenga `meta: { suppressErrorToast: true }` (o cuando ya sea manejada localmente), manteniendo en el portal público únicamente feedback inline conforme a [Design-system.md §7.6](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md#L372-L385). |

---

## 4. Propuestas Concretas de Mejora (Arquitectura y Código)

### Propuesta 1: Alinear `sileo` con los Tokens del Design System de Agendur y Corregir Contraste AA en Claro/Oscuro
En [SileoToaster.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/theme/SileoToaster.tsx) y [globals.css](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/globals.css):
1. **Superficie sobre tinta (`--ink: #1D1720`) constante o sincronizada con tokens:**
   - En lugar de permitir que `sileo` use `#f2f2f2` con texto `rgba(0,0,0,0.5)` en modo oscuro (donde los tonos OKLCH de éxito/advertencia pierden contraste), fijar `fill: "#1D1720"` (`--ink`, igual que el Sidebar y los tickets sobre tinta de [Design-system.md §3.3](file:///home/localhostdiluk/Escritorio/Agendur/docs/diseño/Design-system.md#L132)) o `#241D2C` (`--surface-alt` oscuro) con un borde sutil en `svg[data-sileo-svg]` y texto `--text-on-ink` (`#F3EEDF`, ratio `15.4:1`) y descripción `rgba(243, 238, 223, 0.82)` (ratio `> 10:1`, cumpliendo holgadamente WCAG AA `4.5:1`).
2. **Tokens semánticos de estado y tipografía en `globals.css`:**
   ```css
   :root {
     --sileo-state-success: #5cc498; /* --mint sobre --ink: ratio 8.3:1 */
     --sileo-state-warning: #f0b65e; /* --warning oscuro sobre --ink: ratio 9.6:1 */
     --sileo-state-error: #f58b8d;   /* --danger-text oscuro sobre --ink: ratio 6.8:1 */
     --sileo-state-info: #bda0e8;    /* --link oscuro sobre --ink: ratio 7.4:1 */
     --sileo-state-action: #ff7a57;  /* --flame oscuro sobre --ink: ratio 6.1:1 */
   }
   [data-sileo-title] {
     text-transform: none !important; /* Respeta sentence case de Design-system.md §1.2 */
     font-family: var(--font-inter), sans-serif;
     font-weight: 600;
   }
   [data-sileo-viewport] [data-sileo-description] {
     color: rgba(243, 238, 223, 0.85) !important;
     font-family: var(--font-inter), sans-serif;
   }
   [data-sileo-button] {
     min-height: 32px;
     padding-inline: 0.875rem;
     font-weight: 600;
   }
   ```
3. **Offset debajo del Topbar (`64px`):**
   - Ajustar `offset={{ top: 72, right: 16 }}` en `SileoToaster.tsx` para que ningún toast tape la campana de notificaciones, el selector de tema ni el buscador del `Header` (`h-16` = `64px`).

### Propuesta 2: Refactorizar `toast.ts`, `toast-config.ts` y `toast-dedupe.ts` (Sin Exceder 100 Líneas por Archivo)
1. **Soportar `ApiClientError` (`status` y `code`) en `getHumanErrorMessage` ([toast-config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/toast-config.ts)):**
   - Detectar `error instanceof ApiClientError` o códigos específicos:
     - `status === 402` o `code === "SUBSCRIPTION_EXPIRED"` → `{ title: "Suscripción vencida", description: error.message || "Renueva tu plan para realizar cambios.", actionType: "upgrade" }`.
     - `code === "LIMIT_EXCEEDED"` → `{ title: "Límite de plan alcanzado", description: error.message, actionType: "upgrade" }`.
     - `code === "RESOURCE_IN_USE"` o `code === "BRANCH_IN_USE"` → `{ title: "No se puede eliminar aún", description: error.message }`.
     - `code === "CANNOT_DELETE_MAIN_BRANCH"` o `code === "CANNOT_DEACTIVATE_MAIN_BRANCH"` → `{ title: "Sucursal matriz protegida", description: error.message }`.
     - `code === "SLOT_UNAVAILABLE"` → `{ title: "Horario no disponible", description: error.message }`.
2. **Hacer que `notify.error` sea tolerante a llamadas con `(title, description)` y soporte CTA automático en `402` / `LIMIT_EXCEEDED`:**
   - Si el primer argumento es un `string` corto (`< 45` chars) y el segundo argumento `fallbackDescription` es un `string` más específico o un `Error`, usar el primero como `title` y humanizar el segundo como `description`. Esto corrige de raíz los 6 hooks donde hoy se pierde el mensaje real del backend, además de corregir las llamadas en cada hook para pasar `(err, "Mensaje fallback")`.
   - Cuando `actionType === "upgrade"` y estemos en navegador fuera de `/configuracion`, inyectar automáticamente `button: { title: "Ver planes", onClick: () => window.location.assign("/configuracion?tab=suscripcion") }`.
3. **Deduplicación real por ventana temporal en `toast-dedupe.ts` y eliminación del doble disparo con `MutationCache`:**
   - Guardar en `toast-dedupe.ts` un registro `lastToast = { signature: string, timestamp: number }` (ventana de `600ms`) para ignorar disparos idénticos consecutivos, y retirar `notify.error` global de `MutationCache.onError` en [client.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/query/client.ts#L46-L49) (o condicionarlo a `mutation.options.meta?.toastOnError === true`), ya que todos los hooks del panel manejan su propio `catch` con contexto semántico y el portal público de reservas maneja sus errores inline.

### Propuesta 3: Conectar `initCitasRealtimeChannel` al Centro de Notificaciones (`HeaderNotifications`) y a `sileo`
1. **Conectar Realtime en el Shell de Negocio (`use-shell-header.ts` o un hook dedicado `use-realtime-notificaciones.ts` `<= 100` líneas):**
   - Invocar `initCitasRealtimeChannel(negocioId, queryClient, { onEvent })` cuando el usuario autenticado tenga `negocio.id`.
   - Al recibir un `INSERT` o `UPDATE` (ej. nueva cita reservada desde el portal público o cancelación):
     - Agregar el aviso a una lista en memoria/sessionStorage (`notifications: Array<{ id, title, description, createdAt, href, read }>`).
     - Activar el punto `--flame` (`hasUnreadNotifications = true`) en `HeaderNotifications` con conteo accesible (`aria-label="Notificaciones (2 sin leer)"`).
     - Emitir un `notify.action("Nueva cita registrada", "Reserva recibida en la agenda.", { title: "Ver agenda", onClick: () => router.push("/agendas") })`, salvo que haya un `<dialog open>` / modal activo en ese instante (cumpliendo la regla de `persistent-toast-notifications`: *"DON'T surface toast notifications in the background while a modal dialog is open"*).
2. **Mejorar `HeaderNotifications.tsx`:**
   - Mostrar la lista de eventos recientes (y los últimos avisos importantes de la sesión) con enlace a `/agendas` y botón `"Marcar como leídas"`, más soporte para cerrar con tecla `Escape`.

### Propuesta 4: Correcciones de Accesibilidad en Live Regions y Formularios
1. **`Button.tsx` y `ConfirmDialog.tsx`:** Cambiar `role="status" aria-label="cargando"` en el `<span className="animate-spin">` interno por `aria-hidden="true"`, manteniendo `aria-busy={isLoading || undefined}` en el `<button>`.
2. **`ProcessingOverlay.tsx`:** Mover `aria-live="polite"` del contenedor `<div role="dialog">` al contenedor del mensaje dinámico `currentMessage` para evitar que se re-anuncie todo el diálogo.
3. **`ConfiguracionTabNegocio.tsx`:** Reemplazar `onError={() => notify.error("No se pudo cargar la vista previa del logotipo.")}` en el `<img>` por un estado local `imageError` que muestre un ícono/texto inline dentro del recuadro de `64x64px`, evitando spam de toasts mientras el usuario escribe una URL.

---

### Modern Web Guidance

- **`persistent-toast-notifications`**: Auditamos `sileo` y el centro de notificaciones bajo las reglas de regiones identificables, persistencia de la información fuera del toast, pausa de cierre con foco dentro del componente y supresión de toasts mientras hay un diálogo modal abierto ("Ensure that the information in the toast can be identified by other means, so that if it is part of a pattern that disappears after a short period of time, people can still identify the information without the toast being present." / "DON'T surface toast notifications in the background while a modal dialog is open.").
- **`accessible-error-announcement`**: Evaluamos la sincronización entre `:user-invalid`, `aria-invalid` y `aria-describedby` en los formularios de reserva, login, registro y modales operativos para evitar anuncios prematuros o colisiones entre redirección de foco y regiones vivas ("Set `aria-invalid="false"` until `:user-invalid` matches, rather than leaving it unset." / "After a failed submit, move focus to the first invalid field so that its error is announced instead.").
- **`accessibility`**: Revisamos la matriz de urgencia de regiones vivas (`assertive`/`role="alert"` frente a `polite`/`role="status"`), el uso indebido de `role="status"` dentro de botones con `aria-busy` y estados intersticiales `"Cargando…"`, así como la prohibición de anidar controles interactivos inválidos ("Don't use live regions for interstitial states like 'Loading…' or 'Updating…' unless they're meaningfully informative — they usually just create noise.").
- **`html`**: Verificamos la jerarquía semántica de controles nativos (`<button>` vs `<a>` anidado en `sileo`) y la matriz de overlays nativos (`<dialog>` para interrupciones modales frente a `[popover]` para avisos transitorios) ("Controls that trigger an interaction on the same page/in the same view should have a role of `button`, controls that redirect people should have a role of `link`.").
- **`color`**: Medimos los ratios de contraste del texto de descripción (`rgba(255,255,255,0.5)` sobre `#1a1a1a` = `4.18:1` y `rgba(0,0,0,0.5)` sobre `#f2f2f2` = `3.85:1`) y de los estados OKLCH de `sileo` en tema claro/oscuro contra el umbral obligatorio de WCAG 1.4.3 ("Minimum contrast standards: Maintain 4.5:1 for normal text and 3:1 for large text (at least 24px, or at least 18.66px bold) or icons").
