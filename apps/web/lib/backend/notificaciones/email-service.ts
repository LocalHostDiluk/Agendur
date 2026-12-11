import { escapeHtml } from "@/lib/utils/notificaciones-plantillas";

export interface EmailNotification {
  to: string;
  subject: string;
  text: string;
  remitenteNombre?: string | null;
  replyTo?: string | null;
}

export interface EmailSendResult {
  enviado: boolean;
  idMensaje: string;
  proveedor: "resend";
  omitido?: boolean;
  error?: string;
}

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM_EMAIL = "datesync@datesync.me";
const REQUEST_TIMEOUT_MS = 10_000;

export function isEmailProviderConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function sanitizeSenderName(raw?: string | null): string {
  const cleaned = (raw ?? "").replace(/[<>\r\n]/g, "").trim();
  return cleaned || "Agendur";
}

function extractBareEmail(raw?: string | null): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return DEFAULT_FROM_EMAIL;
  const angleMatch = /<([^<>\s]+@[^<>\s]+)>/.exec(trimmed);
  return (angleMatch?.[1] ?? trimmed).replace(/[<>\r\n]/g, "").trim() || DEFAULT_FROM_EMAIL;
}

function buildSafeHtmlBody(remitente: string, text: string): string {
  const paragraphs = text
    .split(/\r?\n/)
    .map((line) =>
      line.trim()
        ? `<p style="margin:0 0 12px 0;line-height:1.55;color:#1f2937;">${escapeHtml(line)}</p>`
        : "<br />",
    )
    .join("");

  return (
    `<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f8fafc;` +
    `font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">` +
    `<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;` +
    `border-radius:12px;padding:24px;">` +
    `<p style="margin:0 0 16px 0;font-size:13px;font-weight:600;color:#6d28d9;">` +
    `${escapeHtml(remitente)}</p>${paragraphs}</div></body></html>`
  );
}

/**
 * Envía un correo transaccional mediante Resend.
 * Nunca registra destinatarios, cuerpos ni credenciales en consola.
 */
export async function enviarNotificacionEmail(
  payload: EmailNotification,
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      enviado: false,
      idMensaje: "",
      proveedor: "resend",
      omitido: true,
      error: "Falta configurar RESEND_API_KEY en el servidor.",
    };
  }

  const fromEmail = extractBareEmail(process.env.NOTIFICATIONS_FROM_EMAIL);
  const senderName = sanitizeSenderName(payload.remitenteNombre);
  const replyTo = payload.replyTo?.trim();

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${senderName} <${fromEmail}>`,
        to: [payload.to.trim()],
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: payload.subject.trim(),
        text: payload.text,
        html: buildSafeHtmlBody(senderName, payload.text),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = (await response.json().catch(() => null)) as {
      id?: string;
      message?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      return {
        enviado: false,
        idMensaje: "",
        proveedor: "resend",
        error: data?.message || data?.error?.message || `Error HTTP ${response.status} en Resend.`,
      };
    }

    return {
      enviado: true,
      idMensaje: data?.id ?? "",
      proveedor: "resend",
    };
  } catch (error) {
    return {
      enviado: false,
      idMensaje: "",
      proveedor: "resend",
      error: error instanceof Error ? error.message : "Error de red al enviar correo.",
    };
  }
}
