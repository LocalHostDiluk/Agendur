import { describe, it, expect } from "bun:test";
import { actualizarConfiguracion } from "@/lib/backend/configuracion/configuracion";

/** Admin falso: `stripe_charges_enabled` configurable y registro del UPDATE. */
function contexto(chargesEnabled: boolean) {
  const updates: Record<string, unknown>[] = [];
  const admin = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { stripe_charges_enabled: chargesEnabled }, error: null }) }) }),
      update: (payload: Record<string, unknown>) => {
        updates.push(payload);
        return { eq: () => ({ select: () => ({ single: async () => ({ data: { id: "neg-1", ...payload }, error: null }) }) }) };
      },
    }),
  };
  const negocio = { id: "neg-1", telefono_cliente_requerido: true, email_cliente_requerido: true };
  return { ctx: { admin, negocio } as unknown as Parameters<typeof actualizarConfiguracion>[0], updates };
}

const status = async (res: unknown) => (res instanceof Response ? res.status : 200);

describe("Configuración de anticipos", () => {
  it("rechaza activar el anticipo si Stripe no tiene cobros habilitados", async () => {
    const { ctx, updates } = contexto(false);
    const res = await actualizarConfiguracion(ctx, { anticipoHabilitado: true, porcentajeAnticipo: 30 });
    expect(await status(res)).toBe(400);
    expect(updates).toHaveLength(0);
  });

  it("rechaza activar el anticipo con porcentaje 0", async () => {
    const { ctx } = contexto(true);
    expect(await status(await actualizarConfiguracion(ctx, { anticipoHabilitado: true, porcentajeAnticipo: 0 }))).toBe(400);
  });

  it("guarda anticipo, tiempo y política válidos cuando Stripe está listo", async () => {
    const { ctx, updates } = contexto(true);
    const res = await actualizarConfiguracion(ctx, {
      anticipoHabilitado: true, porcentajeAnticipo: 30, minutosPagoAnticipo: 60, politicaReembolso: "48h",
    });
    expect(await status(res)).toBe(200);
    expect(updates[0]).toMatchObject({
      anticipo_habilitado: true, porcentaje_anticipo_default: 30, minutos_pago_anticipo: 60, politica_reembolso: "48h",
    });
  });

  it("permite desactivar sin consultar Stripe y rechaza tiempos o políticas fuera de catálogo", async () => {
    const { ctx, updates } = contexto(false);
    expect(await status(await actualizarConfiguracion(ctx, { anticipoHabilitado: false }))).toBe(200);
    expect(updates[0]).toMatchObject({ anticipo_habilitado: false });
    expect(await status(await actualizarConfiguracion(ctx, { minutosPagoAnticipo: 15 }))).toBe(400);
    expect(await status(await actualizarConfiguracion(ctx, { politicaReembolso: "12h" }))).toBe(400);
    expect(await status(await actualizarConfiguracion(ctx, { anticipoHabilitado: "si" }))).toBe(400);
  });
});
