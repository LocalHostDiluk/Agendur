import { adminClient } from "@/lib/supabase/admin";
import type { NotificacionCanal, NotificacionEventoEnvio } from "@/lib/types";
import { decryptManageToken, encryptManageToken } from "./token-crypto";

export interface ProgramarCitaNotificacionesInput {
  citaId: string;
  negocioId: string;
  clienteId?: string | null;
  fecha: string;
  horaInicio: string;
  zonaHoraria?: string | null;
  clienteEmail?: string | null;
  clienteTelefono?: string | null;
  gestionToken?: string;
  enviarConfirmacionInmediata?: boolean;
}

interface ConfigRow {
  activo: boolean;
  canal_email_activo: boolean;
  canal_whatsapp_activo: boolean;
  canal_sms_activo: boolean;
  recordatorio_horas_antes: number;
  segundo_recordatorio_horas_antes: number | null;
  enviar_confirmacion: boolean;
  enviar_recordatorio: boolean;
  enviar_cancelacion: boolean;
}

interface EnvioInsertRow {
  negocio_id: string;
  cita_id: string;
  cliente_id: string | null;
  evento: NotificacionEventoEnvio;
  canal: NotificacionCanal;
  destinatario: string;
  programado_para: string;
  estado: "pendiente";
  gestion_token_cifrado: string | null;
}

const DEFAULT_TIMEZONE = "America/Mexico_City";

function getZoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(utcMs));
  const val = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  const hour = val("hour") === 24 ? 0 : val("hour");
  return Date.UTC(val("year"), val("month") - 1, val("day"), hour, val("minute"), val("second")) - utcMs;
}

/** Convierte fecha (YYYY-MM-DD) y hora local (HH:MM[:SS]) de una zona IANA a instante UTC exacto. */
export function zonedDateTimeToUtc(fecha: string, hora: string, timeZone: string): Date | null {
  const dMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha.trim());
  const tMatch = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(hora.trim());
  if (!dMatch || !tMatch) return null;

  const utcGuess = Date.UTC(Number(dMatch[1]), Number(dMatch[2]) - 1, Number(dMatch[3]), Number(tMatch[1]), Number(tMatch[2]), Number(tMatch[3] ?? "0"));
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

export function construirEnlaceGestionCita(slug: string, encryptedToken?: string | null): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://www.datesync.me").replace(/\/$/, "");
  const token = encryptedToken ? decryptManageToken(encryptedToken) : null;
  return token ? `${base}/reserva/${slug}/cita/${token}` : `${base}/reserva/${slug}`;
}

function resolveDestinatarios(config: ConfigRow, email?: string | null, telefono?: string | null): Array<{ canal: NotificacionCanal; destinatario: string }> {
  const targets: Array<{ canal: NotificacionCanal; destinatario: string }> = [];
  if (config.canal_email_activo && email?.trim()) targets.push({ canal: "email", destinatario: email.trim().toLowerCase() });
  if (config.canal_whatsapp_activo && telefono?.trim()) targets.push({ canal: "whatsapp", destinatario: telefono.trim() });
  if (config.canal_sms_activo && telefono?.trim()) targets.push({ canal: "sms", destinatario: telefono.trim() });
  return targets;
}

async function cargarConfigNotificaciones(negocioId: string, client: typeof adminClient): Promise<ConfigRow | null> {
  const table = client.from("notificaciones_configuracion");
  if (typeof table?.select !== "function") return null;
  const q1 = table.select("*");
  const q2 = typeof q1?.eq === "function" ? q1.eq("negocio_id", negocioId) : null;
  if (typeof q2?.maybeSingle !== "function") return null;
  const { data, error } = await q2.maybeSingle();
  return error || !data ? null : (data as unknown as ConfigRow);
}

async function insertEnviosIdempotente(rows: EnvioInsertRow[], citaId: string, negocioId: string, client: typeof adminClient): Promise<number> {
  if (rows.length === 0) return 0;
  const table = client.from("notificaciones_envios");
  if (!table || (typeof table.insert !== "function" && typeof table.upsert !== "function")) return 0;

  let pending = rows;
  if (typeof table.select === "function") {
    try {
      const q1 = table.select("evento, canal");
      const q2 = typeof q1?.eq === "function" ? q1.eq("negocio_id", negocioId) : null;
      const q3 = typeof q2?.eq === "function" ? q2.eq("cita_id", citaId) : null;
      const existingRes = q3 ? await q3 : null;
      const existing = Array.isArray(existingRes?.data)
        ? new Set((existingRes.data as Array<{ evento: string; canal: string }>).map((r) => `${r.evento}:${r.canal}`))
        : null;
      if (existing) pending = rows.filter((r) => !existing.has(`${r.evento}:${r.canal}`));
    } catch { pending = rows; }
  }
  if (pending.length === 0) return 0;

  if (typeof table.insert === "function") {
    const { error } = await table.insert(pending);
    if (!error) return pending.length;
    if ((error as { code?: string }).code !== "23505") throw error;
    let inserted = 0;
    for (const row of pending) {
      const singleRes = await table.insert(row);
      if (!singleRes.error) inserted += 1;
      else if ((singleRes.error as { code?: string }).code !== "23505") throw singleRes.error;
    }
    return inserted;
  }

  const { error } = await table.upsert(pending, { onConflict: "cita_id,evento,canal", ignoreDuplicates: true });
  if (error) throw error;
  return pending.length;
}

function triggerInstantProcessorIfReady(): void {
  if (process.env.NODE_ENV === "test") return;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secret = process.env.CRON_NOTIFICATION_SECRET?.trim();
  if (!supabaseUrl || !secret) return;
  fetch(`${supabaseUrl.replace(/\/$/, "")}/functions/v1/procesar-recordatorios`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": secret },
    body: JSON.stringify({ source: "immediate_booking_event" }),
    signal: AbortSignal.timeout(3000),
  }).catch(() => undefined);
}

export async function programarNotificacionesCitaCreada(input: ProgramarCitaNotificacionesInput, client: typeof adminClient = adminClient): Promise<{ programadas: number }> {
  const config = await cargarConfigNotificaciones(input.negocioId, client);
  if (!config || !config.activo) return { programadas: 0 };
  const targets = resolveDestinatarios(config, input.clienteEmail, input.clienteTelefono);
  if (targets.length === 0) return { programadas: 0 };
  const citaUtc = zonedDateTimeToUtc(input.fecha, input.horaInicio, input.zonaHoraria || DEFAULT_TIMEZONE);
  if (!citaUtc) return { programadas: 0 };

  const now = new Date();
  const tokenCifrado = input.gestionToken ? encryptManageToken(input.gestionToken) : null;
  const rows: EnvioInsertRow[] = [];
  const pushEvento = (evento: NotificacionEventoEnvio, at: Date) => {
    for (const t of targets) {
      rows.push({
        negocio_id: input.negocioId, cita_id: input.citaId, cliente_id: input.clienteId ?? null,
        evento, canal: t.canal, destinatario: t.destinatario, programado_para: at.toISOString(),
        estado: "pendiente", gestion_token_cifrado: tokenCifrado,
      });
    }
  };

  if (config.enviar_confirmacion && input.enviarConfirmacionInmediata !== false) pushEvento("confirmacion", now);
  if (config.enviar_recordatorio) {
    const primaryAt = new Date(citaUtc.getTime() - config.recordatorio_horas_antes * 3_600_000);
    if (primaryAt.getTime() > now.getTime()) pushEvento("recordatorio_primario", primaryAt);
    if (config.segundo_recordatorio_horas_antes) {
      const secondaryAt = new Date(citaUtc.getTime() - config.segundo_recordatorio_horas_antes * 3_600_000);
      if (secondaryAt.getTime() > now.getTime()) pushEvento("recordatorio_secundario", secondaryAt);
    }
  }

  const programadas = await insertEnviosIdempotente(rows, input.citaId, input.negocioId, client);
  if (programadas > 0 && rows.some((r) => r.evento === "confirmacion")) triggerInstantProcessorIfReady();
  return { programadas };
}

export async function cancelarYNotificarCita(negocioId: string, citaId: string, client: typeof adminClient = adminClient): Promise<{ canceladas: number; programadas: number }> {
  const enviosTable = client.from("notificaciones_envios");
  if (typeof enviosTable?.update === "function") {
    const u1 = enviosTable.update({ estado: "cancelado", updated_at: new Date().toISOString() });
    const u2 = typeof u1?.eq === "function" ? u1.eq("negocio_id", negocioId) : null;
    const u3 = typeof u2?.eq === "function" ? u2.eq("cita_id", citaId) : null;
    const u4 = typeof u3?.in === "function" ? u3.in("estado", ["pendiente", "fallido"]) : null;
    if (typeof u4?.in === "function") await u4.in("evento", ["confirmacion", "recordatorio_primario", "recordatorio_secundario"]);
  }

  const config = await cargarConfigNotificaciones(negocioId, client);
  if (!config || !config.activo || !config.enviar_cancelacion) return { canceladas: 0, programadas: 0 };

  const citasTable = client.from("citas");
  if (typeof citasTable?.select !== "function") return { canceladas: 0, programadas: 0 };
  const { data: cita } = await citasTable.select("id, cliente_id, cliente:clientes!citas_cliente_negocio_fkey(telefono, email)").eq("id", citaId).eq("negocio_id", negocioId).maybeSingle();
  if (!cita) return { canceladas: 0, programadas: 0 };

  const rawCliente = (cita as { cliente?: { telefono?: string | null; email?: string | null } | Array<{ telefono?: string | null; email?: string | null }> | null }).cliente;
  const cliente = Array.isArray(rawCliente) ? rawCliente[0] : rawCliente;
  const targets = resolveDestinatarios(config, cliente?.email, cliente?.telefono);
  if (targets.length === 0) return { canceladas: 0, programadas: 0 };

  let tokenCifrado: string | null = null;
  if (typeof enviosTable?.select === "function") {
    try {
      const s1 = enviosTable.select("gestion_token_cifrado");
      const s2 = typeof s1?.eq === "function" ? s1.eq("negocio_id", negocioId) : null;
      const s3 = typeof s2?.eq === "function" ? s2.eq("cita_id", citaId) : null;
      const prevRes = s3 ? await s3 : null;
      const match = Array.isArray(prevRes?.data) ? (prevRes.data as Array<{ gestion_token_cifrado?: string | null }>).find((r) => typeof r.gestion_token_cifrado === "string" && r.gestion_token_cifrado) : null;
      tokenCifrado = match?.gestion_token_cifrado ?? null;
    } catch { tokenCifrado = null; }
  }

  const nowIso = new Date().toISOString();
  const rows: EnvioInsertRow[] = targets.map((t) => ({
    negocio_id: negocioId, cita_id: citaId, cliente_id: (cita as { cliente_id?: string | null }).cliente_id ?? null,
    evento: "cancelacion", canal: t.canal, destinatario: t.destinatario, programado_para: nowIso,
    estado: "pendiente", gestion_token_cifrado: tokenCifrado,
  }));
  const programadas = await insertEnviosIdempotente(rows, citaId, negocioId, client);
  if (programadas > 0) triggerInstantProcessorIfReady();
  return { canceladas: 0, programadas };
}
