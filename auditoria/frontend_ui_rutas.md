# Auditoría Frontend, UI y Rutas — Agendur

- **Fecha de auditoría:** 2026-11-19
- **Alcance:** `apps/web/app/**`, `apps/web/components/**`, `apps/web/lib/hooks/**`, `apps/web/lib/utils/**`, `apps/web/proxy.ts` y cumplimiento con `docs/reglas/REGLAS_FRONTEND.md`, `docs/planes/GUIA_REFACTOR_FRONTEND.md` y `docs/diseño/Design-system.md`.
- **Plazo de entrega objetivo:** 15 días.
- **Modo:** Solo lectura sobre el código fuente.

## 1. Inventario de Rutas, Layouts, Loadings y Error Boundaries Revisados

| Ruta / Segmento | Archivos verificados | Estado general observado |
|---|---|---|
| Root & Errores globales | `app/layout.tsx`, `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, `app/403/page.tsx`, `app/globals.css` | 404 consulta sesión en cliente pese a cookies `HttpOnly`; `ErrorShell` y tokens en `globals.css` sólidos. |
| Autenticación `(auth)` | `app/(auth)/layout.tsx`, `app/(auth)/login/page.tsx`, `app/(auth)/register/page.tsx` | Botón "Continuar con Google" y enlace "¿Olvidaste tu contraseña?" sin implementar en `/login`; registro de 3 pasos implementado. |
| Shell Negocio `(negocio)` | `app/(negocio)/layout.tsx`, `proxy.ts`, `components/negocio/shell/*` | `proxy.ts` protege solo 4 de 8 rutas privadas; buscador global, notificaciones y selector de sucursal en sidebar desconectados. |
| Onboarding | `app/(negocio)/onboarding/page.tsx`, `components/negocio/onboarding/*`, `lib/hooks/use-onboarding-form.ts` | Funcional a nivel de formulario, con `outline-hidden` sin `focus-visible:` explícito. |
| Dashboard | `app/(negocio)/dashboard/page.tsx`, `loading.tsx`, `components/negocio/dashboard/*` | KPIs fabrican valores falsos cuando no hay datos; tabla/tarjetas muestran UUIDs crudos en sucursal y servicio; enlace "Ver ingresos" apunta a `/pagos` simulado. |
| Agendas / Citas | `app/(negocio)/agendas/page.tsx`, `loading.tsx`, `components/negocio/agendas/*`, `CitaDetailDrawer*`, `ModalNuevaCitaManual*` | Flujo principal operativo, pero `CitaDetailDrawer` queda desactualizado tras mutar estado, falta "No asistió", cita manual no permite elegir profesional y promete WhatsApp stub. |
| Personal / Horarios | `app/(negocio)/personal/page.tsx`, `PersonalView.tsx`, `loading.tsx`, `components/negocio/personal/*`, `ModalNuevoColaborador*`, `ModalEditarColaborador*` | Bug crítico en baja/eliminación (oculta errores API como éxito); no se pueden editar turnos semanales ni gestionar roles no-profesionales (`colaboradores`). |
| Sucursales / Servicios | `app/(negocio)/sucursales/page.tsx`, `loading.tsx`, `components/negocio/sucursales/*`, `ModalNuevaSucursal*`, `ModalNuevoServicio*` | Alta/baja/pausa operan; falta edición de sucursales, horarios semanales de sucursal y edición de servicios; faltan guards de capacidad en UI. |
| Pagos y Facturación | `app/(negocio)/pagos/page.tsx`, `loading.tsx`, `components/negocio/pagos/*`, `lib/utils/pagos-mock.ts` | 100% simulado con `TRANSACCIONES_MOCK` y KPIs estáticos; botones de exportación/recibo deshabilitados. |
| Reportes y Analítica | `app/(negocio)/reportes/page.tsx`, `loading.tsx`, `components/negocio/reportes/*`, `lib/utils/reportes-data.ts` | 100% estático con datos mock; filtros de rango y sucursal no conectados a KPIs ni gráficas; exportación deshabilitada. |
| Configuración | `app/(negocio)/configuracion/page.tsx`, `ConfiguracionView.tsx`, `loading.tsx`, `components/negocio/configuracion/*` | 4 controles (`anticipacionMinima`, `anticipacionMaxima`, `plantillaWhatsApp`, `plantillaSMS`) no se envían al guardar; fila ficticia en tab usuarios; badge de suscripción hardcodeado. |
| Clientes | Sin ruta dedicada `/clientes` | Solo existe ficha resumida dentro de `CitaDetailClienteSection.tsx` y columnas en tablas. |
| Reserva Pública `(cliente)` | `app/(cliente)/layout.tsx`, `reserva/[negocioSlug]/{layout,loading,not-found,page}.tsx`, `components/cliente/*` | Bug grave en "Cualquier profesional disponible"; fuga de tema oscuro `.dark` sobre papel claro; placeholder de teléfono incompatible con `pattern`/API; sin flujo de anticipo ni cancelación real; promesas de WhatsApp stub. |
| Landing y Legal `(landing)` | `app/(landing)/layout.tsx`, `page.tsx`, `legal/privacidad/page.tsx`, `legal/terminos/page.tsx`, `components/landing/*` | Cajas `"Foto pendiente"` en testimonios, métricas no verificadas (`+500`), links repetidos en footer y 6 bloques `<PendingField>` `"Por completar:"` en legales. |
| Beneficios (typo ruta) | `app/(beneificios)/layout.tsx`, `beneficios/page.tsx`, `cards/page.tsx`, `cards/layout.tsx`, `components/beneficios/*` | Carpeta con errata `(beneificios)` y rutas `/beneficios` y `/cards` con comentarios borrador (`// archivo de cards como referencia base de dj...`). |

### Verificaciones de Solo Lectura Ejecutadas
- `cd apps/web && bunx tsc --noEmit --incremental false`: **Éxito** (`TSC_OK`, exit code `0`).
- `cd apps/web && bun run lint` (`eslint`): **Éxito con advertencias** (`0 errors, 5 warnings`: `Modal.tsx:36`, `use-personal-mutations.ts:72`, `use-shell-actions.ts:47`, `tests/dashboard-visual-alignment.test.tsx:15`, `tests/profesionales-api.test.ts:105`).
- `cd apps/web && bun test`: **445 pass, 0 fail** en 47 archivos (tests unitarios y de handlers con mocks; **no** se ejecutó Playwright E2E ni renderizado contra navegador/BD real).
- Conteo de líneas (`REGLAS_FRONTEND.md §1`): Ningún `page.tsx`/`layout.tsx`/`loading.tsx` supera 100 líneas (máx. `agendas/page.tsx` con 100), ningún `.tsx` fuera de `components/ui/` supera 150 líneas (máx. 150) y ningún archivo en `lib/hooks/` o `lib/utils/` supera 100 líneas (máx. 100).

---

## 2. Hallazgos Detallados

### `FE-01` — Rutas privadas del panel sin protección en `proxy.ts` ni guard de sesión en `(negocio)/layout.tsx`
- **ID preliminar**: `FE-01`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: El proxy de Next.js solo exige sesión activa en `/dashboard`, `/agendas`, `/onboarding` y `/sucursales`, dejando desprotegidas en SSR/edge las rutas `/personal`, `/pagos`, `/reportes` y `/configuracion`. Adicionalmente, `(negocio)/layout.tsx` es puramente cliente y no redirige ante respuestas 401. Un usuario sin sesión que navegue directo a `/personal`, `/pagos`, `/reportes` o `/configuracion` accede al shell completo e incluso ve datos simulados completos en `/pagos` y `/reportes`. Para entrega en 15 días es un hueco directo de control de acceso en rutas privadas.
- **Archivos involucrados**:
  - `apps/web/proxy.ts:69-74`
  - `apps/web/app/(negocio)/layout.tsx:14-80`
- **Evidencia de verificación**:
```ts
// apps/web/proxy.ts:69-74
    const isProtectedRoute =
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/agendas") ||
      pathname.startsWith("/onboarding") ||
      pathname.startsWith("/sucursales");
```
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-02` — Eliminación de colaborador oculta errores del servidor y muestra éxito falso
- **ID preliminar**: `FE-02`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En `/personal`, `handleEliminarColaborador` envuelve `deleteProfesional.mutateAsync(colab.id)` en un `try/catch` donde el bloque `catch` ignora el error (`err` sin usar, detectado incluso por ESLint), elimina al colaborador del estado local y dispara `notify.success("Colaborador eliminado", ...)`. Si el servidor rechaza la eliminación (403 por rol, 409/400 o error 500), el usuario cree que lo eliminó exitosamente y los datos vuelven a aparecer al recargar.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-personal-mutations.ts:63-78`
- **Evidencia de verificación**:
```ts
// apps/web/lib/hooks/use-personal-mutations.ts:63-78
    try {
      if (deleteProfesional?.mutateAsync) {
        await deleteProfesional.mutateAsync(colab.id);
      }
      setColaboradoresLocales((prev) => prev.filter((c) => c.id !== colab.id));
      notify.success("Colaborador eliminado", ...);
    } catch (err: unknown) {
      setColaboradoresLocales((prev) => prev.filter((c) => c.id !== colab.id));
      notify.success(
        "Colaborador eliminado",
        `${nombreCompleto} ha sido removido del equipo.`,
      );
    }
```
ESLint warning verificado: `use-personal-mutations.ts:72:14 warning 'err' is defined but never used`.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-03` — Módulo `/pagos` completamente simulado con datos ficticios y acciones deshabilitadas, pero activo en navegación
- **ID preliminar**: `FE-03`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: La ruta `/pagos` está habilitada en el menú lateral (`badge: "Nuevo"`), en la barra móvil (`MobileNavigation.tsx`) y enlazada desde `DashboardSubscriptionCard` y `DashboardIngresosChart` (`"Ver Pagos y Facturación"`). Sin embargo, toda la vista muestra datos falsos de septiembre 2026 (`TRANSACCIONES_MOCK`), KPIs fijos hardcodeados (`$48,250.00 MXN`, `$14,800.00 MXN`, `$5,600.00 MXN`), un indicador falso `"Stripe Connect Activo"` y botones `disabled` (`Exportar transacciones`, `Imprimir recibo`). Ningún dato proviene de la base de datos ni de Stripe del negocio.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/pagos/page.tsx:13-64`
  - `apps/web/lib/hooks/use-pagos-filters.ts:3-48`
  - `apps/web/lib/utils/pagos-mock.ts:3-74`
  - `apps/web/components/negocio/pagos/PagosHeaderBanner.tsx:20-56`
  - `apps/web/components/negocio/pagos/PagosKpiGrid.tsx:10-77`
  - `apps/web/components/negocio/pagos/PagosReceiptModal.tsx:96-100`
  - `apps/web/lib/utils/shell-navigation.ts:54-59`
- **Evidencia de verificación**:
```ts
// apps/web/lib/hooks/use-pagos-filters.ts:11-12
  const transaccionesFiltradas = useMemo(() => {
    return TRANSACCIONES_MOCK.filter((tx) => {
```
`PagosKpiGrid` no recibe props (`<PagosKpiGrid />` en `pagos/page.tsx:32`) y renderiza cifras fijas; `PagosHeaderBanner.tsx:54` renderiza `"Stripe Connect Activo"` fijo.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### `FE-04` — Módulo `/reportes` completamente estático con datos mock y filtros desconectados
- **ID preliminar**: `FE-04`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: La ruta `/reportes` está habilitada en `SidebarNav` (`badge: "Nuevo"`) y en `MobileNavigation`, pero sus KPIs (`78.4%`, `142`, `$420.00 MXN`) y sus 3 gráficas (`OCUPACION_SUCURSALES_DATA`, `SERVICIOS_POPULARES_DATA`, `INASISTENCIAS_DATA`) son constantes estáticas ficticias. Los filtros `rangoRapido` (`7d`, `30d`, `mes`) y `sucursalSeleccionada` de `useReportesFilters` se pasan a `ReportesHeaderFilters`, pero no se envían a ningún componente de métricas o gráficas; el botón `Exportar reporte` está `disabled`.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/reportes/page.tsx:12-41`
  - `apps/web/lib/hooks/use-reportes-filters.ts:5-18`
  - `apps/web/lib/utils/reportes-data.ts:13-35`
  - `apps/web/components/negocio/reportes/ReportesKpiGrid.tsx:8-75`
  - `apps/web/components/negocio/reportes/ReportesOcupacionChart.tsx:15-82`
  - `apps/web/components/negocio/reportes/ReportesServiciosChart.tsx:12-88`
  - `apps/web/components/negocio/reportes/ReportesInasistenciasChart.tsx:14-89`
  - `apps/web/components/negocio/reportes/ReportesHeaderFilters.tsx:39-52`
- **Evidencia de verificación**:
```tsx
// apps/web/app/(negocio)/reportes/page.tsx:31-38
      <ReportesKpiGrid />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ReportesOcupacionChart />
        <ReportesServiciosChart />
        <ReportesInasistenciasChart />
      </div>
```
Ninguno de los 4 componentes acepta props ni realiza consultas al API.
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### `FE-05` — Reserva pública con "Cualquier profesional disponible" falla con 409 si el primer profesional está ocupado en ese horario
- **ID preliminar**: `FE-05`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En `/reserva/[negocioSlug]`, el selector de profesional inicia preseleccionado en `""` (`"Cualquier profesional disponible"`). Cuando está en `""`, `useDisponibilidad` pide horarios agregados de cualquier profesional elegible libre en ese horario. Al confirmar la cita, `useBookingForm` resuelve `profIdFinal = profesionalActivo?.id || profesionalesDisponibles[0]?.id`. Si el primer profesional del arreglo no trabaja o ya tiene cita a esa hora (y el horario apareció libre gracias al segundo o tercer profesional), `POST /api/cliente/reservas` rechaza la reserva con conflicto 409 aunque el slot realmente tenía cupo.
- **Archivos involucrados**:
  - `apps/web/components/cliente/BookingStepHora.tsx:60-74`
  - `apps/web/components/cliente/BookingPortal.tsx:34-42,57-60`
  - `apps/web/lib/hooks/use-booking-form.ts:51-61`
- **Evidencia de verificación**:
```ts
// apps/web/lib/hooks/use-booking-form.ts:51,61
    const profIdFinal = profesionalActivo?.id || profesionalesDisponibles[0]?.id;
    ...
        profesionalId: profIdFinal,
```
- **Severidad**: `Crítica`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-06` — Fuga de modo oscuro (`.dark`) sobre el portal público claro y contraste insuficiente en tickets
- **ID preliminar**: `FE-06`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: `ThemeProvider` aplica `.dark` sobre `<html>` (cambiando `--surface` a `#1f1926`, `--surface-alt` a `#241d2c` y `--text-primary` a `#f1ece2`), mientras el portal `/reserva/[negocioSlug]` fija fondo claro `bg-[var(--paper,#F3EEDF)]` o blanco `#FFFFFF`. En `BookingMobileBar` (`bg-[#FFFFFF]` con `text-text-primary`), el texto queda blanco `#f1ece2` sobre fondo blanco `#FFFFFF` si un usuario o dueño probó antes el modo oscuro. Lo mismo ocurre en `BookingConfirmationTicket` (`bg-[var(--surface-alt,#F0ECE0)]` oscuro con texto `#211A26` oscuro) y en las tarjetas de pasos. Adicionalmente, `BookingSummaryTicket` y `BookingConfirmationTicket` usan `text-[#A39C8C]` sobre blanco `#FFFFFF` (contraste 2.73:1 documentado en `Design-system.md §3.4`).
- **Archivos involucrados**:
  - `apps/web/components/cliente/BookingPortal.tsx:75`
  - `apps/web/components/cliente/BookingMobileBar.tsx:29-38`
  - `apps/web/components/cliente/BookingConfirmationTicket.tsx:28-44,51-95`
  - `apps/web/components/cliente/BookingSummaryTicket.tsx:25-120`
  - `apps/web/components/cliente/PortalSkeletons.tsx:19`
- **Evidencia de verificación**:
```tsx
// apps/web/components/cliente/BookingMobileBar.tsx:29-33
    <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#FFFFFF] border-t border-[#E7E1D3] p-3.5 z-30 shadow-xl">
      <div className="max-w-md mx-auto flex items-center justify-between gap-3">
        <div className="truncate text-xs">
          <p className="font-semibold text-text-primary truncate font-sans">
```
```tsx
// apps/web/components/cliente/BookingConfirmationTicket.tsx:38-40
        <div className="mt-4 p-3.5 bg-[var(--surface-alt,#F0ECE0)] rounded-xl border border-[#E7E1D3]/80 inline-block w-full">
          <p className="font-mono text-[22px] font-bold text-[#211A26] tracking-tight">
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-07` — Botón "Continuar con Google" y "¿Olvidaste tu contraseña?" sin acción ni flujo en `/login`
- **ID preliminar**: `FE-07`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: En `/login`, el botón `"Continuar con Google"` no tiene `onClick` ni handler OAuth, y `"¿Olvidaste tu contraseña?"` es un `<span>` estático con `cursor-pointer` sin enlace ni modal/flujo de restablecimiento de contraseña (`resetPasswordForEmail` / página de recuperación inexistente). Además, `useLoginForm` no valida ni pasa `emailError`/`passwordError` a `LoginFormFields`, reportando errores únicamente vía toast temporal.
- **Archivos involucrados**:
  - `apps/web/app/(auth)/login/page.tsx:42-53`
  - `apps/web/components/auth/LoginFormFields.tsx:54-56`
  - `apps/web/lib/hooks/use-login-form.ts:7-63`
- **Evidencia de verificación**:
```tsx
// apps/web/app/(auth)/login/page.tsx:42-45
      <button
        type="button"
        className="w-full h-[40px] bg-surface border border-border rounded-md text-[14px] text-text-primary font-medium hover:bg-surface-alt transition-colors flex items-center justify-center gap-2"
      >
```
```tsx
// apps/web/components/auth/LoginFormFields.tsx:54-56
          <span className="text-[12px] text-grape hover:underline cursor-pointer">
            ¿Olvidaste tu contraseña?
          </span>
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo` (ocultar Google y validar inline) / `medio` (implementar recuperación de contraseña y OAuth)
- **Confianza**: `alta`

---

### `FE-08` — Campos editables en `/configuracion` no se envían al guardar y se pierden silenciosamente
- **ID preliminar**: `FE-08`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En `/configuracion`, la pestaña `"Políticas y Reservas"` permite cambiar `anticipacionMinima` y `anticipacionMaxima`, y `"Plantillas de recordatorios"` permite editar un mensaje y alternar `tipoPlantilla` (`recordatorio`, `confirmacion`, `cancelacion`). Sin embargo: (1) `useConfiguracionForm.handleSave` no incluye `anticipacionMinima`, `anticipacionMaxima`, `plantillaWhatsApp` ni `plantillaSMS` en el payload `PUT /api/negocio/configuracion`, mostrando un toast `"Configuración guardada"` mientras los descarta silenciosamente; (2) cambiar `tipoPlantilla` no cambia el texto del textarea (las 3 opciones comparten un único estado); (3) el botón `"Guardar cambios"` se renderiza y ejecuta el `PUT` también en las pestañas `"Usuarios y roles"` y `"Plan y facturación"`.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-configuracion-form.ts:33-44,68-81`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:113-146`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabRecordatorios.tsx:72-109`
  - `apps/web/components/negocio/configuracion/ConfiguracionForm.tsx:101-106`
- **Evidencia de verificación**:
```ts
// apps/web/lib/hooks/use-configuracion-form.ts:68-80
      await updateConfiguracion.mutateAsync({
        nombreNegocio: nombreNegocio.trim(),
        giroComercial: giroComercial.trim(),
        logoUrl: logoUrl.trim() || null,
        pais,
        zonaHoraria,
        monedaPrincipal,
        porcentajeAnticipo: cobroAnticipo ? porcentajeAnticipo : 0,
        telefonoClienteRequerido: telefonoRequerido,
        emailClienteRequerido: emailRequerido,
        notasClienteHabilitadas: notasHabilitadas,
        politicaCancelacion: politicaCancelacion.trim() || null,
      });
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-09` — Dashboard fabrica KPIs ficticios cuando un negocio no tiene citas o ingresos
- **ID preliminar**: `FE-09`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: Cuando el negocio tiene `0` citas (negocio recién creado o filtrado), el dashboard engaña al dueño mostrando `Tasa de ocupación = 78% ("Ocupación óptima")`, `Tasa de inasistencias = 2.4%` y `tendenciaIngresos = "+12.5%"`. Incluso con citas reales, la ocupación está forzada a mínimo `55%` y máximo `96%`, la tasa de inasistencias devuelve `"2.4%"` cuando `canceladas === 0`, y si el mes actual tiene `$0` pero hubo meses pasados, muestra el total histórico en `"Ingresos del mes"`. Además, las series de gráficas usan `new Date()` del navegador en vez de `negocio.zona_horaria`.
- **Archivos involucrados**:
  - `apps/web/lib/utils/dashboard-metrics.ts:30,42,47-71`
  - `apps/web/lib/utils/dashboard-series.ts:3-51`
  - `apps/web/app/(negocio)/dashboard/page.tsx:45-54`
- **Evidencia de verificación**:
```ts
// apps/web/lib/utils/dashboard-metrics.ts:47-69
export function getDashboardOccupancy(citas: Cita[]) {
  if (citas.length === 0) return 78;
  ...
  const rate = Math.min(Math.max(Math.round((activas / base) * 100), 55), 96);
  return rate || 78;
}
export function getDashboardAbsences(citas: Cita[]) {
  const canceladas = citas.filter((c) => c.estado === "cancelada").length;
  if (citas.length === 0) {
    return { tasaInasistencias: "2.4", totalCanceladas: 0, inasistenciasElevadas: false };
  }
  const rate = (canceladas / citas.length) * 100;
  return { tasaInasistencias: rate > 0 ? rate.toFixed(1) : "2.4", ... };
}
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-10` — Dashboard muestra UUIDs crudos de sucursal y servicio en la tabla y tarjetas de citas
- **ID preliminar**: `FE-10`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: `DashboardCitasViews`, `DashboardCitaRow` y `DashboardCitaCard` no reciben los catálogos de `sucursales` y `servicios` desde `dashboard/page.tsx` y renderizan directamente `cita.sucursal_id` y `cita.servicio_id` (ej. UUIDs de PostgreSQL), degradando severamente la legibilidad de la pantalla principal en escritorio y móvil.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/dashboard/page.tsx:90-94`
  - `apps/web/components/negocio/dashboard/DashboardCitasViews.tsx:10-43`
  - `apps/web/components/negocio/dashboard/DashboardCitaRow.tsx:40,46`
  - `apps/web/components/negocio/dashboard/DashboardCitaCard.tsx:47,57`
- **Evidencia de verificación**:
```tsx
// apps/web/components/negocio/dashboard/DashboardCitaRow.tsx:40,46
            {cita.sucursal_id ?? cita.sucursalId ?? "—"}
...
          {cita.servicio_id ?? cita.servicioId ?? "—"}
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-11` — Validación de teléfono en reserva pública y cita manual incompatible con el placeholder y el backend
- **ID preliminar**: `FE-11`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En el portal público (`BookingStepDatos.tsx`), el campo teléfono tiene `placeholder="+52 55 1234 5678"` (con espacios) y `pattern="\+?[1-9][0-9]{7,14}"` (sin espacios), sin normalizar el valor antes de enviarlo. Cualquier cliente que siga el formato del placeholder ve error de validación HTML5 o recibe HTTP 400 de `POST /api/cliente/reservas` (que exige `/^\+?[1-9]\d{7,14}$/`). En `ModalCitaManualClientFields.tsx` falta validación client-side del patrón y el envío falla con error 400 si recepción escribe espacios o guiones.
- **Archivos involucrados**:
  - `apps/web/components/cliente/BookingStepDatos.tsx:88-93`
  - `apps/web/lib/hooks/use-booking-form.ts:66`
  - `apps/web/components/negocio/modales/ModalCitaManualClientFields.tsx:81-91`
  - `apps/web/lib/hooks/use-cita-manual-form.ts:76`
  - `apps/web/app/api/cliente/reservas/route.ts:62`
- **Evidencia de verificación**:
```tsx
// apps/web/components/cliente/BookingStepDatos.tsx:89-93
            required={Boolean(negocio.telefono_cliente_requerido)} pattern="\+?[1-9][0-9]{7,14}"
            ...
            placeholder="+52 55 1234 5678"
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-12` — Cita manual no permite elegir profesional, usa horarios fijos sin disponibilidad real y tiene fallback UUID inválido
- **ID preliminar**: `FE-12`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: `ModalNuevaCitaManual` no ofrece selector de profesional ni consulta disponibilidad real de la sucursal/fecha (`ModalCitaManualScheduleFields` usa un arreglo fijo `FRANJAS_HORARIAS` de `08:00` a `19:30` cada 30 min). Además, `useCitaManualForm` llama a `resolveProfesionalId(...)`, que asigna silenciosamente al primer profesional del catálogo o cae en `auth?.negocio?.id` o `"00000000-0000-0000-0000-000000000000"`, lo cual provoca fallos al guardar si el negocio aún no carga el catálogo o no tiene un profesional asignado a esa sede/servicio.
- **Archivos involucrados**:
  - `apps/web/components/negocio/modales/ModalNuevaCitaManual.tsx:72-99`
  - `apps/web/components/negocio/modales/ModalCitaManualScheduleFields.tsx:121-135`
  - `apps/web/lib/hooks/use-cita-manual-form.ts:68-78`
  - `apps/web/lib/utils/cita-manual-helpers.ts:3-8,32-59`
- **Evidencia de verificación**:
```ts
// apps/web/lib/utils/cita-manual-helpers.ts:38-40,54-57
  // ponytail: Auto-selects first eligible professional from catalog for the chosen branch/service.
  // Ceiling: Does not allow reception to choose specific staff member manually.
  // Upgrade path: Add optional professional dropdown selector in form.
  ...
  return (
    profEnSucursal?.id ||
    fallbackNegocioId ||
    "00000000-0000-0000-0000-000000000000"
  );
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-13` — Buscador global del Header (`Ctrl+K` / `⌘K`) y centro de notificaciones sin lógica real
- **ID preliminar**: `FE-13`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: El botón `"Buscar..."` del header abre `HeaderSearchOverlay` donde el usuario puede escribir, pero `searchQuery` no filtra citas/clientes/servicios/sedes, no muestra resultados ni responde a `Enter`. Asimismo, la campana de notificaciones inicia siempre con `hasUnreadNotifications = true` (punto naranja visible en cada carga de página) aunque el popover siempre muestra un mensaje estático `"Todo al día / No tienes avisos urgentes en este momento"`.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-shell-header.ts:18-63`
  - `apps/web/components/negocio/shell/HeaderSearchOverlay.tsx:13-57`
  - `apps/web/components/negocio/shell/HeaderNotifications.tsx:11-52`
- **Evidencia de verificación**:
```ts
// apps/web/lib/hooks/use-shell-header.ts:18-23
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  ...
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(true);
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-14` — Selector de sucursal en Sidebar desconectado de todas las vistas del panel
- **ID preliminar**: `FE-14`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: En negocios multi-sucursal, `SidebarBranchSelector` y `SidebarBranchDropdown` permiten elegir la sucursal activa, guardando `agendur_selected_sucursal_id` en `localStorage` y disparando el evento `agendur:branch-change`. Sin embargo, un `grep` completo confirma que ninguna página o hook de módulo (`dashboard`, `agendas`, `personal`, `sucursales`, `reportes`, `pagos`) lee esa clave ni escucha el evento: cambiar de sede en el sidebar no filtra ninguna vista.
- **Archivos involucrados**:
  - `apps/web/lib/hooks/use-shell-branch.ts:11-56`
  - `apps/web/components/negocio/shell/SidebarBranchSelector.tsx:20-145`
  - `apps/web/components/negocio/shell/SidebarBranchDropdown.tsx:16-130`
- **Evidencia de verificación**:
Resultado `grep -rn "agendur_selected_sucursal_id\|branch-change"`: solo aparece en `use-shell-branch.ts`, `use-shell-actions.ts` y `LegalPrivacyProcessorsAndCookies.tsx`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-15` — Página 404 (`not-found.tsx`) no detecta sesión activa porque las cookies de Supabase son `HttpOnly`
- **ID preliminar**: `FE-15`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: `app/not-found.tsx` intenta mostrar el botón secundario `"Ir a mi panel"` solo si hay sesión activa llamando en el navegador a `createClient().auth.getSession()`. Como `proxy.ts` y `lib/supabase/server.ts` marcan todas las cookies de Supabase Auth con `httpOnly: true`, el cliente JS del navegador no puede leer la cookie de sesión y `data.session` siempre será `null` en producción, ocultando siempre `"Ir a mi panel"` a usuarios autenticados (en lugar de consultar `/api/auth/me` o resolver en servidor).
- **Archivos involucrados**:
  - `apps/web/app/not-found.tsx:14-54`
  - `apps/web/lib/supabase/server.ts:62-69`
  - `apps/web/proxy.ts:48-55`
- **Evidencia de verificación**:
```ts
// apps/web/app/not-found.tsx:20-26
      const supabase = createClient();
      supabase.auth.getSession().then(({ data }) => {
        if (isMounted && data?.session?.user) {
          setHasSession(true);
        }
      })
```
Y en `apps/web/proxy.ts:50` y `apps/web/lib/supabase/server.ts:64`: `httpOnly: true`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-16` — Promesas de WhatsApp no implementadas (stub) y cancelación de cita no operativa en portal cliente
- **ID preliminar**: `FE-16`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: El servicio backend `enviarNotificacionWhatsApp` (`whatsapp-service.ts`) es únicamente un stub con `console.log`. No obstante, la UI promete explícitamente al usuario que se enviarán mensajes reales de WhatsApp al cancelar citas (`useCitaDrawerState.ts:68`, `ConfirmDialog.tsx:78`), al pedir teléfono (`BookingStepDatos.tsx:95`: `"Aquí te enviaremos el recordatorio de tu cita."`) y al confirmar (`BookingConfirmation.tsx:121`: `"Te enviaremos un recordatorio por WhatsApp antes de tu cita."`). Además, el botón `"Cancelar cita"` en `BookingConfirmation.tsx` no cancela la reserva en servidor ni respeta `negocio.politica_cancelacion`: solo despliega un texto fijo indicando llamar al teléfono con `"24 hrs"` de antelación.
- **Archivos involucrados**:
  - `apps/web/lib/backend/notificaciones/whatsapp-service.ts:11-21`
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:67-70`
  - `apps/web/components/ui/ConfirmDialog.tsx:75-78`
  - `apps/web/components/cliente/BookingStepDatos.tsx:95`
  - `apps/web/components/cliente/BookingConfirmation.tsx:101-122`
- **Evidencia de verificación**:
```ts
// apps/web/lib/backend/notificaciones/whatsapp-service.ts:11-20
export async function enviarNotificacionWhatsApp(payload: WhatsAppNotification) {
  console.log(`[WhatsApp Backend Service] Notificación encolada para ${payload.negocioNombre}`);
  return { enviado: true, idMensaje: `wa_${Date.now()}_...` };
}
```
```tsx
// apps/web/components/cliente/BookingConfirmation.tsx:111-116
            Para cancelar o reprogramar tu cita, comunícate directamente con la
            sucursal al <span className="font-bold text-[#F3EEDF]">{sucursalActiva.telefono || "teléfono de la sede"}</span> con al menos 24 hrs de antelación.
```
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `medio` (ajustar copy/cancelación real) / `alto` (integración WhatsApp real)
- **Confianza**: `alta`

---

### `FE-17` — Faltan UIs para editar sucursales/servicios, editar horarios semanales y gestionar roles administrativos (`colaboradores`)
- **ID preliminar**: `FE-17`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Existen endpoints backend listos que **ningún archivo de frontend consume**: `/api/negocio/sucursales/horarios` (GET/PUT), `/api/negocio/profesionales/horarios` (GET/PUT) y `/api/negocio/personal` (GET/POST/PATCH). Como resultado: (1) en `/sucursales` no es posible editar datos de una sucursal ni su horario semanal de apertura, ni editar nombre/duración/precio/descripción de un servicio (solo crear, pausar o borrar); (2) en `/personal`, `ModalEditarColaborador` omite la sección de horario semanal y la matriz `PersonalHorarios` es solo lectura; (3) no hay flujo para invitar/asignar gerentes o recepcionistas mediante `/api/negocio/personal` (`ConfiguracionTabUsuarios` tiene `"Invitar usuario"` deshabilitado).
- **Archivos involucrados**:
  - `apps/web/components/negocio/sucursales/SucursalesBranchRow.tsx:78-103`
  - `apps/web/components/negocio/sucursales/SucursalesServiceRow.tsx:63-91`
  - `apps/web/components/negocio/modales/ModalEditarColaborador.tsx:63-88`
  - `apps/web/components/negocio/personal/PersonalHorarios.tsx:44-77`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx:32-35`
  - `apps/web/app/api/negocio/personal/route.ts`, `sucursales/horarios/route.ts`, `profesionales/horarios/route.ts`
- **Evidencia de verificación**:
`grep -rn "/api/"` sobre `apps/web/{app,components,lib/hooks,lib/utils}` (excluyendo `app/api/`) devuelve 0 coincidencias para `/api/negocio/personal`, `/api/negocio/sucursales/horarios` y `/api/negocio/profesionales/horarios`.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### `FE-18` — Anticipo obligatorio configurable sin flujo de cobro en el portal de reservas
- **ID preliminar**: `FE-18`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: En `/configuracion` (`ConfiguracionTabHorarios.tsx`), el dueño puede activar `"Exigir anticipo obligatorio en el portal público"` con un porcentaje del 5% al 100%, prometiendo que `"el cliente deberá pagar el anticipo en línea mediante pasarela bancaria para asegurar el turno"`. Sin embargo, `BookingPortal`, `BookingSummaryTicket`, `BookingStepDatos` y `useBookingForm` no muestran monto de anticipo ni integran pasarela de pago Stripe al confirmar la reserva.
- **Archivos involucrados**:
  - `apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx:44-97`
  - `apps/web/components/cliente/BookingPortal.tsx:53-139`
  - `apps/web/lib/hooks/use-booking-form.ts:57-75`
- **Evidencia de verificación**:
`BookingPortal.tsx` y `use-booking-form.ts` llaman únicamente a `useCrearReserva` (`POST /api/cliente/reservas`) sin usar `porcentaje_anticipo_default` de `negocio` ni redirigir/abrir Checkout de pago.
- **Severidad**: `Alta`
- **Esfuerzo estimado**: `alto`
- **Confianza**: `alta`

---

### `FE-19` — `CitaDetailDrawer` conserva estado obsoleto tras actualizar, permite re-confirmar citas terminadas y falta acción "No asistió"
- **ID preliminar**: `FE-19`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En `/agendas`, `ui.selectedCita` guarda una copia instantánea de la cita. Al pulsar `"Confirmar cita"` o `"Marcar completada"` en `CitaDetailDrawer`, se invalida/refresca la lista pero no se actualiza `ui.selectedCita`, por lo que el badge del drawer y sus botones quedan desactualizados hasta cerrarlo y reabrirlo. Además, cuando `currentCita.estado` es `"completada"`, `"cancelada"` o `"no_asistio"`, la condición `currentCita.estado !== "confirmada"` sigue mostrando `"Confirmar cita"`, y no existe botón para marcar `"no_asistio"` (aunque el filtro sí contempla ese estado). También `useAgendaUi` inicializa `selectedDate` con `todayStr` antes de recibir `auth.negocio.zona_horaria`.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/agendas/page.tsx:81-89`
  - `apps/web/lib/hooks/use-cita-drawer-state.ts:17-28,44`
  - `apps/web/components/negocio/modales/CitaDetailDrawer.tsx:96-127`
  - `apps/web/lib/hooks/use-agenda-ui.ts:7-11`
- **Evidencia de verificación**:
```tsx
// apps/web/components/negocio/modales/CitaDetailDrawer.tsx:97-115
          {currentCita.estado !== "confirmada" ? (
            <Button ... onClick={() => handleUpdateEstado("confirmada", view.folio)}>
              <span>Confirmar cita</span>
            </Button>
          ) : ( ... )}
```
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-20` — Control de permisos en UI inconsistente y pantallas de "sin permiso" sin diseño
- **ID preliminar**: `FE-20`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: (1) `PersonalView.tsx:73` y `ConfiguracionView.tsx:29` devuelven un `<p>` plano sin contenedor ni acción de regreso/403 cuando falta capacidad; (2) `SucursalesPage` no verifica `branches:write`/`services:write`, mostrando botones de crear/pausar/eliminar a roles que recibirán 403; (3) `SidebarNav` y `MobileNavigation` muestran todas las rutas a todos los roles sin ocultar módulos restringidos; (4) `ConfiguracionForm` ejecuta `useSuscripcion()` y `useProfesionales()` sin `enabled` basado en capacidades (`billing:read`/`staff:read`), generando 403 en red para roles sin permiso; (5) `PersonalHorarios` recibe `branches:write` en lugar de verificar acceso por recurso.
- **Archivos involucrados**:
  - `apps/web/app/(negocio)/personal/PersonalView.tsx:72-74,84`
  - `apps/web/app/(negocio)/configuracion/ConfiguracionView.tsx:28-30`
  - `apps/web/components/negocio/configuracion/ConfiguracionForm.tsx:29-31`
  - `apps/web/app/(negocio)/sucursales/page.tsx:49-83`
  - `apps/web/components/negocio/shell/SidebarNav.tsx:19-68`
- **Evidencia de verificación**:
```tsx
// apps/web/app/(negocio)/configuracion/ConfiguracionView.tsx:28-30
  if (session && !permitted) {
    return <p>No tienes permiso para administrar la configuración.</p>;
  }
```
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-21` — Rutas borrador en grupo `(beneificios)`, placeholders públicos en Landing y campos `"Por completar:"` en Legales
- **ID preliminar**: `FE-21`
- **Categoría sugerida**: `A. INCOMPLETO`
- **Descripción**: Existen rutas públicas `/beneficios` y `/cards` dentro de un directorio con errata `app/(beneificios)/` y comentarios de trabajo pendiente (`// archivo de cards como referencia base de dj, mañana le continuo`), usando un dominio `components/beneficios/` no listado en `REGLAS_FRONTEND.md §3`. En la landing principal (`/`), `SocialProofMarquee` muestra tres cuadros literales `"Foto pendiente"` y métricas no verificadas (`+500 negocios`, `-30%`, `12,000+`, proscritas en `Design-system.md §6`). Las páginas `/legal/privacidad` y `/legal/terminos` muestran 6 etiquetas visibles `"Por completar:"` (`PendingField`) pidiendo razón social, RFC y domicilio fiscal.
- **Archivos involucrados**:
  - `apps/web/app/(beneificios)/layout.tsx:1-9`, `beneficios/page.tsx:1-27`, `cards/page.tsx:1-28`, `cards/layout.tsx:1-8`
  - `apps/web/components/landing/SocialProofMarquee.tsx:50-60`
  - `apps/web/lib/landing-i18n.ts:138-180,454-496`
  - `apps/web/components/landing/LegalDraftShell.tsx:9-18`
  - `apps/web/components/landing/LegalPrivacyIntroAndRoles.tsx:56-60`, `LegalPrivacyArcoAndSecurity.tsx:64-66`
  - `apps/web/components/landing/LegalTermsServiceAndPlans.tsx:21,86`, `LegalTermsConductAndLaw.tsx:91-94,115-117`
- **Evidencia de verificación**:
```tsx
// apps/web/app/(beneificios)/beneficios/page.tsx:1
// archivo de cards como referencia base de dj, mañana le continuo
```
```tsx
// apps/web/components/landing/SocialProofMarquee.tsx:59
                {lang === "es" ? "Foto pendiente" : "Photo pending"}
```
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo` (limpiar rutas/placeholders) / `medio` (datos legales reales)
- **Confianza**: `alta`

---

### `FE-22` — Calendario público con zona horaria del navegador, foco perdido por teclado al cambiar mes y datos de calendario incompletos
- **ID preliminar**: `FE-22`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: `BookingCalendar` calcula `today = new Date()` del dispositivo cliente en lugar de usar `negocio.zona_horaria`, provocando desfases de día/límite 90 días cerca de medianoche. Además: (1) no consulta disponibilidad mensual, por lo que marca con punto de disponible los 90 días incluso si la sede cierra ese día; (2) en `BookingCalendarGrid.tsx:106`, `tabIndex` solo es `0` si `isSelected || (isToday && !selectedDate)`, dejando todos los días del mes siguiente con `tabIndex={-1}` (inaccesible por Tab); (3) `getNext3Days` en `BookingStepServicio` sugiere los 3 días consecutivos sin comprobar si hay cupo y salta directo al paso `hora`; (4) `downloadIcsFile` omite `TZID` en `DTSTART`/`DTEND`; (5) si un negocio tiene `0` sucursales activas, `BookingPortal` renderiza el calendario en vez de mostrar estado sin reservas disponibles.
- **Archivos involucrados**:
  - `apps/web/components/cliente/BookingCalendar.tsx:28-38`
  - `apps/web/components/cliente/BookingCalendarGrid.tsx:82,106`
  - `apps/web/components/cliente/BookingStepServicio.tsx:98-122`
  - `apps/web/components/cliente/BookingPortal.tsx:23,32`
  - `apps/web/lib/utils/booking-date.ts:36-56`
  - `apps/web/lib/utils/calendar-event.ts:73-74`
- **Evidencia de verificación**:
```tsx
// apps/web/components/cliente/BookingCalendarGrid.tsx:106
              tabIndex={isSelected || (isToday && !selectedDate) ? 0 : -1}
```
```ts
// apps/web/lib/utils/calendar-event.ts:73-74
    `DTSTART:${startDt}`,
    `DTEND:${endDt}`,
```
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-23` — Datos ficticios de respaldo en Configuración (tab Usuarios/Suscripción) y Dashboard (Suscripción)
- **ID preliminar**: `FE-23`
- **Categoría sugerida**: `B. URGENTE`
- **Descripción**: En `ConfiguracionTabUsuarios`, cuando un negocio no tiene profesionales creados, la tabla renderiza una fila inventada (`"Gerente de Operaciones / gerencia@negocio.com / Matriz Centro"`) y además omite usuarios reales de la tabla `colaboradores`. En `ConfiguracionTabSuscripcion`, el badge del plan está fijado como `"Activo"` independientemente del estado real (`trialing`, `past_due`, `canceled`). En `DashboardSubscriptionCard`, si `suscripcion` es null muestra `"Activo"` por defecto y en otro caso renderiza el enum en inglés sin traducir (`trialing`, `past_due`).
- **Archivos involucrados**:
  - `apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx:103-121`
  - `apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx:61-63`
  - `apps/web/components/negocio/dashboard/DashboardSubscriptionCard.tsx:41-43`
- **Evidencia de verificación**:
```tsx
// apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx:103-116
              {(!profesionales || profesionales.length === 0) && (
                <tr ...>
                  ...
                        <p className="font-medium text-text-primary">Gerente de Operaciones</p>
                        <p className="text-xs text-text-secondary font-mono">gerencia@negocio.com</p>
                  ...
                  <td ...>Matriz Centro</td>
```
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-24` — `<div onClick>` inaccesibles por teclado en Agendas y defectos menores en Modales/Copy
- **ID preliminar**: `FE-24`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: (1) `AgendaCronogramaRow`, `AgendaWeekCita` y `AgendaMonthCell` usan `<div onClick>` sin `role="button"`, `tabIndex={0}` ni soporte de `Enter`/`Space`, impidiendo abrir el detalle de citas o navegar días por teclado; (2) `ModalNuevoColaborador` se mantiene montado en `PersonalModals` antes de cargar `sucursales`, fijando `useState(defaultSucursalId)` en `""`; (3) `use-booking-form.ts:77` contiene una errata visible (`"Elige otro, por favor. ya no está disponible."`); (4) `PersonalRolesModal` usa un backdrop propio que no cierra al hacer clic fuera y no reutiliza `components/ui/Modal`.
- **Archivos involucrados**:
  - `apps/web/components/negocio/agendas/AgendaCronogramaRow.tsx:32-34`
  - `apps/web/components/negocio/agendas/AgendaWeekCita.tsx:26-29`
  - `apps/web/components/negocio/agendas/AgendaMonthCell.tsx:23-28`
  - `apps/web/lib/hooks/use-modal-colaborador-create.ts:23-24`
  - `apps/web/lib/hooks/use-booking-form.ts:77`
  - `apps/web/components/negocio/personal/PersonalRolesModal.tsx:74-81`
- **Evidencia de verificación**:
```tsx
// apps/web/components/negocio/agendas/AgendaCronogramaRow.tsx:32-34
<div
  onClick={() => setSelectedCita(c)}
  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-alt/60 transition-colors duration-100 ease-out cursor-pointer group"
>
```
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-25` — Incumplimientos de `REGLAS_FRONTEND.md` (`focus:outline-hidden/none`, hex inline en TSX, múltiples componentes por archivo)
- **ID preliminar**: `FE-25`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: Aunque los límites de líneas por archivo (`≤100` rutas, `≤150` componentes, `≤100` hooks/utils) **sí se cumplen**, existen incumplimientos repetidos a `REGLAS_FRONTEND.md`: (1) 46 ocurrencias de `focus:outline-hidden` / `focus:outline-none` sin clase `focus-visible:` explícita en la misma etiqueta (`§6`); (2) 154 clases Tailwind con hex hardcodeado (`bg-[#...]`, `text-[#...]`, `border-[#...]`) fuera de `globals.css` (`§6`) y `style={{ width, height }}` estático en sellos de `DashboardRecoveryBanner`, `DashboardOnboardingBanner` y `OnboardingTicketBanner`; (3) seis archivos exportan más de un componente (`§1`: `"Un componente por archivo"`).
- **Archivos involucrados**:
  - `apps/web/components/auth/{RegisterStepProfile.tsx:75,89,111, RegisterStepBusiness.tsx:71,90,105}`
  - `apps/web/components/negocio/configuracion/{ConfiguracionTabNegocio.tsx:61,85,101, ConfiguracionTabPoliticas.tsx:131, ConfiguracionTabRecordatorios.tsx:108, ConfiguracionSwitchToggle.tsx:38}`
  - `apps/web/components/negocio/modales/{ModalCitaManualScheduleFields.tsx:111, ModalCitaManualClientFields.tsx:50,68,90,112, ServicioModalFields.tsx:35,79,93,108, SucursalModalFields.tsx:40,52,64,74,87,98, ColaboradorModalBasicFields.tsx:43,53,103,114, ModalNuevoColaborador.tsx:55, ModalEditarColaborador.tsx:57}`
  - `apps/web/components/negocio/shell/{HeaderSearchOverlay.tsx:31,50, HeaderNotifications.tsx:21, SidebarHeader.tsx:28,52, SidebarFooter.tsx:93,118}`
  - `apps/web/components/negocio/{agendas/AgendaDateNavigation.tsx:60, onboarding/OnboardingIdentityBusinessFields.tsx:4, personal/PersonalControls.tsx:93, pagos/PagosFilterBar.tsx:30}`
  - Múltiples exports: `LegalDraftShell.tsx`, `NavbarMobileDrawer.tsx`, `ColaboradorModalEditExtras.tsx`, `OnboardingTicketBanner.tsx`, `PortalStepSkeletons.tsx`, `ServerErrorVisual.tsx`
- **Evidencia de verificación**:
Grep sobre `app/` y `components/` (excl. `ui/`): 46 líneas con `outline-none|outline-hidden` sin `focus-visible:`; 154 coincidencias de `bg-\[#|text-\[#|border-\[#`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `medio`
- **Confianza**: `alta`

---

### `FE-26` — Badges `"Pendiente"` / `"Próximamente"` redundantes y enlaces de navegación imprecisos
- **ID preliminar**: `FE-26`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: (1) `AgendaFilters` muestra `"Pendiente (Filtrado por profesional en desarrollo)"` junto al select de profesional aunque `useAgendaDerived` sí implementa ese filtro; (2) `AgendaViewTabs` y `AgendaMonth` muestran `"Próximamente"` en una vista mensual ya operativa; (3) `DashboardWelcomeCard` enlaza `"Ver portal público"` a `"/"` cuando `negocioSlug` aún no existe en vez de deshabilitarlo; (4) `Footer.tsx` apunta todos los enlaces de cada columna (`Producto`, `Industrias`, `Empresa`) a un único `#ancla` (`#diferenciadores`, `#como-funciona`, `#contacto`) y deja `"Seguridad"` como `<span>` sin enlace; (5) `PersonalColaboradorActions` (`"Ver horarios"`) cambia de pestaña sin enfocar ni filtrar al colaborador seleccionado.
- **Archivos involucrados**:
  - `apps/web/components/negocio/agendas/AgendaFilters.tsx:53-57`
  - `apps/web/components/negocio/agendas/AgendaViewTabs.tsx:33-37`
  - `apps/web/components/negocio/agendas/AgendaMonth.tsx:35-38`
  - `apps/web/components/negocio/dashboard/DashboardWelcomeCard.tsx:65-68`
  - `apps/web/components/landing/Footer.tsx:8-24,59-74,97-99`
  - `apps/web/components/negocio/personal/PersonalColaboradorActions.tsx:22`
- **Evidencia de verificación**:
```tsx
// apps/web/components/negocio/agendas/AgendaFilters.tsx:53-57
              <PendingBadge
                label="Pendiente"
                tooltip="Filtrado por profesional en desarrollo"
                className="ml-1 shrink-0"
              />
```
Mientras `apps/web/lib/hooks/use-agenda-derived.ts:21-23` sí filtra: `if (filterProfesional) filtered = filtered.filter((c) => c.profesional_id === filterProfesional);`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta`

---

### `FE-27` — Suscripción Realtime de citas sin conectar y riesgo de flash claro/oscuro (FOUC) en SSR
- **ID preliminar**: `FE-27`
- **Categoría sugerida**: `C. MEJORABLE`
- **Descripción**: El directorio `apps/web/lib/realtime/` (`citas-channel.ts`, `presence-channel.ts`) no está importado en ningún componente o hook, por lo que las vistas `/dashboard` y `/agendas` no reciben cambios en vivo sin recargar/re-enfocar aunque la UI dice `"en tiempo real"`. Además, `ThemeProvider` lee `localStorage` tras montar en `useSyncExternalStore` (sin `try/catch` en `getSnapshot` ni script inline pre-hidratación en `app/layout.tsx`), lo que puede provocar destello de tema claro antes de aplicar `.dark` y excepción si `localStorage` está bloqueado.
- **Archivos involucrados**:
  - `apps/web/lib/realtime/citas-channel.ts`, `apps/web/lib/realtime/presence-channel.ts`
  - `apps/web/components/negocio/dashboard/DashboardCitas.tsx:30`
  - `apps/web/components/theme/ThemeProvider.tsx:28-50`
  - `apps/web/app/layout.tsx:36-52`
- **Evidencia de verificación**:
`grep -rn "realtime\|citas-channel\|presence-channel"` sobre `app/`, `components/` y `lib/hooks/` devolvió 0 coincidencias. En `ThemeProvider.tsx:29`: `localStorage.getItem(THEME_KEY)` sin `try/catch`.
- **Severidad**: `Baja`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `alta` (uso nulo de realtime) / `estado desconocido` (comportamiento FOUC visual en navegador real)

---

### `FE-28` — Renderizado runtime en navegador real, Recharts, Preline, Turnstile y E2E Playwright sin verificar
- **ID preliminar**: `FE-28`
- **Categoría sugerida**: `D. OPINIÓN`
- **Descripción**: Debido al modo solo lectura sin servidor Next.js, variables de entorno Supabase/Turnstile activas ni base de datos conectada, no se pudo comprobar el comportamiento runtime en navegador real (hidratación efectiva SSR→CSR de `Recharts`/`ResponsiveContainer`, inicialización de `Preline` `HSStaticMethods`, carga del script externo de `TurnstileWidget`, `HTMLDialogElement` top-layer en distintos navegadores, ni los flujos E2E de `e2e/booking.pw.ts` y `e2e/booking-branches.pw.ts`). Se recomienda ejecutar los specs de Playwright sobre ambiente staging antes del cierre de los 15 días.
- **Archivos involucrados**:
  - `apps/web/e2e/booking.pw.ts`, `apps/web/e2e/booking-branches.pw.ts`
  - `apps/web/components/theme/PrelineScript.tsx`
  - `apps/web/components/security/TurnstileWidget.tsx`
  - `apps/web/components/ui/Modal.tsx`
- **Evidencia de verificación**:
`bun test` ejecutó 445 pruebas unitarias/API con mocks (`0 fail`), `tsc --noEmit` y `eslint` pasaron sin errores; no se ejecutó `playwright test` ni `next start`.
- **Severidad**: `Media`
- **Esfuerzo estimado**: `bajo`
- **Confianza**: `estado desconocido`
