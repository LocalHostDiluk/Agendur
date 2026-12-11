export interface WhatsAppNotification {
  telefono: string;
  mensaje: string;
  negocioNombre: string;
  templateName?: string;
  templateParams?: string[];
}

export interface WhatsAppSendResult {
  enviado: boolean;
  idMensaje: string;
  omitido?: boolean;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 10_000;

export function isWhatsAppProviderConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_API_URL?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() &&
      process.env.WHATSAPP_ACCESS_TOKEN?.trim(),
  );
}

/**
 * Servicio de notificaciones WhatsApp vía Meta Cloud API.
 * Sin proveedor configurado retorna `{ enviado: false, idMensaje: "" }` sin logs.
 */
export async function enviarNotificacionWhatsApp(
  payload: WhatsAppNotification,
): Promise<WhatsAppSendResult> {
  const apiUrl = process.env.WHATSAPP_API_URL?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (!apiUrl || !phoneNumberId || !accessToken) {
    return {
      enviado: false,
      idMensaje: "",
      omitido: true,
    };
  }

  const toDigits = payload.telefono.replace(/\D/g, "");
  if (!toDigits) {
    return {
      enviado: false,
      idMensaje: "",
      error: "Número telefónico inválido para WhatsApp.",
    };
  }

  const templateName = payload.templateName?.trim();
  const bodyPayload = templateName
    ? {
        messaging_product: "whatsapp",
        to: toDigits,
        type: "template",
        template: {
          name: templateName,
          language: { code: "es_MX" },
          ...(payload.templateParams?.length
            ? {
                components: [
                  {
                    type: "body",
                    parameters: payload.templateParams.map((text) => ({
                      type: "text",
                      text,
                    })),
                  },
                ],
              }
            : {}),
        },
      }
    : {
        messaging_product: "whatsapp",
        to: toDigits,
        type: "text",
        text: { body: payload.mensaje },
      };

  try {
    const endpoint = `${apiUrl.replace(/\/$/, "")}/${encodeURIComponent(phoneNumberId)}/messages`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = (await response.json().catch(() => null)) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      return {
        enviado: false,
        idMensaje: "",
        error: data?.error?.message || `Error HTTP ${response.status} en WhatsApp.`,
      };
    }

    return {
      enviado: true,
      idMensaje: data?.messages?.[0]?.id ?? "",
    };
  } catch (error) {
    return {
      enviado: false,
      idMensaje: "",
      error: error instanceof Error ? error.message : "Error de red al enviar WhatsApp.",
    };
  }
}
