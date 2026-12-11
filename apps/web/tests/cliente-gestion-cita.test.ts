import { describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { POST as postReserva } from "@/app/api/cliente/reservas/route";
import { GET as getReservaToken, PATCH as patchReservaToken } from "@/app/api/cliente/reservas/[token]/route";
import { consultarCatalogoNegocio } from "@/lib/backend/reservas/catalogo-publico";
import { obtenerDisponibilidad, obtenerProximasFechasDisponibles } from "@/lib/backend/reservas/disponibilidad";
import { getAdminClient } from "@/lib/supabase/admin";

describe("Portal Cliente — Turnstile, Idempotencia, Autogestión por Token y Disponibilidad", () => {
  it("POST /api/cliente/reservas exige Turnstile cuando AGENDUR_ENFORCE_TURNSTILE='true'", async () => {
    const prevEnforce = process.env.AGENDUR_ENFORCE_TURNSTILE;
    const prevSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    const originalFetch = globalThis.fetch;

    try {
      process.env.AGENDUR_ENFORCE_TURNSTILE = "true";
      process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";

      const reqSinToken = new NextRequest("http://localhost:3000/api/cliente/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sucursalId: "11111111-1111-4111-8111-111111111111",
          servicioId: "22222222-2222-4222-8222-222222222222",
          profesionalId: "33333333-3333-4333-8333-333333333333",
          clienteNombre: "Ana",
          clienteApellido: "Gómez",
          clienteEmail: "ana@test.com",
          fecha: "2098-05-10",
          hora: "10:00",
          aceptaPrivacidad: true,
        }),
      });
      const resNoToken = await postReserva(reqSinToken);
      expect(resNoToken.status).toBe(400);
      expect((await resNoToken.json()).code).toBe("TURNSTILE_FAILED");

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })) as unknown as typeof fetch;

      const reqTokenInvalido = new NextRequest("http://localhost:3000/api/cliente/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sucursalId: "11111111-1111-4111-8111-111111111111",
          servicioId: "22222222-2222-4222-8222-222222222222",
          profesionalId: "33333333-3333-4333-8333-333333333333",
          clienteNombre: "Ana",
          clienteApellido: "Gómez",
          clienteEmail: "ana@test.com",
          fecha: "2098-05-10",
          hora: "10:00",
          aceptaPrivacidad: true,
          turnstileToken: "bad-token",
        }),
      });
      const resBadToken = await postReserva(reqTokenInvalido);
      expect(resBadToken.status).toBe(400);
      expect((await resBadToken.json()).code).toBe("TURNSTILE_FAILED");
    } finally {
      globalThis.fetch = originalFetch;
      if (prevEnforce === undefined) delete process.env.AGENDUR_ENFORCE_TURNSTILE;
      else process.env.AGENDUR_ENFORCE_TURNSTILE = prevEnforce;
      if (prevSecret === undefined) delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
      else process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
    }
  });

  it("persiste gestion_token_hash, evita duplicados con idempotencyKey y permite consultar/cancelar por token", async () => {
    const client = getAdminClient();
    const originalFrom = client.from;
    const originalRpc = client.rpc;

    const SUC_ID = "11111111-1111-4111-8111-111111111111";
    const SERV_ID = "22222222-2222-4222-8222-222222222222";
    const PROF_ID = "33333333-3333-4333-8333-333333333333";

    let rpcCount = 0;
    let storedTokenHash: string | null = null;
    let storedIdempotencyKey: string | null = null;
    let currentEstado = "confirmada";

    try {
      (client as unknown as Record<string, unknown>).rpc = async () => {
        rpcCount += 1;
        return {
          data: {
            id: "cita-idem-1",
            negocio_id: "neg-1",
            sucursal_id: SUC_ID,
            servicio_id: SERV_ID,
            profesional_id: PROF_ID,
            cliente_id: "cli-1",
            fecha: "2098-05-10",
            hora_inicio: "10:00:00",
            hora_fin_servicio: "10:30:00",
            hora_fin_buffer: "10:30:00",
            estado: currentEstado,
            duracion_minutos_snapshot: 30,
            precio_servicio_snapshot: 250,
          },
          error: null,
        };
      };

      (client as unknown as Record<string, unknown>).from = (table: string) => {
        const filters: Record<string, unknown> = {};
        let updatePayload: Record<string, unknown> | null = null;
        const query = {
          select: () => query,
          eq: (col: string, val: unknown) => { filters[col] = val; return query; },
          is: () => query,
          in: () => query,
          update: (payload: Record<string, unknown>) => {
            updatePayload = payload;
            return {
              eq: async (_c: string, id: string) => {
                if (table === "citas" && id === "cita-idem-1") {
                  if (typeof updatePayload?.gestion_token_hash === "string") storedTokenHash = updatePayload.gestion_token_hash;
                  if (typeof updatePayload?.idempotency_key === "string") storedIdempotencyKey = updatePayload.idempotency_key;
                }
                return { error: null };
              },
              in: () => ({ eq: async () => ({ error: null }) }),
            };
          },
          then: (resolve: (v: { data: unknown[]; error: null }) => void) => resolve({ data: [], error: null }),
          maybeSingle: async () => {
            if (table === "citas" && filters.idempotency_key) {
              return {
                data: storedIdempotencyKey === filters.idempotency_key
                  ? {
                      id: "cita-idem-1",
                      negocio_id: "neg-1",
                      sucursal_id: SUC_ID,
                      servicio_id: SERV_ID,
                      profesional_id: PROF_ID,
                      fecha: "2098-05-10",
                      hora_inicio: "10:00:00",
                      hora_fin_servicio: "10:30:00",
                      estado: currentEstado,
                      duracion_minutos_snapshot: 30,
                      precio_servicio_snapshot: 250,
                    }
                  : null,
                error: null,
              };
            }
            if (table === "citas" && filters.gestion_token_hash) {
              return {
                data: storedTokenHash && filters.gestion_token_hash === storedTokenHash
                  ? {
                      id: "cita-idem-1",
                      negocio_id: "neg-1",
                      sucursal_id: SUC_ID,
                      servicio_id: SERV_ID,
                      profesional_id: PROF_ID,
                      cliente_id: "cli-1",
                      fecha: "2098-05-10",
                      hora_inicio: "10:00:00",
                      hora_fin_servicio: "10:30:00",
                      estado: currentEstado,
                      duracion_minutos_snapshot: 30,
                      precio_servicio_snapshot: 250,
                      cliente: { nombre: "Sofía", apellido: "Morales" },
                    }
                  : null,
                error: null,
              };
            }
            const map: Record<string, unknown> = {
              sucursales: { id: SUC_ID, negocio_id: "neg-1", nombre: "Sede Centro", direccion: "Calle 1", ciudad: "CDMX", telefono: "", zona_horaria: "UTC", activa: true },
              horarios_sucursal: { hora_apertura: "09:00", hora_cierre: "17:00", es_laborable: true },
              horarios_profesional: { profesional_id: PROF_ID, hora_inicio: "09:00", hora_fin: "17:00", es_laborable: true },
              servicios: { id: SERV_ID, negocio_id: "neg-1", nombre: "Corte", duracion_minutos: 30, buffer_minutos: 0, precio: 250, activo: true },
              profesionales: { id: PROF_ID, sucursal_id: SUC_ID, nombre: "Ana", apellido: "Ruiz", activo: true },
              profesional_servicios: { profesional_id: PROF_ID, servicio_id: SERV_ID },
              suscripciones: { estado: "active", plan_nombre: "starter", current_period_end: "2099-01-01T00:00:00Z" },
              negocios: { id: "neg-1", nombre_comercial: "Salón Test", slug: "salon-test", moneda_principal: "MXN", zona_horaria: "UTC", portal_color_acento: "teal", telefono_cliente_requerido: false, email_cliente_requerido: true, notas_cliente_habilitadas: false, politica_cancelacion: null },
            };
            return { data: map[table] ?? null, error: null };
          },
          single: async () => {
            const map: Record<string, unknown> = {
              sucursales: { id: SUC_ID, negocio_id: "neg-1", activa: true, nombre: "Sede Centro", zona_horaria: "UTC" },
              negocios: { telefono_cliente_requerido: false, email_cliente_requerido: true, notas_cliente_habilitadas: false, politica_cancelacion: null, zona_horaria: "UTC" },
              servicios: { id: SERV_ID, negocio_id: "neg-1", duracion_minutos: 30, buffer_minutos: 0, precio: 250, activo: true, nombre: "Corte" },
              profesionales: { id: PROF_ID, sucursal_id: SUC_ID, activo: true, nombre: "Ana" },
            };
            return { data: map[table] ?? null, error: null };
          },
        };
        if (table === "citas") {
          const baseUpdate = query.update;
          query.update = (payload: Record<string, unknown>) => {
            const chain = baseUpdate(payload);
            return {
              ...chain,
              eq: (col: string, val: unknown) => {
                if (col === "id" && val === "cita-idem-1") {
                  if (payload.estado === "cancelada") currentEstado = "cancelada";
                  if (typeof payload.gestion_token_hash === "string") storedTokenHash = payload.gestion_token_hash;
                  if (typeof payload.idempotency_key === "string") storedIdempotencyKey = payload.idempotency_key;
                }
                return {
                  in: async () => ({ error: null }),
                  then: (resolve: (v: { error: null }) => void) => resolve({ error: null }),
                };
              },
            } as unknown as ReturnType<typeof baseUpdate>;
          };
        }
        return query;
      };

      const body = {
        sucursalId: SUC_ID,
        servicioId: SERV_ID,
        profesionalId: PROF_ID,
        clienteNombre: "Sofía",
        clienteApellido: "Morales",
        clienteEmail: "sofia@test.com",
        fecha: "2098-05-10",
        hora: "10:00",
        aceptaPrivacidad: true,
        idempotencyKey: "idem-key-123456",
      };

      const first = await postReserva(new NextRequest("http://localhost:3000/api/cliente/reservas", {
        method: "POST", body: JSON.stringify(body),
      }));
      expect(first.status).toBe(201);
      const firstJson = await first.json();
      const token = firstJson.cita.gestion_token as string;
      expect(token).toBeTruthy();
      expect(rpcCount).toBe(1);

      // Reintento con misma idempotencyKey no duplica RPC
      const retry = await postReserva(new NextRequest("http://localhost:3000/api/cliente/reservas", {
        method: "POST", body: JSON.stringify(body),
      }));
      expect(retry.status).toBe(201);
      expect(rpcCount).toBe(1);
      const retryToken = (await retry.json()).cita.gestion_token as string;

      // Consulta GET con token válido
      const getRes = await getReservaToken(
        new NextRequest(`http://localhost:3000/api/cliente/reservas/${retryToken}?slug=salon-test`),
        { params: Promise.resolve({ token: retryToken }) },
      );
      expect(getRes.status).toBe(200);
      const getJson = await getRes.json();
      expect(getJson.data.cita.estado).toBe("confirmada");
      expect(getJson.data.cita.notas_internas).toBeUndefined();

      // Cancelación PATCH con token válido
      const patchRes = await patchReservaToken(
        new NextRequest(`http://localhost:3000/api/cliente/reservas/${retryToken}`, {
          method: "PATCH", body: JSON.stringify({ accion: "cancelar" }),
        }),
        { params: Promise.resolve({ token: retryToken }) },
      );
      expect(patchRes.status).toBe(200);
      expect((await patchRes.json()).data.cita.estado).toBe("cancelada");
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
      (client as unknown as Record<string, unknown>).rpc = originalRpc;
    }
  });

  it("consultarCatalogoNegocio expone reservasHabilitadas=false ante suscripción vencida y horarios semanales", async () => {
    const client = getAdminClient();
    const originalFrom = client.from;
    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        const q = {
          select: () => q,
          eq: () => q,
          is: () => q,
          in: () => q,
          gte: () => q,
          order: async () => ({
            data: table === "sucursales"
              ? [{ id: "suc-1", nombre: "Centro", direccion: "Calle 1", ciudad: "CDMX", telefono: "", zona_horaria: "UTC", activa: true }]
              : table === "servicios"
                ? [{ id: "srv-1", nombre: "Corte", descripcion: null, duracion_minutos: 30, precio: 200, activo: true }]
                : [],
            error: null,
          }),
          maybeSingle: async () => {
            if (table === "negocios") {
              return { data: { id: "neg-1", nombre_comercial: "Salon", slug: "salon", moneda_principal: "MXN", zona_horaria: "UTC", portal_color_acento: "navy" }, error: null };
            }
            if (table === "suscripciones") {
              return { data: { estado: "canceled", current_period_end: "2020-01-01T00:00:00Z" }, error: null };
            }
            return { data: null, error: null };
          },
          then: (resolve: (v: { data: unknown[]; error: null }) => void) => {
            if (table === "horarios_sucursal") {
              resolve({ data: [{ sucursal_id: "suc-1", dia_semana: 1, es_laborable: true }], error: null });
              return;
            }
            resolve({ data: [], error: null });
          },
        };
        return q;
      };

      const res = await consultarCatalogoNegocio("salon");
      expect(res?.reservasHabilitadas).toBe(false);
      expect(res?.diasLaborablesPorSucursal).toEqual({ "suc-1": [1] });
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });

  it("no ofrece horarios huérfanos sin profesional asignado y sugiere próximas fechas con disponibilidad real", async () => {
    const client = getAdminClient();
    const originalFrom = client.from;
    let hasAssignedProfessional = false;
    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        let eqFecha = "";
        const q = {
          select: () => q,
          eq: (col: string, val: unknown) => { if (col === "fecha") eqFecha = String(val); return q; },
          is: () => q,
          in: () => q,
          maybeSingle: async () => {
            if (table === "sucursales") return { data: { id: "suc-1", activa: true }, error: null };
            if (table === "servicios") return { data: { id: "srv-1", duracion_minutos: 30, buffer_minutos: 0, activo: true }, error: null };
            if (table === "horarios_sucursal") return { data: { hora_apertura: "09:00", hora_cierre: "11:00", es_laborable: true }, error: null };
            if (table === "horarios_profesional") return { data: { hora_inicio: "09:00", hora_fin: "11:00", es_laborable: true }, error: null };
            return { data: null, error: null };
          },
          then: (resolve: (v: { data: unknown[]; error: null }) => void) => {
            if (table === "profesional_servicios") {
              resolve({ data: hasAssignedProfessional ? [{ profesional_id: "prof-1" }] : [], error: null });
              return;
            }
            if (table === "excepciones_horario_sucursal" && eqFecha === "2098-05-11") {
              resolve({ data: [{ cerrado: true }], error: null });
              return;
            }
            resolve({ data: [], error: null });
          },
        };
        return q;
      };

      expect(await obtenerDisponibilidad({
        sucursalId: "suc-1", servicioId: "srv-1", fecha: "2098-05-10",
      })).toEqual([]);

      hasAssignedProfessional = true;
      const sugeridas = await obtenerProximasFechasDisponibles({
        sucursalId: "suc-1", servicioId: "srv-1", fecha: "2098-05-10",
      }, 4, 2);
      expect(sugeridas).toEqual(["2098-05-12", "2098-05-13"]);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });
});
