# Ejecución de Tarea `T4` — Plan A (Lote 1)

- **ID de auditoría resuelto:** `INC-10`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L238-L275)
- **Reglas aplicables:** [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md) y [REGLAS_BACKEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_BACKEND.md)

## 1. Cambios implementados

1. **Stub WhatsApp sin `console.log` ([apps/web/lib/backend/notificaciones/whatsapp-service.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/notificaciones/whatsapp-service.ts#L12-L26)):**
   - Eliminado `console.log(...)` en producción.
   - `enviarNotificacionWhatsApp` devuelve `{ enviado: false, idMensaje: "" }` cuando no existen credenciales de proveedor externo (`!process.env.WHATSAPP_API_URL || !process.env.WHATSAPP_ACCESS_TOKEN`) y mientras no exista proveedor integrado, sin emitir logs ni simular entregas exitosas.
2. **Hook `useCitaDrawerState` ([apps/web/lib/hooks/use-cita-drawer-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-drawer-state.ts#L67-L70)):**
   - Actualizado `consequences` en la confirmación de cancelación de cita a: `["La cita quedará registrada como cancelada en el panel.", "El horario quedará liberado inmediatamente en la agenda."]`.
3. **Diálogo de confirmación ([apps/web/components/ui/ConfirmDialog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/ConfirmDialog.tsx#L75-L78)):**
   - Actualizada la descripción de `ACTION_CONFIGS.cancelar_cita` en ambos idiomas:
     - `en`: `"The appointment will be canceled and the time slot will be released on the schedule."`
     - `es`: `"La cita quedará cancelada y el horario se liberará en la agenda."`
4. **Paso de datos en portal público ([apps/web/components/cliente/BookingStepDatos.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepDatos.tsx#L95)):**
   - Reemplazado el hint `#reserva-telefono-hint` por `"Teléfono de contacto para avisos relacionados con tu cita."`.
5. **Confirmación de reserva en portal ([apps/web/components/cliente/BookingConfirmation.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingConfirmation.tsx#L47-L136)):**
   - Calculado `const isConfirmed = cita.estado === "confirmada";`:
     - `<h1>` muestra `"¡Listo! Tu cita está confirmada."` cuando `isConfirmed` es `true`, y `"¡Listo! Tu cita ha sido registrada."` en otro caso (como `pendiente_pago`).
     - Subtítulo `<p>` muestra `"Hemos confirmado tu turno con éxito."` si está confirmada y `"Tu turno quedó registrado como pendiente de confirmación o pago en sede."` si está pendiente.
   - En el panel desplegable de `"Cancelar cita"` (`showCancelInfo`), se eliminó el texto fijo `"con al menos 24 hrs de antelación"` y se muestra `negocio.politica_cancelacion?.trim()` cuando existe, seguido de la indicación de contacto directo con la sucursal o el negocio usando `sucursalActiva?.telefono?.trim()` (con fallback `"teléfono de la sede"` / `"teléfono del negocio"`).
   - Reemplazado el aviso de recordatorio por WhatsApp por `"Guarda tu comprobante o agrégalo a tu calendario para tener a la mano los detalles de tu cita."`.
6. **Pruebas unitarias actualizadas:**
   - [apps/web/tests/confirm-dialog.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/confirm-dialog.test.tsx#L131-L158): verifica las descripciones nuevas de `cancelar_cita` en español e inglés.
   - [apps/web/tests/payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts#L653-L667): verifica `res.enviado === false`, `res.idMensaje === ""` y `salida` vacía (`expect(salida).toHaveLength(0)`).

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas | Límite |
|---|---|---|---|
| [apps/web/lib/backend/notificaciones/whatsapp-service.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/notificaciones/whatsapp-service.ts) | Modificado | 26 | `<= 250` |
| [apps/web/lib/hooks/use-cita-drawer-state.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-cita-drawer-state.ts) | Modificado | 90 | `<= 100` |
| [apps/web/components/ui/ConfirmDialog.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/ui/ConfirmDialog.tsx) | Modificado | 575 | Exento (`components/ui/**`) |
| [apps/web/components/cliente/BookingStepDatos.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingStepDatos.tsx) | Modificado | 145 | `<= 150` |
| [apps/web/components/cliente/BookingConfirmation.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/cliente/BookingConfirmation.tsx) | Modificado | 147 | `<= 150` |
| [apps/web/tests/confirm-dialog.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/confirm-dialog.test.tsx) | Modificado | 410 | — |
| [apps/web/tests/payments.test.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/payments.test.ts) | Modificado | 1368 | — |
| [auditoria/ejecucion_planA_T4.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T4.md) | Creado | — | — |

## 3. Verificaciones ejecutadas tras la última edición

1. `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/confirm-dialog.test.tsx tests/payments.test.ts tests/booking-portal.test.tsx && bunx tsc --noEmit && bun run lint`:
   - `bun test`: **65 pass, 0 fail, 319 expect() calls**.
   - `bunx tsc --noEmit`: **exit 0**.
   - `bun run lint`: **exit 0** (`0 errors, 4 warnings` en archivos ajenos a `T4`).
2. Suite adicional `bun test tests/confirm-dialog.test.tsx tests/payments.test.ts tests/booking-portal.test.tsx tests/cita-detail-drawer.test.tsx`: **72 pass, 0 fail, 406 expect() calls**.
3. ESLint focalizado en los 7 archivos de `T4`: **exit 0** (0 errores, 0 warnings).
4. `grep -rn "console\.log" apps/web/lib/` y `git diff --check`: **0 coincidencias** en `apps/web/lib/` y sin errores de formato.

---
- `Busqué: whatsapp-service, useCitaDrawerState, ACTION_CONFIGS cancelar_cita, BookingStepDatos, BookingConfirmation, politica_cancelacion vía codegraph_explore y grep en apps/web/`
- `Reutilicé: lib/types/index.ts (Negocio, Sucursal, Cita), ConfirmDialog, useConfirmDialog, tests existentes de confirm-dialog y payments`
- `Creé: auditoria/ejecucion_planA_T4.md — nota de ejecución requerida para T4`
- `Líneas por archivo: whatsapp-service.ts: 26, use-cita-drawer-state.ts: 90, ConfirmDialog.tsx: 575, BookingStepDatos.tsx: 145, BookingConfirmation.tsx: 147, confirm-dialog.test.tsx: 410, payments.test.ts: 1368`
