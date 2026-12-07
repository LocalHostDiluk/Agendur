# Nota de Ejecución — Tarea `T12` (Lote 3)

- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **IDs de auditoría resueltos:** `URG-06`, `URG-14`, `URG-15`, `URG-23` (ciclo en `BookingPortal.tsx` y auto-imports en `use-cita-manual-form.ts`), `URG-31`
- **Especificación seguida:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L589-L639) y [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

---

## Archivos Modificados (Exclusivamente Alcance `T12`)

1. [BookingPortal.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingPortal.tsx) (`146` líneas)
   - **`URG-23`:** Eliminado el import desde `"./"`; importados los 12 subcomponentes directamente desde sus módulos vecinos (`./PortalSkeletons`, `./BookingConfirmation`, `./BookingMobileHeader`, `./BookingSummarySidebar`, `./BookingStepper`, `./BookingHiddenInputs`, `./BookingMobileBar`, `./BookingStepSucursal`, `./BookingStepFecha`, `./BookingStepServicio`, `./BookingStepHora`, `./BookingStepDatos`).
   - **`URG-06`:** Extraído `disponiblesPorHora` de `disponibilidad.data` y pasado a `useBookingForm`.
   - **`URG-15`:** Fijado aislamiento de paleta clara en el contenedor raíz (`bg-[var(--paper,#F3EEDF)] text-[#211A26] [--surface:#FFFFFF] [--surface-alt:#F0ECE0] [--border:#E7E1D3] [--text-primary:#211A26] [--text-secondary:#6B6355] [--text-muted:#736A5A] [--grape:#6E49A6] [--grape-soft:rgba(110,73,166,0.12)]` con `style={{ colorScheme: "light" }}`).
   - **`URG-31`:** Pasado `timeZone={sucursalActiva?.zona_horaria || negocio.zona_horaria}` a `BookingStepFecha`. Cuando `sucursales.length === 0`, renderiza estado vacío explícito (`Sin sucursales disponibles para reservar`) omitiendo stepper, calendario y `BookingMobileBar`.

2. [use-booking-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-booking-form.ts) (`91` líneas)
   - **`URG-06`:** Añadida prop opcional `disponiblesPorHora?: Record<string, string[]>`. Con `"Cualquier profesional disponible"` (`!profesionalActivo?.id`), prioriza el primer profesional de `profesionalesDisponibles` presente en `disponiblesPorHora?.[horaDisponible]`; si `disponiblesPorHora` no viene o hay conflicto concurrente, itera por los candidatos reintentando ante `ApiClientError` con `status === 409` antes de mostrar `"Ese horario acaba de ocuparse. Por favor elige otro horario disponible."` y ejecutar `onSlotConflict`.
   - **`URG-14`:** Añadido `normalizePhone` (`raw.replace(/[\s\-().]/g, "").trim()`) para validar `isDatosValid` y enviar `clientePhone: normalizePhone(telefono) || null`.

3. [BookingStepHora.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepHora.tsx) (`145` líneas)
   - Renderizado seguro de `p.apellido` opcional en opciones del selector, `aria-hidden="true"` en iconos decorativos y anillo `:focus-visible` explícito en botones de navegación.

4. [BookingStepDatos.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepDatos.tsx) (`145` líneas)
   - **`URG-14`:** Actualizado `pattern="\+?[1-9][0-9\s\-]{7,19}"` en `#reserva-telefono` para validar el formato del placeholder `"+52 55 1234 5678"` en HTML5.

5. [use-cita-manual-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-manual-form.ts) (`99` líneas)
   - **`URG-23`:** Reemplazado `from "@/lib/hooks"` y `from "@/lib/hooks/use-reserva"` por imports relativos directos (`./use-reserva`, `./use-auth-me`, `./use-catalogo`).
   - **`URG-14`:** Normalizado `clientePhone` con `normalizePhone` antes de validar campo requerido y de enviar a `crearReserva.mutateAsync`.

6. [ModalCitaManualClientFields.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/modales/ModalCitaManualClientFields.tsx) (`138` líneas)
   - **`URG-14`:** Añadido `pattern="\+?[1-9][0-9\s\-]{7,19}"` y actualizado `placeholder="+52 55 1234 5678"` en `#manual-cliente-telefono`.

7. [route.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/app/api/cliente/reservas/route.ts) (`110` líneas)
   - **`URG-14`:** Normalizado `cleanPhone` (`replace(/[\s\-().]/g, "").trim()`) antes de validar `/^\+?[1-9]\d{7,14}$/` y antes de pasar `cleanPhone || null` a `crearReservaCita`, rechazando cadenas no vacías inválidas (p. ej. `"---"`).

8. [PortalSkeletons.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/PortalSkeletons.tsx) (`105` líneas)
   - **`URG-15`:** Aplicado aislamiento explícito de esquema claro (`bg-[var(--paper,#F3EEDF)] text-[#211A26] [--surface:#FFFFFF] [--surface-alt:#F0ECE0] [--border:#E7E1D3] [--text-primary:#211A26] [--text-secondary:#6B6355] [--text-muted:#736A5A] [--grape:#6E49A6] [--grape-soft:rgba(110,73,166,0.12)]` + `style={{ colorScheme: "light" }}`).

9. [BookingMobileBar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingMobileBar.tsx) (`67` líneas)
   - **`URG-15`:** Fijado `text-[#211A26]` y `text-[#6B6355]` sobre `bg-[#FFFFFF]` con `[--grape:#6E49A6]`, `style={{ colorScheme: "light" }}`, foco visible y `aria-hidden="true"` en icono.

10. [BookingSummaryTicket.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingSummaryTicket.tsx) (`137` líneas) y [BookingConfirmationTicket.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingConfirmationTicket.tsx) (`103` líneas)
    - **`URG-15`:** Reemplazadas todas las ocurrencias de `text-[#A39C8C]` por `text-[#736A5A]` (`>= 4.6:1` WCAG AA sobre `#FFFFFF`). En `BookingConfirmationTicket`, aislados además `[--surface-alt:#F0ECE0] [--border:#E7E1D3] [--grape:#6E49A6]` y `colorScheme: "light"` frente a `.dark`.

11. [BookingStepFecha.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepFecha.tsx) (`81` líneas) y [BookingCalendar.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingCalendar.tsx) (`147` líneas)
    - **`URG-31`:** Añadida prop `timeZone?: string | null`; `BookingCalendar` calcula `todayStr` vía `getBusinessToday(timeZone, now) || formatYMD(...)` y calcula la fecha límite (`+90` días) con aritmética UTC para evitar desfases del navegador.

12. [BookingCalendarGrid.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingCalendarGrid.tsx) (`136` líneas)
    - **`URG-31`:** Calculada la celda enfocable (`tabIndex={0}`) del mes visible por prioridad: `selectedDate` válida en el mes → `todayStr` válida en el mes → primer día habilitado (`!isDisabled`) del mes visible.

13. [BookingStepServicio.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepServicio.tsx) (`132` líneas)
    - **`URG-31`:** Al pulsar un chip de `getNext3Days(fecha)`, registra la fecha pendiente y permanece en `"servicio"` mostrando el estado de consulta; solo avanza a `"hora"` tras finalizar la recarga si `horarios.length > 0`, manteniendo el aviso en `"servicio"` si tampoco hay cupo.

14. [calendar-event.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/utils/calendar-event.ts) (`87` líneas)
    - **`URG-31`:** Añadido `timeZone?: string` a `CalendarEventData`, exportado `buildIcsContent`, emitido `DTSTART;TZID=${tz}:${startDt}` / `DTEND;TZID=${tz}:${endDt}` cuando `timeZone` está presente, y parámetro `ctz` en `getGoogleCalendarUrl`.

15. [booking-portal.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/booking-portal.test.tsx) (`464` líneas) y [reservas.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/reservas.test.ts) (`707` líneas)
    - Añadidos tests para aislamiento `.dark`, contraste `#736A5A`, estado vacío con `0` sucursales, patrón/normalización E.164 (UI, hook y API), `timeZone` en calendario, `tabIndex={0}` en meses futuros, `TZID`/`ctz` en eventos, permanencia/avance condicional en `getNext3Days` y resolución/fallback `409` de `"Cualquier profesional disponible"` en `useBookingForm`.

---

## Verificación Ejecutada tras la Última Edición

### 1. Conteo de líneas (`wc -l`)

```text
  146 apps/web/components/cliente/BookingPortal.tsx
  145 apps/web/components/cliente/BookingStepHora.tsx
  145 apps/web/components/cliente/BookingStepDatos.tsx
   67 apps/web/components/cliente/BookingMobileBar.tsx
   81 apps/web/components/cliente/BookingStepFecha.tsx
  132 apps/web/components/cliente/BookingStepServicio.tsx
  147 apps/web/components/cliente/BookingCalendar.tsx
  136 apps/web/components/cliente/BookingCalendarGrid.tsx
  103 apps/web/components/cliente/BookingConfirmationTicket.tsx
  137 apps/web/components/cliente/BookingSummaryTicket.tsx
  105 apps/web/components/cliente/PortalSkeletons.tsx
   91 apps/web/lib/hooks/use-booking-form.ts
   99 apps/web/lib/hooks/use-cita-manual-form.ts
  138 apps/web/components/negocio/modales/ModalCitaManualClientFields.tsx
  110 apps/web/app/api/cliente/reservas/route.ts
   87 apps/web/lib/utils/calendar-event.ts
```

Todos los componentes `.tsx` (`<= 150`), hooks/utilidades `.ts` (`<= 100`) y la ruta API (`<= 150`) cumplen los límites obligatorios. Verificado `0` ocurrencias de `from "./"` en `BookingPortal.tsx`, `0` de `from "@/lib/hooks"` en `use-cita-manual-form.ts` y `0` de `#A39C8C` en tickets.

### 2. Pruebas, TypeScript, Lint y Diff

- `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/booking-portal.test.tsx tests/reservas.test.ts`:
  `25 pass`, `0 fail`, `132 expect() calls` (`1413.00ms`).
- `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/skeletons.test.tsx tests/modales-negocio.test.tsx tests/query-hooks.test.ts`:
  `38 pass`, `0 fail`, `189 expect() calls` (`1303.00ms`).
- `bunx tsc --noEmit`: exit `0` (`0` errores).
- `bun run lint`: exit `0` (`0` errores; `0` warnings en archivos de `T12`, solo `3` warnings preexistentes en `Modal.tsx`, `use-shell-actions.ts` y `dashboard-visual-alignment.test.tsx`).
- `git diff --check`: exit `0`.
