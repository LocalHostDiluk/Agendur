import { describe, it, expect } from "bun:test";
import type Stripe from "stripe";
import * as supabaseAdminModule from "@/lib/supabase/admin";
import { aplicarLimitesPlan } from "@/lib/payments/aplicar-limites-plan";
import { aplicarEventoVerificado } from "@/lib/payments/stripe-webhooks";
import { ManualGatewayAdapter } from "@/lib/payments/manual-adapter";
import { actualizarProfesional } from "@/lib/backend/profesionales/actualizar-profesional";
import { actualizarSucursal } from "@/lib/backend/sucursales/servicio";
import type { NegocioAccess } from "@/lib/auth/negocio-access";

type Tabla = { rows?: unknown[]; single?: unknown; count?: number };
type Cliente = Record<string, unknown>;

/** Cliente admin falso: builder encadenable que registra updates/upserts y las llamadas rpc. */
function mockAdmin(tablas: Record<string, Tabla>, rpcError: string | null = null) {
  const client = supabaseAdminModule.getAdminClient() as unknown as Cliente;
  const original = { from: client.from, rpc: client.rpc };
  const writes: { table: string; payload: Record<string, unknown> }[] = [];
  const rpcCalls: { name: string; args: unknown }[] = [];
  client.from = (table: string) => {
    const cfg = tablas[table] ?? {};
    const q: unknown = new Proxy({}, {
      get: (_t, prop) => {
        if (prop === "then") return (res: (v: unknown) => void) => res({ data: cfg.rows ?? [], count: cfg.count ?? 0, error: null });
        if (prop === "maybeSingle" || prop === "single") return async () => ({ data: cfg.single ?? null, error: null });
        if (prop === "update" || prop === "upsert") return (payload: Record<string, unknown>) => { writes.push({ table, payload }); return q; };
        return () => q;
      },
    });
    return q;
  };
  client.rpc = async (name: string, args: unknown) => {
    rpcCalls.push({ name, args });
    return rpcError ? { data: null, error: { message: rpcError } } : { data: {}, error: null };
  };
  return { writes, rpcCalls, restore: () => { client.from = original.from; client.rpc = original.rpc; } };
}

const evento = (type: string, object: unknown) => ({ id: `evt_${type}`, type, data: { object } }) as unknown as Stripe.Event;
const subActiva = { id: "s", estado: "active", limite_profesionales: 3, limite_sucursales: 1, current_period_end: "2099-01-01T00:00:00Z" };
const access = { user: { id: "u1" }, negocioId: "neg-1", role: "owner", sucursalId: null, profesionalId: null } as NegocioAccess;

describe("aplicarLimitesPlan", () => {
  it("llama al rpc con el negocio y no hace nada sin negocio", async () => {
    const { rpcCalls, restore } = mockAdmin({});
    try {
      await aplicarLimitesPlan(null);
      await aplicarLimitesPlan("neg-1");
      expect(rpcCalls).toEqual([{ name: "aplicar_limites_plan", args: { p_negocio_id: "neg-1" } }]);
    } finally { restore(); }
  });

  it("un fallo del rpc no lanza", async () => {
    const { restore } = mockAdmin({}, "boom");
    try {
      await expect(aplicarLimitesPlan("neg-1")).resolves.toBeUndefined();
    } finally { restore(); }
  });
});

describe("ajuste de límites desde pagos", () => {
  const fila = { id: "row-1", negocio_id: "neg-1" };

  it("customer.subscription.updated con cambio de plan aplica los límites", async () => {
    const { rpcCalls, restore } = mockAdmin({ suscripciones: { single: fila } });
    try {
      await aplicarEventoVerificado(
        evento("customer.subscription.updated", { id: "sub_1", status: "active", metadata: { plan_nombre: "starter", intervalo: "mensual" }, items: { data: [] } }),
        {} as Stripe,
      );
      expect(rpcCalls).toEqual([{ name: "aplicar_limites_plan", args: { p_negocio_id: "neg-1" } }]);
    } finally { restore(); }
  });

  it("customer.subscription.deleted no pausa nada", async () => {
    const { rpcCalls, restore } = mockAdmin({ suscripciones: { single: fila } });
    try {
      await aplicarEventoVerificado(evento("customer.subscription.deleted", { id: "sub_1" }), {} as Stripe);
      expect(rpcCalls).toHaveLength(0);
    } finally { restore(); }
  });

  it("checkout.session.completed aplica los límites aunque el rpc falle sin romper el webhook", async () => {
    const { rpcCalls, restore } = mockAdmin({ suscripciones: { single: fila } }, "rpc caído");
    try {
      const stripe = { subscriptions: { retrieve: async () => ({ id: "sub_2", status: "active", trial_end: null, items: { data: [] } }) } } as unknown as Stripe;
      const result = await aplicarEventoVerificado(
        evento("checkout.session.completed", { payment_status: "paid", subscription: "sub_2", customer: "cus_2", metadata: { negocio_id: "neg-1", plan_nombre: "starter", intervalo: "mensual" } }),
        stripe,
      );
      expect(result.handled).toBe(true);
      expect(rpcCalls).toHaveLength(1);
    } finally { restore(); }
  });

  it("la activación manual aplica los límites del plan", async () => {
    const { rpcCalls, restore } = mockAdmin({ suscripciones: { single: { ...subActiva, negocio_id: "neg-1" } } });
    try {
      await new ManualGatewayAdapter().activarPlanManual({ negocioId: "neg-1", planNombre: "starter", intervalo: "mensual", metodo: "manual" });
      expect(rpcCalls).toEqual([{ name: "aplicar_limites_plan", args: { p_negocio_id: "neg-1" } }]);
    } finally { restore(); }
  });
});

describe("activar manualmente limpia la marca de pausa", () => {
  it("profesional", async () => {
    const existente = { id: "p1", sucursal_id: "s1", activo: false, pausado_por_plan: true };
    const { writes, restore } = mockAdmin({
      sucursales: { rows: [{ id: "s1" }] }, profesionales: { single: existente, count: 0 }, suscripciones: { single: subActiva },
    });
    try {
      await actualizarProfesional(access, { id: "p1", activo: true });
      expect(writes.find((w) => w.table === "profesionales")?.payload).toMatchObject({ activo: true, pausado_por_plan: false });
    } finally { restore(); }
  });

  it("sucursal", async () => {
    const { writes, restore } = mockAdmin({
      sucursales: { single: { id: "11111111-1111-4111-8111-111111111111", es_matriz: false, activa: false, pausada_por_plan: true }, rows: [{ id: "x", activa: false }] },
      suscripciones: { single: { ...subActiva, limite_sucursales: 3 } },
    });
    try {
      await actualizarSucursal(access, { id: "11111111-1111-4111-8111-111111111111", activa: true });
      expect(writes.find((w) => w.table === "sucursales")?.payload).toMatchObject({ activa: true, pausada_por_plan: false });
    } finally { restore(); }
  });
});
