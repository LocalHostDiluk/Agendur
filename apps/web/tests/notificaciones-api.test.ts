import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as negocioAccessModule from "@/lib/auth/negocio-access";
import { NegocioAccessError, type NegocioAccess } from "@/lib/auth/negocio-access";
import * as guardsModule from "@/lib/payments/guards";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import {
  decryptManageToken,
  encryptManageToken,
} from "@/lib/backend/notificaciones/token-crypto";
import { enviarNotificacionEmail, isEmailProviderConfigured } from "@/lib/backend/notificaciones/email-service";
import { enviarNotificacionWhatsApp, isWhatsAppProviderConfigured } from "@/lib/backend/notificaciones/whatsapp-service";
import { enviarNotificacionSms, isSmsProviderConfigured } from "@/lib/backend/notificaciones/sms-service";
import {
  construirEnlaceGestionCita,
  cancelarYNotificarCita,
  programarNotificacionesCitaCreada,
  zonedDateTimeToUtc,
} from "@/lib/backend/notificaciones/programar-notificaciones";
import { maskDestinatario } from "@/lib/backend/notificaciones/configuracion-notificaciones";
import { escapeHtml, renderPlantillaNotificacion } from "@/lib/utils/notificaciones-plantillas";
import { GET as getNotifHandler, PUT as putNotifHandler } from "@/app/api/negocio/notificaciones/route";
import { POST as postPruebaHandler } from "@/app/api/negocio/notificaciones/prueba/route";
import { GET as getHistorialHandler } from "@/app/api/negocio/notificaciones/historial/route";

const TEST_ENC_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const ownerAccess: NegocioAccess = {
  user: { id: "user-1", email: "owner@negocio.com" },
  negocioId: "neg-1",
  role: "owner",
  sucursalId: null,
  profesionalId: null,
};

function makeSub() {
  return {
    id: "sub-1",
    negocio_id: "neg-1",
    plan_nombre: "pro",
    intervalo: "mensual" as const,
    limite_sucursales: 3,
    limite_profesionales: 10,
    estado: "active" as const,
    pasarela: "stripe",
    current_period_start: new Date().toISOString(),
    current_period_end: new Date(Date.now() + 86_400_000).toISOString(),
    cancel_at_period_end: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

describe("Notificaciones y Recordatorios — Cifrado, Plantillas, Programación y API", () => {
  const restorers: Array<() => void> = [];
  const envBackup = new Map<string, string | undefined>();
  const originalFetch = globalThis.fetch;

  function setEnvTemp(key: string, val: string | undefined) {
    if (!envBackup.has(key)) envBackup.set(key, process.env[key]);
    if (val === undefined) delete process.env[key];
    else process.env[key] = val;
  }

  afterEach(() => {
    while (restorers.length > 0) restorers.pop()?.();
    for (const [k, v] of envBackup.entries()) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    envBackup.clear();
    globalThis.fetch = originalFetch;
  });

  describe("token-crypto AES-256-GCM y compatibilidad WebCrypto", () => {
    it("cifra y descifra tokens opacos y es compatible con crypto.subtle (Edge Function)", async () => {
      setEnvTemp("NOTIFICATIONS_TOKEN_ENCRYPTION_KEY", TEST_ENC_KEY);
      const token = "AbCdEf1234567890_manage_token";
      const enc1 = encryptManageToken(token);
      const enc2 = encryptManageToken(token);

      expect(enc1).toBeTruthy();
      expect(enc2).toBeTruthy();
      expect(enc1).not.toBe(enc2);
      expect(enc1!.split(":")).toHaveLength(3);
      expect(decryptManageToken(enc1!)).toBe(token);

      // Verificación cruzada con WebCrypto (misma lógica de supabase/functions/procesar-recordatorios/index.ts)
      const [ivHex, tagHex, cipherHex] = enc1!.split(":");
      const toBytes = (hex: string) =>
        Uint8Array.from(hex.match(/.{2}/g)!.map((b) => Number.parseInt(b, 16)));
      const keyBytes = toBytes(TEST_ENC_KEY);
      const iv = toBytes(ivHex);
      const tag = toBytes(tagHex);
      const cipher = toBytes(cipherHex);
      const combined = new Uint8Array(cipher.length + tag.length);
      combined.set(cipher, 0);
      combined.set(tag, cipher.length);
      const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["decrypt"]);
      const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, cryptoKey, combined);
      expect(new TextDecoder().decode(plainBuf)).toBe(token);
    });

    it("retorna null si falta la clave, es inválida o el ciphertext fue alterado", () => {
      setEnvTemp("NOTIFICATIONS_TOKEN_ENCRYPTION_KEY", TEST_ENC_KEY);
      const enc = encryptManageToken("mi-token-secreto")!;
      const tampered = `${enc.slice(0, -2)}${enc.endsWith("aa") ? "bb" : "aa"}`;
      expect(decryptManageToken(tampered)).toBeNull();
      expect(decryptManageToken("formato-invalido")).toBeNull();

      setEnvTemp("NOTIFICATIONS_TOKEN_ENCRYPTION_KEY", "short");
      expect(encryptManageToken("mi-token")).toBeNull();
      expect(decryptManageToken(enc)).toBeNull();

      setEnvTemp("NOTIFICATIONS_TOKEN_ENCRYPTION_KEY", undefined);
      expect(encryptManageToken("mi-token")).toBeNull();
    });
  });

  describe("Plantillas, escapeHtml y servicios de envío", () => {
    it("renderiza todas las variables dinámicas y escapa HTML peligroso", () => {
      const rendered = renderPlantillaNotificacion(
        "Hola {cliente}, {servicio} el {fecha} {hora} con {profesional} en {sucursal} ({negocio}): {enlace_gestion}",
        {
          cliente: "Ana <script>alert(1)</script>",
          servicio: "Corte & Color",
          fecha: "15 May 2026",
          hora: "14:30",
          profesional: "Luis",
          sucursal: "Centro",
          negocio: "Salon 'Pro'",
          enlaceGestion: "https://agendur.app/reserva/salon/cita/tok",
        },
      );
      expect(rendered).toContain("Ana <script>alert(1)</script>");
      expect(rendered).toContain("https://agendur.app/reserva/salon/cita/tok");

      const escaped = escapeHtml(rendered);
      expect(escaped).not.toContain("<script>");
      expect(escaped).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(escaped).toContain("Corte &amp; Color");
      expect(escaped).toContain("Salon &#39;Pro&#39;");
    });

    it("envía correo vía Resend con HTML escapado y remitente configurado", async () => {
      setEnvTemp("RESEND_API_KEY", "re_test_123");
      setEnvTemp("NOTIFICATIONS_FROM_EMAIL", "hola@agendur.app");
      expect(isEmailProviderConfigured()).toBe(true);

      let capturedBody: Record<string, unknown> | null = null;
      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
      }) as unknown as typeof fetch;

      const res = await enviarNotificacionEmail({
        to: "cliente@ejemplo.com",
        subject: "Recordatorio",
        text: "Hola <img src=x onerror=alert(1)>",
        remitenteNombre: "Mi Negocio <spam>",
        replyTo: "contacto@minegocio.com",
      });

      expect(res).toEqual({ enviado: true, idMensaje: "email_123", proveedor: "resend" });
      expect(capturedBody).not.toBeNull();
      expect(capturedBody!.from).toBe("Mi Negocio spam <hola@agendur.app>");
      expect(capturedBody!.reply_to).toBe("contacto@minegocio.com");
      expect(String(capturedBody!.html)).not.toContain("<img");
      expect(String(capturedBody!.html)).toContain("&lt;img src=x onerror=alert(1)&gt;");
    });

    it("extrae el correo limpio si NOTIFICATIONS_FROM_EMAIL incluye nombre con <>", async () => {
      setEnvTemp("RESEND_API_KEY", "re_test_123");
      setEnvTemp("NOTIFICATIONS_FROM_EMAIL", "Agendur <datesync@datesync.me>");

      let capturedFrom = "";
      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        capturedFrom = String(body.from ?? "");
        return new Response(JSON.stringify({ id: "email_456" }), { status: 200 });
      }) as unknown as typeof fetch;

      const res = await enviarNotificacionEmail({
        to: "cliente@ejemplo.com",
        subject: "Recordatorio",
        text: "Hola",
        remitenteNombre: "Mi Negocio",
      });

      expect(res.enviado).toBe(true);
      expect(capturedFrom).toBe("Mi Negocio <datesync@datesync.me>");
    });

    it("envía WhatsApp Cloud API (template/texto) y Twilio SMS cuando están configurados", async () => {
      setEnvTemp("WHATSAPP_API_URL", "https://graph.facebook.com/v21.0");
      setEnvTemp("WHATSAPP_PHONE_NUMBER_ID", "123456");
      setEnvTemp("WHATSAPP_ACCESS_TOKEN", "wa_token");
      setEnvTemp("TWILIO_ACCOUNT_SID", "AC123");
      setEnvTemp("TWILIO_AUTH_TOKEN", "tw_auth");
      setEnvTemp("TWILIO_FROM_NUMBER", "+15550001111");
      expect(isWhatsAppProviderConfigured()).toBe(true);
      expect(isSmsProviderConfigured()).toBe(true);

      const calls: Array<{ url: string; body: string }> = [];
      globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(url), body: String(init?.body) });
        if (String(url).includes("twilio.com")) {
          return new Response(JSON.stringify({ sid: "SM_999" }), { status: 201 });
        }
        return new Response(JSON.stringify({ messages: [{ id: "wamid.123" }] }), { status: 200 });
      }) as unknown as typeof fetch;

      const waRes = await enviarNotificacionWhatsApp({
        telefono: "+525512345678",
        mensaje: "Hola",
        negocioNombre: "Salon",
        templateName: "recordatorio_cita",
        templateParams: ["Ana", "Corte"],
      });
      expect(waRes).toEqual({ enviado: true, idMensaje: "wamid.123" });
      expect(JSON.parse(calls[0].body).type).toBe("template");

      const smsRes = await enviarNotificacionSms({ telefono: "+525512345678", mensaje: "Recordatorio" });
      expect(smsRes).toEqual({ enviado: true, idMensaje: "SM_999", proveedor: "twilio" });
      expect(calls[1].body).toContain("To=%2B525512345678");
    });
  });

  describe("programarNotificacionesCitaCreada, cancelarYNotificarCita y zonas horarias", () => {
    it("convierte fechas locales IANA a UTC exacto incluyendo horario estándar y DST", () => {
      const cdmx = zonedDateTimeToUtc("2098-05-10", "10:00", "America/Mexico_City");
      expect(cdmx?.toISOString()).toBe("2098-05-10T16:00:00.000Z");

      // 2026-11-01 en Nueva York ocurre transición EDT (-4h) -> EST (-5h) a las 02:00
      const nyDst = zonedDateTimeToUtc("2026-11-01", "05:00", "America/New_York");
      expect(nyDst?.toISOString()).toBe("2026-11-01T10:00:00.000Z");
    });

    it("programa confirmación y recordatorios idempotentes y reconstruye enlace cifrado", async () => {
      setEnvTemp("NOTIFICATIONS_TOKEN_ENCRYPTION_KEY", TEST_ENC_KEY);
      setEnvTemp("NEXT_PUBLIC_APP_URL", "https://agendur.app");

      const insertedRows: Array<Record<string, unknown>> = [];
      const mockClient = {
        from: (table: string) => {
          if (table === "notificaciones_configuracion") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      activo: true,
                      canal_email_activo: true,
                      canal_whatsapp_activo: true,
                      canal_sms_activo: false,
                      recordatorio_horas_antes: 24,
                      segundo_recordatorio_horas_antes: 2,
                      enviar_confirmacion: true,
                      enviar_recordatorio: true,
                      enviar_cancelacion: true,
                    },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "notificaciones_envios") {
            return {
              select: () => ({
                eq: () => ({
                  eq: async () => ({
                    data: insertedRows.map((r) => ({ evento: r.evento, canal: r.canal })),
                    error: null,
                  }),
                }),
              }),
              insert: async (rows: Array<Record<string, unknown>> | Record<string, unknown>) => {
                const list = Array.isArray(rows) ? rows : [rows];
                insertedRows.push(...list);
                return { error: null };
              },
            };
          }
          return {};
        },
      } as unknown as typeof supabaseAdminModule.adminClient;

      const res1 = await programarNotificacionesCitaCreada(
        {
          citaId: "cita-1",
          negocioId: "neg-1",
          clienteId: "cli-1",
          fecha: "2098-05-10",
          horaInicio: "10:00",
          zonaHoraria: "America/Mexico_City",
          clienteEmail: "Ana@Test.com",
          clienteTelefono: "+525512345678",
          gestionToken: "token_opaco_1234567890123456",
        },
        mockClient,
      );

      // 3 eventos (confirmación, primario -24h, secundario -2h) x 2 canales (email, whatsapp) = 6
      expect(res1.programadas).toBe(6);
      expect(insertedRows).toHaveLength(6);

      const primaryEmail = insertedRows.find((r) => r.evento === "recordatorio_primario" && r.canal === "email");
      const secondaryWa = insertedRows.find((r) => r.evento === "recordatorio_secundario" && r.canal === "whatsapp");
      expect(primaryEmail?.programado_para).toBe("2098-05-09T16:00:00.000Z");
      expect(secondaryWa?.programado_para).toBe("2098-05-10T14:00:00.000Z");
      expect(primaryEmail?.destinatario).toBe("ana@test.com");
      expect(
        construirEnlaceGestionCita("salon-x", String(primaryEmail?.gestion_token_cifrado)),
      ).toBe("https://agendur.app/reserva/salon-x/cita/token_opaco_1234567890123456");

      // Segunda llamada es idempotente (no duplica filas)
      const res2 = await programarNotificacionesCitaCreada(
        {
          citaId: "cita-1",
          negocioId: "neg-1",
          fecha: "2098-05-10",
          horaInicio: "10:00",
          zonaHoraria: "America/Mexico_City",
          clienteEmail: "Ana@Test.com",
          clienteTelefono: "+525512345678",
        },
        mockClient,
      );
      expect(res2.programadas).toBe(0);
      expect(insertedRows).toHaveLength(6);
    });

    it("cancelarYNotificarCita cancela envíos pendientes y encola aviso de cancelación", async () => {
      setEnvTemp("NOTIFICATIONS_TOKEN_ENCRYPTION_KEY", TEST_ENC_KEY);
      const encrypted = encryptManageToken("tok_cancel_1234567890123456");
      const updates: Array<{ payload: Record<string, unknown>; filters: Array<[string, unknown]> }> = [];
      const inserted: Array<Record<string, unknown>> = [];

      const mockClient = {
        from: (table: string) => {
          if (table === "notificaciones_envios") {
            return {
              update: (payload: Record<string, unknown>) => {
                const filters: Array<[string, unknown]> = [];
                const chain = {
                  eq: (c: string, v: unknown) => { filters.push([c, v]); return chain; },
                  in: (c: string, v: unknown) => {
                    filters.push([c, v]);
                    if (c === "evento") updates.push({ payload, filters });
                    return chain;
                  },
                };
                return chain;
              },
              select: () => ({
                eq: () => ({
                  eq: async () => ({ data: [{ gestion_token_cifrado: encrypted }], error: null }),
                }),
              }),
              insert: async (rows: Array<Record<string, unknown>>) => {
                inserted.push(...rows);
                return { error: null };
              },
            };
          }
          if (table === "notificaciones_configuracion") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      activo: true,
                      canal_email_activo: true,
                      canal_whatsapp_activo: false,
                      canal_sms_activo: false,
                      recordatorio_horas_antes: 24,
                      segundo_recordatorio_horas_antes: null,
                      enviar_confirmacion: true,
                      enviar_recordatorio: true,
                      enviar_cancelacion: true,
                    },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "citas") {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({
                      data: {
                        id: "cita-1",
                        cliente_id: "cli-1",
                        cliente: { email: "cliente@test.com", telefono: null },
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }
          return {};
        },
      } as unknown as typeof supabaseAdminModule.adminClient;

      const res = await cancelarYNotificarCita("neg-1", "cita-1", mockClient);
      expect(res.programadas).toBe(1);
      expect(updates).toHaveLength(1);
      expect(updates[0].payload.estado).toBe("cancelado");
      expect(inserted).toHaveLength(1);
      expect(inserted[0]).toMatchObject({
        evento: "cancelacion",
        canal: "email",
        destinatario: "cliente@test.com",
        gestion_token_cifrado: encrypted,
      });
    });
  });

  describe("Rutas HTTP /api/negocio/notificaciones/*", () => {
    it("GET y PUT protegen sesión/rol (401/403), validan reglas (400/402) y persisten configuración (200)", async () => {
      const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockRejectedValueOnce(
        new NegocioAccessError(401, "AUTH_REQUIRED", "No autorizado."),
      );
      restorers.push(() => accessSpy.mockRestore());

      const res401 = await getNotifHandler();
      expect(res401.status).toBe(401);

      accessSpy.mockRejectedValueOnce(
        new NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "Sin permisos."),
      );
      const res403 = await putNotifHandler(
        new NextRequest("http://localhost:3000/api/negocio/notificaciones", {
          method: "PUT",
          body: JSON.stringify({ activo: true }),
        }),
      );
      expect(res403.status).toBe(403);

      accessSpy.mockResolvedValue(ownerAccess);
      const subSpy = spyOn(guardsModule, "assertActiveSubscription").mockRejectedValueOnce(
        new guardsModule.SubscriptionExpiredError(),
      );
      restorers.push(() => subSpy.mockRestore());

      const res402 = await putNotifHandler(
        new NextRequest("http://localhost:3000/api/negocio/notificaciones", {
          method: "PUT",
          body: JSON.stringify({ activo: true }),
        }),
      );
      expect(res402.status).toBe(402);
      expect((await res402.json()).code).toBe("SUBSCRIPTION_EXPIRED");

      subSpy.mockResolvedValue(makeSub());

      let savedPayload: Record<string, unknown> | null = null;
      const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: savedPayload, error: null }),
            }),
          }),
          upsert: (row: Record<string, unknown>) => {
            savedPayload = row;
            return {
              select: () => ({
                single: async () => ({ data: row, error: null }),
              }),
            };
          },
        }),
      } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>);
      restorers.push(() => adminSpy.mockRestore());

      // Validaciones 400
      for (const badBody of [
        { recordatorioHorasAntes: 5 },
        { recordatorioHorasAntes: 12, segundoRecordatorioHorasAntes: 12 },
        { replyToEmail: "correo-invalido" },
        { remitenteNombre: "a".repeat(81) },
        { plantillas: { recordatorio: { sms: "x".repeat(321) } } },
      ]) {
        const resBad = await putNotifHandler(
          new NextRequest("http://localhost:3000/api/negocio/notificaciones", {
            method: "PUT",
            body: JSON.stringify(badBody),
          }),
        );
        expect(resBad.status).toBe(400);
        expect((await resBad.json()).code).toBe("INVALID_NOTIFICATION_CONFIG");
      }

      // PUT válido + GET posterior
      const resPut = await putNotifHandler(
        new NextRequest("http://localhost:3000/api/negocio/notificaciones", {
          method: "PUT",
          body: JSON.stringify({
            activo: true,
            canalEmailActivo: true,
            canalWhatsappActivo: true,
            canalSmsActivo: false,
            recordatorioHorasAntes: 24,
            segundoRecordatorioHorasAntes: 2,
            remitenteNombre: "Studio Elite",
            replyToEmail: "hola@studioelite.mx",
          }),
        }),
      );
      expect(resPut.status).toBe(200);
      const putJson = await resPut.json();
      expect(putJson.configuracion.activo).toBe(true);
      expect(putJson.configuracion.segundoRecordatorioHorasAntes).toBe(2);
      expect(putJson.configuracion.remitenteNombre).toBe("Studio Elite");

      const resGet = await getNotifHandler();
      expect(resGet.status).toBe(200);
      expect((await resGet.json()).configuracion.replyToEmail).toBe("hola@studioelite.mx");
    });

    it("POST /api/negocio/notificaciones/prueba valida, envía, registra historial y aplica rate limit 5/15min", async () => {
      setEnvTemp("RESEND_API_KEY", "re_test_key");
      setEnvTemp("AGENDUR_ENFORCE_RATE_LIMIT", "true");

      const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue({
        ...ownerAccess,
        negocioId: "neg-rate-limit-test",
      });
      const subSpy = spyOn(guardsModule, "assertActiveSubscription").mockResolvedValue(makeSub());
      restorers.push(() => accessSpy.mockRestore(), () => subSpy.mockRestore());

      const enviosRegistrados: Array<Record<string, unknown>> = [];
      const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
        from: (table: string) => {
          if (table === "negocios") {
            return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { nombre_comercial: "Salon Pro", slug: "salon-pro" }, error: null }) }) }) };
          }
          if (table === "notificaciones_configuracion") {
            return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
          }
          if (table === "sucursales") {
            return { select: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ maybeSingle: async () => ({ data: { nombre: "Sucursal Norte" }, error: null }) }) }) }) }) };
          }
          if (table === "notificaciones_envios") {
            return {
              insert: async (row: Record<string, unknown>) => {
                enviosRegistrados.push(row);
                return { error: null };
              },
            };
          }
          return {};
        },
      } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>);
      restorers.push(() => adminSpy.mockRestore());

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ id: "re_msg_1" }), { status: 200 })) as unknown as typeof fetch;

      // 5 envíos permitidos (el primero con `destino`, el campo que manda el panel)
      for (let i = 0; i < 5; i += 1) {
        const destinoField = i === 0 ? "destino" : "destinatario";
        const res = await postPruebaHandler(
          new NextRequest("http://localhost:3000/api/negocio/notificaciones/prueba", {
            method: "POST",
            body: JSON.stringify({ canal: "email", [destinoField]: "cliente@ejemplo.com" }),
          }),
        );
        expect(res.status).toBe(200);
        expect((await res.json()).enviado).toBe(true);
      }
      expect(enviosRegistrados).toHaveLength(5);
      expect(enviosRegistrados[0].evento).toBe("prueba");
      expect(enviosRegistrados[0].estado).toBe("enviado");

      // 6to intento bloqueado con 429 RATE_LIMITED
      const blocked = await postPruebaHandler(
        new NextRequest("http://localhost:3000/api/negocio/notificaciones/prueba", {
          method: "POST",
          body: JSON.stringify({ canal: "email", destinatario: "cliente@ejemplo.com" }),
        }),
      );
      expect(blocked.status).toBe(429);
      expect((await blocked.json()).code).toBe("RATE_LIMITED");
      expect(blocked.headers.get("Retry-After")).toBeTruthy();
    });

    it("GET /api/negocio/notificaciones/historial enmascara email y teléfono", async () => {
      const accessSpy = spyOn(negocioAccessModule, "requireNegocioAccess").mockResolvedValue(ownerAccess);
      const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: "env-1",
                      cita_id: "cita-1",
                      evento: "recordatorio_primario",
                      canal: "email",
                      destinatario: "maria.gonzalez@ejemplo.com",
                      programado_para: "2098-05-09T16:00:00Z",
                      estado: "enviado",
                      intentos: 1,
                      enviado_at: "2098-05-09T16:00:02Z",
                      ultimo_error: null,
                      created_at: "2098-05-01T10:00:00Z",
                    },
                    {
                      id: "env-2",
                      cita_id: "cita-1",
                      evento: "confirmacion",
                      canal: "whatsapp",
                      destinatario: "+525512345678",
                      programado_para: "2098-05-01T10:00:00Z",
                      estado: "enviado",
                      intentos: 1,
                      enviado_at: "2098-05-01T10:00:01Z",
                      ultimo_error: null,
                      created_at: "2098-05-01T10:00:00Z",
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        }),
      } as unknown as ReturnType<typeof supabaseAdminModule.createAdminClient>);
      restorers.push(() => accessSpy.mockRestore(), () => adminSpy.mockRestore());

      const res = await getHistorialHandler();
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.envios).toHaveLength(2);
      expect(json.envios[0].destinatario).toBe("ma***@ejemplo.com");
      expect(json.envios[1].destinatario).toBe("+52***5678");
      expect(maskDestinatario("a@b.mx", "email")).toBe("a***@b.mx");
    });
  });
});
