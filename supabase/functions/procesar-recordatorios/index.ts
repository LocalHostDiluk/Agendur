import { createClient } from "npm:@supabase/supabase-js@2";

type NotificacionCanal = "email" | "whatsapp" | "sms";
type EventoKey = "recordatorio" | "confirmacion" | "cancelacion";

interface EnviosRow {
  id: string;
  negocio_id: string;
  cita_id: string | null;
  cliente_id: string | null;
  evento: "confirmacion" | "recordatorio_primario" | "recordatorio_secundario" | "cancelacion" | "prueba";
  canal: NotificacionCanal;
  destinatario: string;
  programado_para: string;
  estado: string;
  intentos: number;
  max_intentos: number;
  gestion_token_cifrado: string | null;
}

interface PlantillaEvento {
  emailAsunto: string;
  emailCuerpo: string;
  whatsapp: string;
  whatsappTemplateName: string;
  sms: string;
}

const DEFAULT_PLANTILLAS: Record<EventoKey, PlantillaEvento> = {
  recordatorio: {
    emailAsunto: "Recordatorio de tu cita de {servicio} en {negocio}",
    emailCuerpo:
      "Hola {cliente}, te recordamos tu cita de {servicio} agendada para el {fecha} a las {hora} en {sucursal}. Si necesitas reagendar o tienes dudas, puedes gestionar tu turno aquí: {enlace_gestion}. ¡Te esperamos en {negocio}!",
    whatsapp:
      "Hola {cliente}, te recordamos tu cita de {servicio} agendada para el {fecha} a las {hora} en {sucursal}. Si necesitas reagendar o tienes dudas, puedes gestionar tu turno aquí: {enlace_gestion}. ¡Te esperamos en {negocio}!",
    whatsappTemplateName: "",
    sms: "Recordatorio Agendur: Hola {cliente}, tu cita de {servicio} es el {fecha} {hora} en {sucursal}. Para cambios ingresa a: {enlace_gestion}",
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

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function decryptManageToken(encoded: string | null): Promise<string | null> {
  const keyHex = Deno.env.get("NOTIFICATIONS_TOKEN_ENCRYPTION_KEY")?.trim() ?? "";
  if (!encoded || !/^[0-9a-f]{64}$/i.test(keyHex)) return null;
  const parts = encoded.split(":");
  if (parts.length !== 3) return null;
  const [ivHex, tagHex, cipherHex] = parts;
  if (ivHex.length !== 24 || tagHex.length !== 32 || !cipherHex) return null;

  const keyBytes = hexToBytes(keyHex);
  const iv = hexToBytes(ivHex);
  const tag = hexToBytes(tagHex);
  const cipher = hexToBytes(cipherHex);
  if (!keyBytes || !iv || !tag || !cipher) return null;

  try {
    const combined = new Uint8Array(cipher.length + tag.length);
    combined.set(cipher, 0);
    combined.set(tag, cipher.length);
    const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, cryptoKey, combined);
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

function getZoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(utcMs));
  const val = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  const hour = val("hour") === 24 ? 0 : val("hour");
  const zonedAsUtc = Date.UTC(val("year"), val("month") - 1, val("day"), hour, val("minute"), val("second"));
  return zonedAsUtc - utcMs;
}

function zonedDateTimeToUtc(fecha: string, hora: string, timeZone: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha.trim());
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(hora.trim());
  if (!dateMatch || !timeMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = Number(timeMatch[3] ?? "0");
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  try {
    const offset1 = getZoneOffsetMs(utcGuess, timeZone);
    let candidate = utcGuess - offset1;
    const offset2 = getZoneOffsetMs(candidate, timeZone);
    if (offset2 !== offset1) candidate = utcGuess - offset2;
    return new Date(candidate);
  } catch {
    return null;
  }
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return text.replace(/[&<>"']/g, (ch) => map[ch] ?? ch);
}

function renderTemplate(template: string, vars: Record<string, string>): string {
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

function formatFechaDisplay(fecha: string): string {
  const parsed = new Date(`${fecha}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return fecha;
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function isSubscriptionActive(sub: { estado?: string; trial_ends_at?: string | null; current_period_end?: string } | null): boolean {
  if (!sub) return false;
  if (sub.estado !== "active" && sub.estado !== "trialing") return false;
  const ref = sub.estado === "trialing" ? (sub.trial_ends_at ?? sub.current_period_end) : sub.current_period_end;
  if (!ref) return false;
  return new Date(ref).getTime() >= Date.now();
}

function resolveEventKey(evento: EnviosRow["evento"]): EventoKey {
  if (evento === "confirmacion") return "confirmacion";
  if (evento === "cancelacion") return "cancelacion";
  return "recordatorio";
}

function buildSafeEmailHtml(remitente: string, bodyText: string): string {
  const paragraphs = bodyText
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p style="margin:0 0 12px 0;line-height:1.55;color:#1f2937;">${escapeHtml(line)}</p>` : "<br />"))
    .join("");
  return `<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"><div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:24px;"><p style="margin:0 0 16px 0;font-size:13px;font-weight:600;color:#6d28d9;">${escapeHtml(remitente)}</p>${paragraphs}</div></body></html>`;
}

async function sendViaResend(params: {
  to: string;
  subject: string;
  text: string;
  remitente: string;
  replyTo: string | null;
}): Promise<{ status: "enviado" | "fallido" | "omitido"; proveedor: string; id?: string; error?: string }> {
  const apiKey = Deno.env.get("RESEND_API_KEY")?.trim();
  if (!apiKey) {
    return { status: "omitido", proveedor: "resend", error: "Falta RESEND_API_KEY en Edge Function." };
  }
  const rawFrom = Deno.env.get("NOTIFICATIONS_FROM_EMAIL")?.trim() ?? "";
  const angleMatch = /<([^<>\s]+@[^<>\s]+)>/.exec(rawFrom);
  const fromEmail = (angleMatch?.[1] ?? rawFrom).replace(/[<>\r\n]/g, "").trim() || "datesync@datesync.me";
  const safeName = params.remitente.replace(/[<>\r\n]/g, "").trim() || "Agendur";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `${safeName} <${fromEmail}>`,
      to: [params.to],
      ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      subject: params.subject,
      text: params.text,
      html: buildSafeEmailHtml(safeName, params.text),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => null)) as { id?: string; message?: string; error?: { message?: string } } | null;
  if (!res.ok) {
    return { status: "fallido", proveedor: "resend", error: data?.message || data?.error?.message || `HTTP ${res.status}` };
  }
  return { status: "enviado", proveedor: "resend", id: data?.id ?? "" };
}

async function sendViaWhatsApp(params: {
  to: string;
  text: string;
  templateName: string;
  templateParams: string[];
}): Promise<{ status: "enviado" | "fallido" | "omitido"; proveedor: string; id?: string; error?: string }> {
  const apiUrl = Deno.env.get("WHATSAPP_API_URL")?.trim();
  const phoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID")?.trim();
  const token = Deno.env.get("WHATSAPP_ACCESS_TOKEN")?.trim();
  if (!apiUrl || !phoneId || !token) {
    return { status: "omitido", proveedor: "whatsapp_cloud", error: "Faltan credenciales de WhatsApp Cloud API." };
  }
  const toDigits = params.to.replace(/\D/g, "");
  const payload = params.templateName.trim()
    ? {
        messaging_product: "whatsapp",
        to: toDigits,
        type: "template",
        template: {
          name: params.templateName.trim(),
          language: { code: "es_MX" },
          components: [{ type: "body", parameters: params.templateParams.map((text) => ({ type: "text", text })) }],
        },
      }
    : { messaging_product: "whatsapp", to: toDigits, type: "text", text: { body: params.text } };

  const res = await fetch(`${apiUrl.replace(/\/$/, "")}/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => null)) as { messages?: Array<{ id?: string }>; error?: { message?: string } } | null;
  if (!res.ok) {
    return { status: "fallido", proveedor: "whatsapp_cloud", error: data?.error?.message || `HTTP ${res.status}` };
  }
  return { status: "enviado", proveedor: "whatsapp_cloud", id: data?.messages?.[0]?.id ?? "" };
}

async function sendViaTwilioSms(params: {
  to: string;
  text: string;
}): Promise<{ status: "enviado" | "fallido" | "omitido"; proveedor: string; id?: string; error?: string }> {
  const sid = Deno.env.get("TWILIO_ACCOUNT_SID")?.trim();
  const token = Deno.env.get("TWILIO_AUTH_TOKEN")?.trim();
  const serviceSid = Deno.env.get("TWILIO_MESSAGING_SERVICE_SID")?.trim();
  const fromNumber = Deno.env.get("TWILIO_FROM_NUMBER")?.trim();
  if (!sid || !token || (!serviceSid && !fromNumber)) {
    return { status: "omitido", proveedor: "twilio", error: "Faltan credenciales de Twilio SMS." };
  }
  const form = new URLSearchParams({ To: params.to, Body: params.text });
  if (serviceSid) form.set("MessagingServiceSid", serviceSid);
  else if (fromNumber) form.set("From", fromNumber);

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => null)) as { sid?: string; message?: string } | null;
  if (!res.ok) {
    return { status: "fallido", proveedor: "twilio", error: data?.message || `HTTP ${res.status}` };
  }
  return { status: "enviado", proveedor: "twilio", id: data?.sid ?? "" };
}

async function markOmitted(
  supabase: ReturnType<typeof createClient>,
  id: string,
  reason: string,
  proveedor?: string,
): Promise<void> {
  await supabase
    .from("notificaciones_envios")
    .update({
      estado: "omitido",
      ...(proveedor ? { proveedor } : {}),
      ultimo_error: reason.slice(0, 500),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
}

async function processRow(supabase: ReturnType<typeof createClient>, row: EnviosRow): Promise<"enviado" | "fallido" | "omitido"> {
  const [negRes, cfgRes, subRes, citaRes] = await Promise.all([
    supabase.from("negocios").select("id, nombre_comercial, slug, zona_horaria, desactivado_at").eq("id", row.negocio_id).maybeSingle(),
    supabase.from("notificaciones_configuracion").select("*").eq("negocio_id", row.negocio_id).maybeSingle(),
    supabase.from("suscripciones").select("estado, trial_ends_at, current_period_end").eq("negocio_id", row.negocio_id).maybeSingle(),
    row.cita_id
      ? supabase
          .from("citas")
          .select("id, negocio_id, sucursal_id, servicio_id, profesional_id, cliente_id, fecha, hora_inicio, estado")
          .eq("id", row.cita_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const negocio = negRes.data;
  const config = cfgRes.data;
  const suscripcion = subRes.data;
  const cita = citaRes.data;

  if (!negocio || negocio.desactivado_at !== null) {
    await markOmitted(supabase, row.id, "Negocio inexistente o desactivado.");
    return "omitido";
  }
  if (!isSubscriptionActive(suscripcion)) {
    await markOmitted(supabase, row.id, "Suscripción inactiva o vencida.");
    return "omitido";
  }
  if (!config || !config.activo) {
    await markOmitted(supabase, row.id, "Recordatorios desactivados por el negocio.");
    return "omitido";
  }

  const eventEnabled =
    row.evento === "prueba" ||
    (row.evento === "confirmacion" && config.enviar_confirmacion) ||
    (row.evento === "cancelacion" && config.enviar_cancelacion) ||
    ((row.evento === "recordatorio_primario" || row.evento === "recordatorio_secundario") && config.enviar_recordatorio);
  const channelEnabled =
    (row.canal === "email" && config.canal_email_activo) ||
    (row.canal === "whatsapp" && config.canal_whatsapp_activo) ||
    (row.canal === "sms" && config.canal_sms_activo);

  if (!eventEnabled || (row.evento !== "prueba" && !channelEnabled)) {
    await markOmitted(supabase, row.id, "Canal o evento desactivado en la configuración del negocio.");
    return "omitido";
  }

  if (row.evento !== "prueba") {
    if (!cita || cita.negocio_id !== row.negocio_id) {
      await markOmitted(supabase, row.id, "Cita no encontrada.");
      return "omitido";
    }
    const isActiveAppt = cita.estado === "pendiente_pago" || cita.estado === "confirmada";
    if (row.evento === "confirmacion" && !isActiveAppt) {
      await markOmitted(supabase, row.id, "La cita ya no está activa para confirmación.");
      return "omitido";
    }
    if (row.evento === "cancelacion" && cita.estado !== "cancelada") {
      await markOmitted(supabase, row.id, "La cita no está cancelada.");
      return "omitido";
    }
    if ((row.evento === "recordatorio_primario" || row.evento === "recordatorio_secundario") && !isActiveAppt) {
      await markOmitted(supabase, row.id, "La cita fue cancelada o concluida.");
      return "omitido";
    }
  }

  const clienteId = row.cliente_id ?? cita?.cliente_id ?? null;
  const [sucRes, servRes, profRes, cliRes] = await Promise.all([
    cita?.sucursal_id
      ? supabase.from("sucursales").select("nombre, zona_horaria").eq("id", cita.sucursal_id).maybeSingle()
      : Promise.resolve({ data: null }),
    cita?.servicio_id
      ? supabase.from("servicios").select("nombre").eq("id", cita.servicio_id).maybeSingle()
      : Promise.resolve({ data: null }),
    cita?.profesional_id
      ? supabase.from("profesionales").select("nombre, apellido").eq("id", cita.profesional_id).maybeSingle()
      : Promise.resolve({ data: null }),
    clienteId
      ? supabase.from("clientes").select("nombre, apellido").eq("id", clienteId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const timeZone = sucRes.data?.zona_horaria || negocio.zona_horaria || "America/Mexico_City";
  if ((row.evento === "recordatorio_primario" || row.evento === "recordatorio_secundario") && cita) {
    const citaUtc = zonedDateTimeToUtc(cita.fecha, cita.hora_inicio, timeZone);
    if (!citaUtc || citaUtc.getTime() <= Date.now()) {
      await markOmitted(supabase, row.id, "La fecha y hora de la cita ya pasaron.");
      return "omitido";
    }
  }

  const plainToken = await decryptManageToken(row.gestion_token_cifrado);
  const appUrl = (Deno.env.get("APP_PUBLIC_URL") || "https://www.datesync.me").replace(/\/$/, "");
  const enlaceGestion = plainToken
    ? `${appUrl}/reserva/${negocio.slug}/cita/${plainToken}`
    : `${appUrl}/reserva/${negocio.slug}`;

  const clienteNombre = cliRes.data ? [cliRes.data.nombre, cliRes.data.apellido].filter(Boolean).join(" ").trim() : "Cliente";
  const profNombre = profRes.data ? [profRes.data.nombre, profRes.data.apellido].filter(Boolean).join(" ").trim() : "Especialista";
  const vars: Record<string, string> = {
    cliente: clienteNombre || "Cliente",
    servicio: servRes.data?.nombre || "tu cita",
    fecha: cita?.fecha ? formatFechaDisplay(cita.fecha) : "próximamente",
    hora: cita?.hora_inicio ? String(cita.hora_inicio).slice(0, 5) : "",
    profesional: profNombre || "Especialista",
    sucursal: sucRes.data?.nombre || negocio.nombre_comercial,
    negocio: negocio.nombre_comercial,
    enlaceGestion,
  };

  const evtKey = resolveEventKey(row.evento);
  const rawPlantillas = (config.plantillas && typeof config.plantillas === "object" ? config.plantillas : {}) as Record<string, Partial<PlantillaEvento>>;
  const defTpl = DEFAULT_PLANTILLAS[evtKey];
  const customTpl = rawPlantillas[evtKey] ?? {};
  const tpl: PlantillaEvento = {
    emailAsunto: customTpl.emailAsunto?.trim() || defTpl.emailAsunto,
    emailCuerpo: customTpl.emailCuerpo?.trim() || defTpl.emailCuerpo,
    whatsapp: customTpl.whatsapp?.trim() || defTpl.whatsapp,
    whatsappTemplateName: customTpl.whatsappTemplateName?.trim() || defTpl.whatsappTemplateName,
    sms: customTpl.sms?.trim() || defTpl.sms,
  };
  const remitente = (config.remitente_nombre as string | null)?.trim() || negocio.nombre_comercial || "Agendur";

  let outcome: { status: "enviado" | "fallido" | "omitido"; proveedor: string; id?: string; error?: string };
  try {
    if (row.canal === "email") {
      outcome = await sendViaResend({
        to: row.destinatario,
        subject: renderTemplate(tpl.emailAsunto, vars),
        text: renderTemplate(tpl.emailCuerpo, vars),
        remitente,
        replyTo: (config.reply_to_email as string | null) ?? null,
      });
    } else if (row.canal === "whatsapp") {
      outcome = await sendViaWhatsApp({
        to: row.destinatario,
        text: renderTemplate(tpl.whatsapp, vars),
        templateName: tpl.whatsappTemplateName ?? "",
        templateParams: [vars.cliente, vars.servicio, vars.fecha, vars.hora, vars.sucursal, vars.enlaceGestion],
      });
    } else {
      outcome = await sendViaTwilioSms({
        to: row.destinatario,
        text: renderTemplate(tpl.sms, vars),
      });
    }
  } catch (err) {
    outcome = {
      status: "fallido",
      proveedor: row.canal === "email" ? "resend" : row.canal === "whatsapp" ? "whatsapp_cloud" : "twilio",
      error: err instanceof Error ? err.message : "Error de red al enviar notificación.",
    };
  }

  if (outcome.status === "omitido") {
    await markOmitted(supabase, row.id, outcome.error || "Canal sin credenciales configuradas.", outcome.proveedor);
    return "omitido";
  }

  if (outcome.status === "enviado") {
    await supabase
      .from("notificaciones_envios")
      .update({
        estado: "enviado",
        proveedor: outcome.proveedor,
        proveedor_mensaje_id: outcome.id || null,
        enviado_at: new Date().toISOString(),
        ultimo_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    return "enviado";
  }

  const backoffMinutes = row.intentos <= 1 ? 15 : row.intentos === 2 ? 60 : 180;
  const nextRetry = row.intentos < row.max_intentos ? new Date(Date.now() + backoffMinutes * 60_000).toISOString() : null;
  await supabase
    .from("notificaciones_envios")
    .update({
      estado: "fallido",
      proveedor: outcome.proveedor,
      ultimo_error: (outcome.error || "Error del proveedor").slice(0, 500),
      siguiente_reintento_at: nextRetry,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  return "fallido";
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "Método no permitido." }, 405);
  }

  const expectedSecret = Deno.env.get("CRON_NOTIFICATION_SECRET")?.trim();
  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!expectedSecret || !supabaseUrl || !serviceKey) {
    return jsonResponse({ ok: false, error: "Configuración del procesador incompleta." }, 500);
  }

  const providedSecret = request.headers.get("x-cron-secret")?.trim() ?? "";
  if (!providedSecret || !(await constantTimeEqual(providedSecret, expectedSecret))) {
    return jsonResponse({ ok: false, error: "No autorizado." }, 401);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: claimed, error: claimError } = await supabase.rpc("claim_due_notifications", { p_limit: 25 });
  if (claimError) {
    return jsonResponse({ ok: false, error: "Error al reclamar notificaciones pendientes." }, 500);
  }

  const rows = (Array.isArray(claimed) ? claimed : []) as EnviosRow[];
  let enviados = 0;
  let fallidos = 0;
  let omitidos = 0;

  for (const row of rows) {
    const status = await processRow(supabase, row);
    if (status === "enviado") enviados += 1;
    else if (status === "fallido") fallidos += 1;
    else omitidos += 1;
  }

  return jsonResponse({ ok: true, claimed: rows.length, enviados, fallidos, omitidos }, 200);
});
