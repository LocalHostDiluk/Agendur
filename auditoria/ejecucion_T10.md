# Nota de Ejecución — Tarea `T10` (Lote 2)

- **Workspace:** `/home/localhostdiluk/Escritorio/Agendur`
- **IDs de auditoría resueltos:** `URG-11`, `URG-30.4` (`ConfiguracionForm`), `URG-32` (`ConfiguracionTabUsuarios`, `ConfiguracionTabSuscripcion`)
- **Especificación seguida:** [PLAN_B_URGENTE.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_B_URGENTE.md#L513-L545) y [REGLAS_FRONTEND.md](file:///home/localhostdiluk/Escritorio/Agendur/docs/reglas/REGLAS_FRONTEND.md)

---

## Archivos Modificados (Exclusivamente Alcance `T10`)

1. [use-configuracion-form.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/hooks/use-configuracion-form.ts) (`99` líneas)
   - **`URG-11.2` y limpieza de ciclo SCC:** Reemplazado `from "@/lib/hooks"` por `from "./use-negocio-mutations"`.
   - Añadido mapa de estado `plantillasPorTipo` (`Record<"recordatorio" | "confirmacion" | "cancelacion", Record<"whatsapp" | "sms", string>>`) inicializado con plantillas diferenciadas en `INITIAL_PLANTILLAS`.
   - Conservadas las props `plantillaWhatsApp`, `setPlantillaWhatsApp`, `plantillaSMS`, `setPlantillaSMS` e `insertVariable` apuntando únicamente al `tipoPlantilla` y `canalPlantilla` activos para evitar sobrescritura cruzada entre momentos de envío.

2. [ConfiguracionHeader.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionHeader.tsx) (`43` líneas)
   - **`URG-11.3`:** Añadida la prop opcional `showSave?: boolean` (por defecto `true`) para renderizar el botón `"Guardar cambios"` únicamente cuando `showSave` es verdadero.

3. [ConfiguracionForm.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionForm.tsx) (`143` líneas)
   - **`URG-11.3`:** Calculado `isEditableTab = form.activeTab === "perfil" || form.activeTab === "politicas" || form.activeTab === "plantillas"`, ocultando el botón `"Guardar cambios"` tanto en `ConfiguracionHeader` (`showSave={isEditableTab}`) como en el pie del formulario cuando `activeTab` es `"usuarios"` o `"suscripcion"` y bloqueando `onSubmit` en pestañas no editables.
   - **`URG-30.4`:** Evaluadas las capacidades `canReadBilling = capabilities.includes("billing:read")` y `canReadStaff = capabilities.includes("staff:read")`. Pasado `canReadBilling` a `useSuscripcion(canReadBilling)` y encapsulada la llamada a `useProfesionales()` dentro del componente auxiliar interno `ConfiguracionUsuariosConPermiso`, montado únicamente cuando `form.activeTab === "usuarios" && canReadStaff` (sin modificar `use-negocio-queries.ts`).
   - **`URG-32`:** Pasado `estadoSuscripcion={suscripcion?.estado}` a `ConfiguracionTabSuscripcion`.

4. [ConfiguracionTabHorarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx) (`136` líneas)
   - **`URG-11.1`:** Añadido `<PendingBadge label="Próximamente" tooltip="Configuración de ventana de anticipación próximamente disponible" />` junto al título `"Ventana de Anticipación para Reservas"`.
   - Deshabilitados los `<select>` de `anticipacionMinima` y `anticipacionMaxima` (`disabled` + `opacity-60 cursor-not-allowed`) y unificado el renderizado mediante `anticipacionFields.map(...)` para evitar duplicación y respetar el límite de líneas.

5. [ConfiguracionTabRecordatorios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabRecordatorios.tsx) (`143` líneas)
   - **`URG-11.1`:** Reemplazado `<PendingBadge label="Beta" ... />` por `<PendingBadge label="Próximamente" tooltip="Personalización y envío automatizado próximamente disponible" />`.
   - Añadido `disabled` + `opacity-60 cursor-not-allowed` al `<textarea id="templateText">` (con anillo `:focus-visible`) y a los botones de variables dinámicas (`PLANTILLA_VARIABLES`), manteniendo activos los selectores de canal (`WhatsApp`/`SMS`) y momento de envío (`recordatorio`/`confirmacion`/`cancelacion`) para previsualizar cada plantilla.

6. [ConfiguracionTabUsuarios.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx) (`118` líneas)
   - **`URG-32`:** Eliminada la fila ficticia `"Gerente de Operaciones / gerencia@negocio.com / Matriz Centro"`. Cuando `(!profesionales || profesionales.length === 0)`, muestra la fila informativa limpia (`colSpan={5}`): `"Aún no hay especialistas adicionales registrados en el equipo."`.

7. [ConfiguracionTabSuscripcion.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx) (`143` líneas)
   - **`URG-32`:** Añadida la prop opcional `estadoSuscripcion?: string` y el diccionario `SUBSCRIPTION_STATUS_BADGE` mapeando `"active"`/`"activa"` → `"Activo"` (`success`), `"trialing"` → `"Periodo de prueba"` (`info`), `"past_due"` → `"Pago vencido"` (`warning`), `"paused"` → `"En pausa"` (`warning`), `"canceled"` → `"Cancelado"` (`neutral`) y ausencia de estado → `"Sin plan"` (`neutral`).

8. [configuracion.test.tsx](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/tests/configuracion.test.tsx) (`417` líneas)
   - Conservados los 6 casos existentes y añadidas pruebas para: campos `"Próximamente"` + `disabled` en `politicas` y `plantillas`, aislamiento de `plantillasPorTipo` en `useConfiguracionForm`, ocultación de `"Guardar cambios"` en `usuarios` y `suscripcion`, ausencia de fila ficticia en `usuarios`, guardas `billing:read`/`staff:read` sin queries indebidas y mapeo de badges reales en `ConfiguracionTabSuscripcion`.

---

## Verificación Ejecutada tras la Última Edición

### 1. Conteo de líneas (`wc -l`)

```text
   99 apps/web/lib/hooks/use-configuracion-form.ts
  143 apps/web/components/negocio/configuracion/ConfiguracionForm.tsx
   43 apps/web/components/negocio/configuracion/ConfiguracionHeader.tsx
  136 apps/web/components/negocio/configuracion/ConfiguracionTabHorarios.tsx
  143 apps/web/components/negocio/configuracion/ConfiguracionTabRecordatorios.tsx
  118 apps/web/components/negocio/configuracion/ConfiguracionTabUsuarios.tsx
  143 apps/web/components/negocio/configuracion/ConfiguracionTabSuscripcion.tsx
```

Todos los archivos cumplen el límite obligatorio (`<= 100` líneas para hooks y `<= 150` líneas para componentes).

### 2. Pruebas, TypeScript y Lint

- Comando ejecutado:
  `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/configuracion.test.tsx && bunx tsc --noEmit && bun run lint`
  - `bun test tests/configuracion.test.tsx`: `11 pass`, `0 fail`, `75 expect() calls` (`19.37s`).
  - `bunx tsc --noEmit`: exit `0` (`0` errores).
  - `bun run lint`: exit `0` (`0` errores; `4` warnings preexistentes ajenos a `T10` en `Modal.tsx`, `use-shell-actions.ts`, `dashboard-visual-alignment.test.tsx` y `profesionales-api.test.ts`).
- Validación adicional de compatibilidad con `extended-views.test.tsx` (sin modificar ese archivo):
  `cd /home/localhostdiluk/Escritorio/Agendur/apps/web && bun test tests/configuracion.test.tsx tests/extended-views.test.tsx` → `27 pass`, `0 fail`, `179 expect() calls`.
