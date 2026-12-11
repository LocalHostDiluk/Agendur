export interface SmsNotification {
  telefono: string;
  mensaje: string;
}

export interface SmsSendResult {
  enviado: boolean;
  idMensaje: string;
  proveedor: "twilio";
  omitido?: boolean;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 10_000;

export function isSmsProviderConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      (process.env.TWILIO_MESSAGING_SERVICE_SID?.trim() || process.env.TWILIO_FROM_NUMBER?.trim()),
  );
}

/**
 * Envía un SMS transaccional vía Twilio Messages API.
 * Nunca registra teléfonos, mensajes ni credenciales en consola.
 */
export async function enviarNotificacionSms(
  payload: SmsNotification,
): Promise<SmsSendResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID?.trim();
  const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim();

  if (!accountSid || !authToken || (!messagingServiceSid && !fromNumber)) {
    return {
      enviado: false,
      idMensaje: "",
      proveedor: "twilio",
      omitido: true,
      error: "Falta configurar las credenciales de Twilio SMS en el servidor.",
    };
  }

  const form = new URLSearchParams({
    To: payload.telefono.trim(),
    Body: payload.mensaje,
  });
  if (messagingServiceSid) form.set("MessagingServiceSid", messagingServiceSid);
  else if (fromNumber) form.set("From", fromNumber);

  try {
    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = (await response.json().catch(() => null)) as {
      sid?: string;
      message?: string;
    } | null;

    if (!response.ok) {
      return {
        enviado: false,
        idMensaje: "",
        proveedor: "twilio",
        error: data?.message || `Error HTTP ${response.status} en Twilio SMS.`,
      };
    }

    return {
      enviado: true,
      idMensaje: data?.sid ?? "",
      proveedor: "twilio",
    };
  } catch (error) {
    return {
      enviado: false,
      idMensaje: "",
      proveedor: "twilio",
      error: error instanceof Error ? error.message : "Error de red al enviar SMS.",
    };
  }
}
