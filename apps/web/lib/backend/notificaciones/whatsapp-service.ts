export interface WhatsAppNotification {
  telefono: string;
  mensaje: string;
  negocioNombre: string;
}

/**
 * Servicio de notificaciones WhatsApp.
 * Sin proveedor externo configurado en el MVP: no emite logs en consola ni
 * simula entregas exitosas.
 */
export async function enviarNotificacionWhatsApp(
  payload: WhatsAppNotification,
): Promise<{ enviado: boolean; idMensaje: string }> {
  void payload;
  if (!process.env.WHATSAPP_API_URL || !process.env.WHATSAPP_ACCESS_TOKEN) {
    return {
      enviado: false,
      idMensaje: "",
    };
  }
  return {
    enviado: false,
    idMensaje: "",
  };
}
