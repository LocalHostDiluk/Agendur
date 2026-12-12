import { describe, it, expect, beforeAll, spyOn } from "bun:test";
import type Stripe from "stripe";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/payments/stripe-client";
import { aplicarEventoVerificado } from "@/lib/payments/stripe-webhooks";
import { reembolsarCitaCancelada } from "@/lib/payments/anticipo-reembolso";
import { actualizarEstadoCitaNegocio } from "@/lib/backend/reservas/citas-negocio";
import { cancelarReservaPorToken, hashTokenGestionCita } from "@/lib/backend/reservas/gestion-publica";
import { urlPagoPorToken } from "@/lib/backend/reservas/gestion-pago";
import { aplicaAnticipo } from "@/lib/backend/reservas/reserva-con-anticipo";
import { calcularMontoAnticipo, describirReembolsoCancelacion, minutosHastaCita, reembolsoClienteAplica } from "@/lib/utils/anticipo";
import type { NegocioAccess } from "@/lib/auth/negocio-access";

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY ||= "sk_test_dummy";
});

type Fila = Record<string, unknown>;
interface Resultado { data: Fila | null; error: null }
interface Cadena {
  select(...a: unknown[]): Cadena; update(p: Fila): Cadena;
  eq(c: string, v: unknown): Cadena; in(c: string, v: unknown[]): Cadena; is(c: string, v: unknown): Cadena;
  maybeSingle(): Promise<Resultado>; single(): Promise<Resultado>; then(res: (v: Resultado) => void): void;
}

/** Base en memoria: select/update con filtros eq/in/is; las tablas no declaradas devuelven vacío. */
function mockDb(tablas: Record<string, Fila[]>) {
  const client = supabaseAdminModule.getAdminClient() as unknown as Record<string, unknown>;
  const originalFrom = client.from;
  client.from = (tabla: string): Cadena => {
    const filtros: Array<(r: Fila) => boolean> = [];
    let patch: Fila | null = null;
    const primera = async (): Promise<Resultado> => {
      const fila = (tablas[tabla] ?? []).find((r) => filtros.every((f) => f(r)));
      if (patch && fila) Object.assign(fila, patch);
      return { data: fila ? { ...fila } : null, error: null };
    };
    const cadena: Cadena = {
      select: () => cadena,
      update: (p) => ((patch = p), cadena),
      eq: (c, v) => (filtros.push((r) => r[c] === v), cadena),
      in: (c, v) => (filtros.push((r) => v.includes(r[c])), cadena),
      is: (c, v) => (filtros.push((r) => (r[c] ?? null) === v), cadena),
      maybeSingle: primera, single: primera,
      then: (res) => { void primera().then(res); },
    };
    return cadena;
  };
  const adminSpy = spyOn(supabaseAdminModule, "createAdminClient").mockReturnValue(client as never);
  return { restore: () => { client.from = originalFrom; adminSpy.mockRestore(); } };
}

const refundSpy = () => spyOn(getStripeClient().refunds, "create").mockResolvedValue({ id: "re_1" } as never);
const negocios = (): Fila[] => [{ id: "neg-1", stripe_account_id: "acct_1", zona_horaria: "America/Mexico_City", politica_reembolso: "24h" }];
const citaPagada = (extra: Fila = {}): Fila => ({
  id: CITA_UUID, negocio_id: "neg-1", estado: "confirmada", estado_pago: "pagado", stripe_payment_intent_id: "pi_1",
  pago_en_linea_total: false, saldo_cobrado_local_at: null, ...extra,
});
const access = (negocioId = "neg-1"): NegocioAccess => ({ user: { id: "u1" }, negocioId, role: "owner", sucursalId: null, profesionalId: null });
const CITA_UUID = "11111111-1111-4111-8111-111111111111";

describe("Reembolsos — política del cliente", () => {
  it("24h: reembolsa dentro de la ventana y no fuera; sin_reembolso nunca", () => {
    expect(reembolsoClienteAplica("24h", 24 * 60)).toBe(true);
    expect(reembolsoClienteAplica("24h", 24 * 60 - 1)).toBe(false);
    expect(reembolsoClienteAplica("48h", 47 * 60)).toBe(false);
    expect(reembolsoClienteAplica("72h", 73 * 60)).toBe(true);
    expect(reembolsoClienteAplica("sin_reembolso", 10_000)).toBe(false);
    expect(reembolsoClienteAplica("24h", null)).toBe(false);
  });

  it("calcula los minutos restantes en la zona horaria del negocio", () => {
    // 2098-01-02 10:00 en CDMX (UTC-6) = 16:00 UTC; "ahora" = 2098-01-01 12:00 UTC = 06:00 CDMX → 28 h
    expect(minutosHastaCita("2098-01-02", "10:00:00", "America/Mexico_City", new Date("2098-01-01T12:00:00Z"))).toBe(28 * 60);
    expect(minutosHastaCita("2098-01-02", "10:00", "Zona/Invalida")).toBeNull();
  });

  it("el aviso previo a cancelar dice si habrá reembolso", () => {
    const cita = { estado_pago: "pagado", fecha: "2098-01-02", hora_inicio: "10:00:00" };
    expect(describirReembolsoCancelacion(cita, "24h", "America/Mexico_City")).toContain("recibirás el reembolso completo");
    expect(describirReembolsoCancelacion(cita, "sin_reembolso", "America/Mexico_City")).toContain("no recibirás reembolso");
    expect(describirReembolsoCancelacion({ ...cita, fecha: "2000-01-01" }, "24h", "America/Mexico_City")).toContain("ya pasó el plazo");
    expect(describirReembolsoCancelacion({ ...cita, estado_pago: "pendiente" }, "24h", "America/Mexico_City")).toBeNull();
  });

  it("cliente dentro de la ventana: reembolso completo en la cuenta conectada con idempotencia por cita", async () => {
    const cita = citaPagada();
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    const refund = refundSpy();
    try {
      const res = await reembolsarCitaCancelada({ citaId: CITA_UUID, negocioId: "neg-1", motivo: "cliente", politica: "24h", minutosRestantes: 30 * 60 });
      expect(res).toBe("reembolsado");
      expect(refund).toHaveBeenCalledWith({ payment_intent: "pi_1" }, { stripeAccount: "acct_1", idempotencyKey: `reembolso-${CITA_UUID}` });
      expect(cita.estado_pago).toBe("reembolsado");
    } finally { refund.mockRestore(); restore(); }
  });

  it("cliente fuera de la ventana o con sin_reembolso: no se reembolsa", async () => {
    for (const [politica, minutosRestantes] of [["24h", 60], ["sin_reembolso", 99_999]] as const) {
      const cita = citaPagada();
      const { restore } = mockDb({ citas: [cita], negocios: negocios() });
      const refund = refundSpy();
      try {
        expect(await reembolsarCitaCancelada({ citaId: CITA_UUID, negocioId: "neg-1", motivo: "cliente", politica, minutosRestantes })).toBe("sin_reembolso");
        expect(refund).not.toHaveBeenCalled();
        expect(cita.estado_pago).toBe("pagado");
      } finally { refund.mockRestore(); restore(); }
    }
  });

  it("una cita sin pago en línea no genera reembolso", async () => {
    const { restore } = mockDb({ citas: [citaPagada({ estado_pago: "pendiente" })], negocios: negocios() });
    const refund = refundSpy();
    try {
      expect(await reembolsarCitaCancelada({ citaId: CITA_UUID, negocioId: "neg-1", motivo: "negocio" })).toBe("no_aplica");
      expect(refund).not.toHaveBeenCalled();
    } finally { refund.mockRestore(); restore(); }
  });

  it("cancelación pública: la cita se cancela y devuelve aviso si falla el reembolso", async () => {
    const token = "t".repeat(32);
    const cita = citaPagada({
      gestion_token_hash: hashTokenGestionCita(token), sucursal_id: "suc-1", servicio_id: "serv-1", profesional_id: "prof-1",
      fecha: "2098-06-10", hora_inicio: "10:00:00", hora_fin_servicio: "10:30:00", duracion_minutos_snapshot: 30, precio_servicio_snapshot: 300,
    });
    const { restore } = mockDb({
      citas: [cita], negocios: negocios(),
      sucursales: [{ id: "suc-1", negocio_id: "neg-1", zona_horaria: "America/Mexico_City" }],
      servicios: [{ id: "serv-1", nombre: "Corte", duracion_minutos: 30, precio: 300 }], profesionales: [{ id: "prof-1", nombre: "Ana" }],
    });
    const refund = spyOn(getStripeClient().refunds, "create").mockRejectedValue(new Error("stripe caído"));
    try {
      const res = await cancelarReservaPorToken(token);
      expect(cita.estado).toBe("cancelada");
      expect(res.cita.estado).toBe("cancelada");
      expect(res.aviso).toContain("no pudimos procesar el reembolso");
      expect(cita.estado_pago).toBe("pagado");
    } finally { refund.mockRestore(); restore(); }
  });
});

describe("Reembolsos — cancelación desde el panel y no-show", () => {
  it("el negocio cancela una cita pagada: reembolso completo sin importar la política", async () => {
    const cita = citaPagada({ sucursal_id: "suc-1" });
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    const refund = refundSpy();
    try {
      const res = await actualizarEstadoCitaNegocio(access(), { citaId: CITA_UUID, nuevoEstado: "cancelada" });
      expect(res).not.toBeInstanceOf(Response);
      expect(refund).toHaveBeenCalledWith({ payment_intent: "pi_1" }, { stripeAccount: "acct_1", idempotencyKey: `reembolso-${CITA_UUID}` });
      expect(cita).toMatchObject({ estado: "cancelada", estado_pago: "reembolsado" });
    } finally { refund.mockRestore(); restore(); }
  });

  it("si el reembolso falla la cancelación procede y responde con aviso", async () => {
    const cita = citaPagada();
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    const refund = spyOn(getStripeClient().refunds, "create").mockRejectedValue(new Error("stripe caído"));
    try {
      const res = await actualizarEstadoCitaNegocio(access(), { citaId: CITA_UUID, nuevoEstado: "cancelada" });
      expect(res).toMatchObject({ aviso: expect.stringContaining("no se pudo emitir el reembolso") });
      expect(cita).toMatchObject({ estado: "cancelada", estado_pago: "pagado" });
    } finally { refund.mockRestore(); restore(); }
  });

  it("no-show no reembolsa nada", async () => {
    const cita = citaPagada();
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    const refund = refundSpy();
    try {
      await actualizarEstadoCitaNegocio(access(), { citaId: CITA_UUID, nuevoEstado: "no_asistio" });
      expect(refund).not.toHaveBeenCalled();
      expect(cita).toMatchObject({ estado: "no_asistio", estado_pago: "pagado" });
    } finally { refund.mockRestore(); restore(); }
  });
});

describe("Reembolsos — webhook charge.refunded", () => {
  const evento = (charge: Partial<Stripe.Charge>, account: string | undefined = "acct_1") =>
    ({ id: "evt_r", type: "charge.refunded", account, data: { object: { id: "ch_1", payment_intent: "pi_1", refunded: true, ...charge } } }) as unknown as Stripe.Event;
  const stripe = {} as Stripe;

  it("marca la cita como reembolsada por payment_intent (reembolso desde el panel de Stripe)", async () => {
    const cita = citaPagada();
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    try {
      const res = await aplicarEventoVerificado(evento({}), stripe);
      expect(res.handled).toBe(true);
      expect(cita.estado_pago).toBe("reembolsado");
    } finally { restore(); }
  });

  it("ignora reembolsos parciales y cuentas conectadas ajenas", async () => {
    const cita = citaPagada();
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    try {
      expect((await aplicarEventoVerificado(evento({ refunded: false }), stripe)).handled).toBe(false);
      expect((await aplicarEventoVerificado(evento({}, "acct_ajena"), stripe)).handled).toBe(false);
      expect(cita.estado_pago).toBe("pagado");
    } finally { restore(); }
  });
});

describe("Cobrado en local", () => {
  it("fija saldo_cobrado_local_at solo en citas confirmadas/completadas con saldo pendiente", async () => {
    const cita = citaPagada();
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    try {
      const res = await actualizarEstadoCitaNegocio(access(), { citaId: CITA_UUID, saldoCobradoLocal: true });
      expect(res).not.toBeInstanceOf(Response);
      expect(typeof cita.saldo_cobrado_local_at).toBe("string");
      const otra = await actualizarEstadoCitaNegocio(access(), { citaId: CITA_UUID, saldoCobradoLocal: true });
      expect((otra as Response).status).toBe(409);
    } finally { restore(); }
  });

  it("rechaza citas pagadas completas en línea, no confirmadas, o combinadas con cambio de estado", async () => {
    const casos: Fila[] = [{ pago_en_linea_total: true }, { estado: "cancelada" }, { estado: "pendiente_pago" }];
    for (const extra of casos) {
      const cita = citaPagada(extra);
      const { restore } = mockDb({ citas: [cita], negocios: negocios() });
      try {
        const res = await actualizarEstadoCitaNegocio(access(), { citaId: CITA_UUID, saldoCobradoLocal: true });
        expect((res as Response).status).toBe(409);
        expect(cita.saldo_cobrado_local_at).toBeNull();
      } finally { restore(); }
    }
    const { restore } = mockDb({ citas: [citaPagada()], negocios: negocios() });
    try {
      const res = await actualizarEstadoCitaNegocio(access(), { citaId: CITA_UUID, saldoCobradoLocal: true, nuevoEstado: "completada" });
      expect((res as Response).status).toBe(400);
    } finally { restore(); }
  });

  it("no toca citas de otro negocio (filtra por negocio_id)", async () => {
    const cita = citaPagada({ negocio_id: "neg-otro" });
    const { restore } = mockDb({ citas: [cita], negocios: negocios() });
    try {
      const res = await actualizarEstadoCitaNegocio(access("neg-1"), { citaId: CITA_UUID, saldoCobradoLocal: true });
      expect((res as Response).status).toBe(404);
      expect(cita.saldo_cobrado_local_at).toBeNull();
    } finally { restore(); }
  });
});

describe("Monto mínimo de anticipo", () => {
  it("cobra 10 si el anticipo calculado es menor; con total menor a 10 no aplica anticipo", () => {
    expect(calcularMontoAnticipo(50, 10, false)).toBe(10);
    expect(calcularMontoAnticipo(12, 10, false)).toBe(10);
    expect(calcularMontoAnticipo(10, 10, false)).toBe(10);
    expect(calcularMontoAnticipo(500, 30, false)).toBe(150);
    expect(calcularMontoAnticipo(9.99, 50, false)).toBe(0);
    expect(calcularMontoAnticipo(9.99, 50, true)).toBe(0);
  });

  it("aplicaAnticipo exige precio de al menos 10", () => {
    const base = { id: "n", anticipo_habilitado: true, stripe_charges_enabled: true, stripe_account_id: "acct_1" };
    expect(aplicaAnticipo(base, 9.99)).toBe(false);
    expect(aplicaAnticipo(base, 10)).toBe(true);
  });
});

describe("Reanudar pago", () => {
  const token = "r".repeat(32);
  const pendiente = (extra: Fila = {}): Fila => ({
    id: CITA_UUID, negocio_id: "neg-1", gestion_token_hash: hashTokenGestionCita(token), estado: "pendiente_pago", estado_pago: "pendiente",
    anticipo_expira_at: new Date(Date.now() + 20 * 60_000).toISOString(), stripe_checkout_session_id: "cs_1", ...extra,
  });

  it("devuelve la URL de la sesión de Checkout abierta en la cuenta conectada", async () => {
    const { restore } = mockDb({ citas: [pendiente()], negocios: negocios() });
    const retrieve = spyOn(getStripeClient().checkout.sessions, "retrieve").mockResolvedValue({ status: "open", url: "https://checkout.stripe.com/c/pay/cs_1" } as never);
    try {
      expect(await urlPagoPorToken(token)).toBe("https://checkout.stripe.com/c/pay/cs_1");
      expect(retrieve).toHaveBeenCalledWith("cs_1", undefined, { stripeAccount: "acct_1" });
    } finally { retrieve.mockRestore(); restore(); }
  });

  it("rechaza citas vencidas, ya pagadas o con sesión cerrada", async () => {
    const casos: Array<[Fila, string]> = [
      [{ anticipo_expira_at: new Date(Date.now() - 60_000).toISOString() }, "PAYMENT_NOT_PENDING"],
      [{ estado: "confirmada", estado_pago: "pagado" }, "PAYMENT_NOT_PENDING"],
      [{}, "PAYMENT_SESSION_CLOSED"],
    ];
    for (const [extra, code] of casos) {
      const { restore } = mockDb({ citas: [pendiente(extra)], negocios: negocios() });
      const retrieve = spyOn(getStripeClient().checkout.sessions, "retrieve").mockResolvedValue({ status: "expired", url: null } as never);
      try {
        await expect(urlPagoPorToken(token)).rejects.toMatchObject({ code });
      } finally { retrieve.mockRestore(); restore(); }
    }
  });
});
