import type {
  NotificacionesConfig,
  PlantillasNotificacion,
  TemplateRenderVars,
} from "@/lib/types";
import { DEFAULT_PLANTILLA_SMS, DEFAULT_PLANTILLA_WHATSAPP } from "./configuracion-helpers";

export const ANTICIPACIONES_RECORDATORIO = [
  { value: 1, label: "1 hora antes" },
  { value: 2, label: "2 horas antes" },
  { value: 4, label: "4 horas antes" },
  { value: 12, label: "12 horas antes" },
  { value: 24, label: "24 horas antes (Recomendado)" },
  { value: 48, label: "48 horas antes" },
] as const;

export const DEFAULT_PLANTILLAS_NOTIFICACION: PlantillasNotificacion = {
  recordatorio: {
    emailAsunto: "Recordatorio de tu cita de {servicio} en {negocio}",
    emailCuerpo: DEFAULT_PLANTILLA_WHATSAPP,
    whatsapp: DEFAULT_PLANTILLA_WHATSAPP,
    whatsappTemplateName: "",
    sms: DEFAULT_PLANTILLA_SMS,
  },
  confirmacion: {
    emailAsunto: "Cita confirmada: {servicio} el {fecha} a las {hora}",
    emailCuerpo:
      "Hola {cliente}, tu cita de {servicio} con {profesional} quedó confirmada para el {fecha} a las {hora} en {sucursal}. Gestiona tu turno aquí: {enlace_gestion}. ¡Te esperamos en {negocio}!",
    whatsapp:
      "Hola {cliente}, tu cita de {servicio} quedó confirmada para el {fecha} a las {hora} en {sucursal}. Gestiona tu turno aquí: {enlace_gestion}. ¡Te esperamos en {negocio}!",
    whatsappTemplateName: "",
    sms: "Confirmación Agendur: Hola {cliente}, tu cita de {servicio} es el {fecha} {hora} en {sucursal}. Cambios: {enlace_gestion}",
  },
  cancelacion: {
    emailAsunto: "Actualización de tu cita en {negocio} ({fecha})",
    emailCuerpo:
      "Hola {cliente}, tu cita de {servicio} del {fecha} a las {hora} en {sucursal} fue cancelada o reagendada. Consulta opciones aquí: {enlace_gestion}.",
    whatsapp:
      "Hola {cliente}, tu cita de {servicio} del {fecha} a las {hora} en {sucursal} fue cancelada o reagendada. Consulta opciones aquí: {enlace_gestion}.",
    whatsappTemplateName: "",
    sms: "Aviso Agendur: Hola {cliente}, tu cita de {servicio} del {fecha} {hora} en {sucursal} fue actualizada. Info: {enlace_gestion}",
  },
};

export const DEFAULT_NOTIFICACIONES_CONFIG: NotificacionesConfig = {
  activo: false,
  canalEmailActivo: true,
  canalWhatsappActivo: false,
  canalSmsActivo: false,
  recordatorioHorasAntes: 24,
  segundoRecordatorioHorasAntes: null,
  enviarConfirmacion: true,
  enviarRecordatorio: true,
  enviarCancelacion: true,
  remitenteNombre: null,
  replyToEmail: null,
  plantillas: DEFAULT_PLANTILLAS_NOTIFICACION,
};

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function renderPlantillaNotificacion(template: string, vars: TemplateRenderVars): string {
  return template
    .replace(/{cliente}/g, vars.cliente)
    .replace(/{servicio}/g, vars.servicio)
    .replace(/{fecha}/g, vars.fecha)
    .replace(/{hora}/g, vars.hora)
    .replace(/{profesional}/g, vars.profesional)
    .replace(/{sucursal}/g, vars.sucursal)
    .replace(/{negocio}/g, vars.negocio)
    .replace(/{enlace_gestion}/g, vars.enlaceGestion);
}
