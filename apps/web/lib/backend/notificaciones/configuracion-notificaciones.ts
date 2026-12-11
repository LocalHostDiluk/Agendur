import { NextResponse } from "next/server";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import { assertActiveSubscription } from "@/lib/payments/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  NotificacionCanal, NotificacionEnvioItem, NotificacionEvento,
  NotificacionesConfig, PlantillaEventoConfig, PlantillasNotificacion,
} from "@/lib/types";
import { apiError } from "@/lib/utils/api-error";
import {
  DEFAULT_NOTIFICACIONES_CONFIG, DEFAULT_PLANTILLAS_NOTIFICACION, renderPlantillaNotificacion,
} from "@/lib/utils/notificaciones-plantillas";
import { enviarNotificacionEmail, isEmailProviderConfigured } from "./email-service";
import { enviarNotificacionSms, isSmsProviderConfigured } from "./sms-service";
import { enviarNotificacionWhatsApp, isWhatsAppProviderConfigured } from "./whatsapp-service";

const HORAS_PRIMARIAS = new Set([1, 2, 4, 12, 24, 48]);
const HORAS_SECUNDARIAS = new Set([1, 2, 4, 12, 24]);
const EVENTOS: readonly NotificacionEvento[] = ["recordatorio", "confirmacion", "cancelacion"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WA_TEMPLATE_REGEX = /^[a-zA-Z0-9_.-]*$/;
const badConfig = (msg: string) => apiError(msg, undefined, { status: 400, code: "INVALID_NOTIFICATION_CONFIG" });

const providerStatus = () => ({
  email: isEmailProviderConfigured(), whatsapp: isWhatsAppProviderConfigured(), sms: isSmsProviderConfigured(),
});

function mergePlantillas(raw: unknown): PlantillasNotificacion {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out = {} as PlantillasNotificacion;
  for (const evt of EVENTOS) {
    const def = DEFAULT_PLANTILLAS_NOTIFICACION[evt];
    const item = src[evt] && typeof src[evt] === "object" && !Array.isArray(src[evt]) ? (src[evt] as Partial<PlantillaEventoConfig>) : {};
    out[evt] = {
      emailAsunto: typeof item.emailAsunto === "string" && item.emailAsunto.trim() ? item.emailAsunto.trim() : def.emailAsunto,
      emailCuerpo: typeof item.emailCuerpo === "string" && item.emailCuerpo.trim() ? item.emailCuerpo.trim() : def.emailCuerpo,
      whatsapp: typeof item.whatsapp === "string" && item.whatsapp.trim() ? item.whatsapp.trim() : def.whatsapp,
      whatsappTemplateName: typeof item.whatsappTemplateName === "string" ? item.whatsappTemplateName.trim() : def.whatsappTemplateName,
      sms: typeof item.sms === "string" && item.sms.trim() ? item.sms.trim() : def.sms,
    };
  }
  return out;
}

function mapConfigRow(row: Record<string, unknown> | null): NotificacionesConfig {
  if (!row) return { ...DEFAULT_NOTIFICACIONES_CONFIG, plantillas: mergePlantillas(null), proveedoresEstado: providerStatus() };
  return {
    activo: Boolean(row.activo), canalEmailActivo: row.canal_email_activo !== false,
    canalWhatsappActivo: Boolean(row.canal_whatsapp_activo), canalSmsActivo: Boolean(row.canal_sms_activo),
    recordatorioHorasAntes: Number(row.recordatorio_horas_antes ?? 24),
    segundoRecordatorioHorasAntes: row.segundo_recordatorio_horas_antes == null ? null : Number(row.segundo_recordatorio_horas_antes),
    enviarConfirmacion: row.enviar_confirmacion !== false, enviarRecordatorio: row.enviar_recordatorio !== false,
    enviarCancelacion: row.enviar_cancelacion !== false,
    remitenteNombre: (row.remitente_nombre as string | null) ?? null, replyToEmail: (row.reply_to_email as string | null) ?? null,
    plantillas: mergePlantillas(row.plantillas), proveedoresEstado: providerStatus(),
  };
}

export function maskDestinatario(destinatario: string, canal: NotificacionCanal): string {
  const clean = destinatario.trim();
  if (!clean) return "***";
  if (canal === "email" || clean.includes("@")) {
    const [local = "", domain = ""] = clean.split("@");
    return `${(local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2)) || "*"}***@${domain}`;
  }
  const tail = clean.slice(-4);
  return clean.length <= 6 ? `***${tail}` : `${clean.slice(0, clean.startsWith("+") ? 3 : 2)}***${tail}`;
}

function parsePlantillasInput(raw: unknown): PlantillasNotificacion | NextResponse {
  if (raw === undefined) return mergePlantillas(null);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return badConfig("El formato de plantillas es inválido.");
  const src = raw as Record<string, unknown>;
  const limits: Array<[keyof PlantillaEventoConfig, number]> = [["emailAsunto", 160], ["emailCuerpo", 2000], ["whatsapp", 1600], ["whatsappTemplateName", 128], ["sms", 320]];
  for (const evt of EVENTOS) {
    if (src[evt] === undefined) continue;
    if (!src[evt] || typeof src[evt] !== "object" || Array.isArray(src[evt])) return badConfig(`La plantilla de ${evt} es inválida.`);
    const item = src[evt] as Record<string, unknown>;
    for (const [field, maxLen] of limits) {
      if (item[field] === undefined) continue;
      if (typeof item[field] !== "string" || item[field].trim().length > maxLen) return badConfig(`El campo ${field} en ${evt} excede ${maxLen} caracteres o no es texto.`);
      if (field === "whatsappTemplateName" && !WA_TEMPLATE_REGEX.test(item[field].trim())) return badConfig("El nombre de plantilla WhatsApp contiene caracteres inválidos.");
    }
  }
  return mergePlantillas(src);
}

function parseConfigBody(body: unknown): Record<string, unknown> | NextResponse {
  if (!body || typeof body !== "object" || Array.isArray(body)) return badConfig("Configuración de notificaciones inválida.");
  const p = body as Record<string, unknown>;
  const boolKeys = [
    ["activo", "activo", false], ["canalEmailActivo", "canal_email_activo", true],
    ["canalWhatsappActivo", "canal_whatsapp_activo", false], ["canalSmsActivo", "canal_sms_activo", false],
    ["enviarConfirmacion", "enviar_confirmacion", true], ["enviarRecordatorio", "enviar_recordatorio", true],
    ["enviarCancelacion", "enviar_cancelacion", true],
  ] as const;

  const payload: Record<string, unknown> = {};
  for (const [key, col, def] of boolKeys) {
    if (p[key] !== undefined && typeof p[key] !== "boolean") return badConfig(`El campo ${key} debe ser booleano.`);
    payload[col] = p[key] !== undefined ? p[key] : def;
  }

  const horas = p.recordatorioHorasAntes === undefined ? 24 : Number(p.recordatorioHorasAntes);
  if (!Number.isInteger(horas) || !HORAS_PRIMARIAS.has(horas)) return badConfig("recordatorioHorasAntes debe ser 1, 2, 4, 12, 24 o 48.");
  payload.recordatorio_horas_antes = horas;

  const rawSegundo = p.segundoRecordatorioHorasAntes;
  if (rawSegundo === undefined || rawSegundo === null || rawSegundo === "") {
    payload.segundo_recordatorio_horas_antes = null;
  } else {
    const segundo = Number(rawSegundo);
    if (!Number.isInteger(segundo) || !HORAS_SECUNDARIAS.has(segundo) || segundo >= horas) {
      return badConfig("El segundo recordatorio debe ser menor que el principal (1, 2, 4, 12 o 24 horas).");
    }
    payload.segundo_recordatorio_horas_antes = segundo;
  }

  if (p.remitenteNombre != null && typeof p.remitenteNombre !== "string") return badConfig("remitenteNombre inválido.");
  const remitente = typeof p.remitenteNombre === "string" ? p.remitenteNombre.trim() : "";
  if (remitente.length > 80) return badConfig("El nombre de remitente no puede exceder 80 caracteres.");
  payload.remitente_nombre = remitente || null;

  if (p.replyToEmail != null && typeof p.replyToEmail !== "string") return badConfig("replyToEmail inválido.");
  const replyTo = typeof p.replyToEmail === "string" ? p.replyToEmail.trim().toLowerCase() : "";
  if (replyTo && (replyTo.length > 254 || !EMAIL_REGEX.test(replyTo))) return badConfig("El correo de respuesta (reply-to) no es válido.");
  payload.reply_to_email = replyTo || null;

  const plantillas = parsePlantillasInput(p.plantillas);
  if (plantillas instanceof NextResponse) return plantillas;
  payload.plantillas = plantillas;
  return payload;
}

export async function consultarConfigNotificaciones(access: NegocioAccess): Promise<{ configuracion: NotificacionesConfig } | NextResponse> {
  const { data, error } = await createAdminClient().from("notificaciones_configuracion").select("*").eq("negocio_id", access.negocioId).maybeSingle();
  if (error) return apiError(error, "No se pudo consultar la configuración de notificaciones.", { extra: { route: "GET /api/negocio/notificaciones" } });
  return { configuracion: mapConfigRow(data as Record<string, unknown> | null) };
}

export async function guardarConfigNotificaciones(access: NegocioAccess, body: unknown): Promise<{ configuracion: NotificacionesConfig } | NextResponse> {
  await assertActiveSubscription(access.negocioId);
  const parsed = parseConfigBody(body);
  if (parsed instanceof NextResponse) return parsed;
  const { data, error } = await createAdminClient()
    .from("notificaciones_configuracion")
    .upsert({ negocio_id: access.negocioId, ...parsed, updated_at: new Date().toISOString() }, { onConflict: "negocio_id" })
    .select("*").single();
  if (error || !data) return apiError(error ?? new Error("Error al guardar"), "No se pudo guardar la configuración de notificaciones.", { extra: { route: "PUT /api/negocio/notificaciones" } });
  return { configuracion: mapConfigRow(data as Record<string, unknown>) };
}

export async function consultarHistorialNotificaciones(access: NegocioAccess): Promise<{ envios: NotificacionEnvioItem[] } | NextResponse> {
  const { data, error } = await createAdminClient()
    .from("notificaciones_envios")
    .select("id, cita_id, evento, canal, destinatario, programado_para, estado, intentos, enviado_at, ultimo_error, created_at")
    .eq("negocio_id", access.negocioId).order("created_at", { ascending: false }).limit(50);
  if (error) return apiError(error, "No se pudo consultar el historial de notificaciones.", { extra: { route: "GET /api/negocio/notificaciones/historial" } });

  const envios = ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id), citaId: (row.cita_id as string | null) ?? null, evento: String(row.evento),
    canal: ((row.canal as NotificacionCanal) ?? "email"),
    destinatario: maskDestinatario(String(row.destinatario ?? ""), (row.canal as NotificacionCanal) ?? "email"),
    programadoPara: String(row.programado_para), estado: String(row.estado), intentos: Number(row.intentos ?? 0),
    enviadoAt: (row.enviado_at as string | null) ?? null, ultimoError: (row.ultimo_error as string | null) ?? null, createdAt: String(row.created_at),
  }));
  return { envios };
}

export async function enviarPruebaNotificacion(access: NegocioAccess, body: unknown): Promise<{ enviado: boolean; estado: string; idMensaje: string; proveedor: string } | NextResponse> {
  await assertActiveSubscription(access.negocioId);
  const p = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  const canal = p?.canal;
  if (canal !== "email" && canal !== "whatsapp" && canal !== "sms") return badConfig("Canal inválido. Usa email, whatsapp o sms.");
  // El panel envía `destino`; se acepta también `destinatario` por compatibilidad.
  const rawInput = p?.destinatario ?? p?.destino;
  const rawDest = typeof rawInput === "string" ? rawInput.trim() : "";
  if (!rawDest) return badConfig("Debes proporcionar un destinatario para la prueba.");

  let destinatario = rawDest;
  if (canal === "email") {
    destinatario = rawDest.toLowerCase();
    if (destinatario.length > 254 || !EMAIL_REGEX.test(destinatario)) return badConfig("Correo de prueba inválido.");
  } else {
    const digits = rawDest.replace(/\D/g, "");
    if (!/^[+]?[0-9\s().-]+$/.test(rawDest) || !/^[1-9]\d{7,14}$/.test(digits)) return badConfig("Número telefónico de prueba inválido.");
    destinatario = `+${digits}`;
  }
  const evento: NotificacionEvento = p?.evento === "confirmacion" || p?.evento === "cancelacion" ? p.evento : "recordatorio";

  const admin = createAdminClient();
  const [negRes, cfgRes, sucRes] = await Promise.all([
    admin.from("negocios").select("nombre_comercial, slug").eq("id", access.negocioId).maybeSingle(),
    admin.from("notificaciones_configuracion").select("*").eq("negocio_id", access.negocioId).maybeSingle(),
    admin.from("sucursales").select("nombre").eq("negocio_id", access.negocioId).eq("activa", true).limit(1).maybeSingle(),
  ]);
  const negocioNombre = (negRes.data?.nombre_comercial as string | undefined) || "Agendur";
  const slug = (negRes.data?.slug as string | undefined) || "mi-negocio";
  const config = mapConfigRow((cfgRes.data as Record<string, unknown> | null) ?? null);
  const tpl = config.plantillas[evento];
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.datesync.me").replace(/\/$/, "");
  const vars = {
    cliente: "María González", servicio: "Servicio de prueba", fecha: "30 Sep 2026", hora: "16:00",
    profesional: "Especialista Agendur", sucursal: (sucRes.data?.nombre as string | undefined) || negocioNombre,
    negocio: negocioNombre, enlaceGestion: `${appUrl}/reserva/${slug}`,
  };

  let res: { enviado: boolean; idMensaje: string; proveedor: string; omitido?: boolean; error?: string };
  if (canal === "email") {
    res = await enviarNotificacionEmail({ to: destinatario, subject: renderPlantillaNotificacion(tpl.emailAsunto, vars), text: renderPlantillaNotificacion(tpl.emailCuerpo, vars), remitenteNombre: config.remitenteNombre || negocioNombre, replyTo: config.replyToEmail });
  } else if (canal === "whatsapp") {
    res = { ...(await enviarNotificacionWhatsApp({ telefono: destinatario, mensaje: renderPlantillaNotificacion(tpl.whatsapp, vars), negocioNombre, templateName: tpl.whatsappTemplateName, templateParams: [vars.cliente, vars.servicio, vars.fecha, vars.hora, vars.sucursal, vars.enlaceGestion] })), proveedor: "whatsapp_cloud" };
  } else {
    res = await enviarNotificacionSms({ telefono: destinatario, mensaje: renderPlantillaNotificacion(tpl.sms, vars) });
  }

  const nowIso = new Date().toISOString();
  const enviosTable = admin.from("notificaciones_envios");
  if (typeof enviosTable?.insert === "function") {
    await enviosTable.insert({
      negocio_id: access.negocioId, evento: "prueba", canal, destinatario, programado_para: nowIso,
      estado: res.omitido ? "omitido" : res.enviado ? "enviado" : "fallido", intentos: 1, max_intentos: 1,
      enviado_at: res.enviado ? nowIso : null, proveedor: res.proveedor, proveedor_mensaje_id: res.idMensaje || null, ultimo_error: res.error?.slice(0, 500) ?? null,
    });
  }
  if (res.omitido) return apiError(res.error || "El proveedor del canal seleccionado no está configurado en el servidor.", undefined, { status: 503, code: "PROVIDER_NOT_CONFIGURED", capture: false });
  if (!res.enviado) return apiError(res.error || "No se pudo enviar la notificación de prueba.", undefined, { status: 502, code: "PROVIDER_SEND_FAILED", capture: false });
  return { enviado: true, estado: "enviado", idMensaje: res.idMensaje, proveedor: res.proveedor };
}
