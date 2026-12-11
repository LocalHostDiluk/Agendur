import { describe, expect, it, spyOn } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";
import { GET as getClientesHandler } from "@/app/api/negocio/clientes/route";
import { consultarCitasNegocio } from "@/lib/backend/reservas/citas-negocio";
import { resolveCitaDetailView } from "@/lib/utils/cita-drawer-helpers";
import { CitaDetailClienteSection } from "@/components/negocio/modales/CitaDetailClienteSection";
import { ModalCitaManualClientFields } from "@/components/negocio/modales/ModalCitaManualClientFields";
import type { Cita } from "@/lib/types";

describe("Agenda Clientes UX — Conteo Real de Historial y Autocompletado", () => {
  it("calcula cliente_total_citas real sin depender de texto en notas_cliente", async () => {
    const mockAdmin = {
      from: (table: string) => {
        expect(table).toBe("citas");
        const filters: Record<string, unknown> = {};
        const q = {
          select: () => q,
          eq: (col: string, val: unknown) => { filters[col] = val; return q; },
          in: (col: string, val: unknown) => { filters[col] = val; return q; },
          order: () => q,
          limit: () => q,
          then: (resolve: (v: { data: unknown[]; error: null }) => void) => {
            if (Array.isArray(filters.cliente_id)) {
              resolve({
                data: [
                  { cliente_id: "cli-nuevo" },
                  { cliente_id: "cli-frecuente" },
                  { cliente_id: "cli-frecuente" },
                  { cliente_id: "cli-frecuente" },
                ],
                error: null,
              });
              return;
            }
            resolve({
              data: [
                {
                  id: "cita-1", negocio_id: "neg-1", sucursal_id: "suc-1", cliente_id: "cli-nuevo",
                  fecha: "2098-05-10", hora_inicio: "10:00:00", hora_fin_servicio: "10:30:00",
                  estado: "confirmada", precio_servicio_snapshot: 250, notas_cliente: null,
                  cliente: { nombre: "Lucía", apellido: "Soto", telefono: "+525512345678", email: null },
                },
                {
                  id: "cita-2", negocio_id: "neg-1", sucursal_id: "suc-1", cliente_id: "cli-frecuente",
                  fecha: "2098-05-11", hora_inicio: "11:00:00", hora_fin_servicio: "11:30:00",
                  estado: "confirmada", precio_servicio_snapshot: 250, notas_cliente: "primera vez",
                  cliente: { nombre: "Marco", apellido: "Díaz", telefono: "+525587654321", email: null },
                },
              ],
              error: null,
            });
          },
        };
        return q;
      },
    };

    const spy = spyOn(supabaseAdmin, "createAdminClient").mockReturnValue(
      mockAdmin as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>,
    );
    try {
      const result = await consultarCitasNegocio(
        { user: { id: "u1", email: "o@t.com" }, negocioId: "neg-1", role: "owner", sucursalId: null, profesionalId: null },
        { sucursalId: null, fechaInicio: null, fechaFin: null, estado: null },
      );
      expect(result).not.toBeInstanceOf(Response);
      const { citas } = result as { citas: Cita[] };

      const viewNuevo = resolveCitaDetailView(citas[0], [], [], []);
      expect(viewNuevo.isClienteNuevo).toBe(true);
      expect(viewNuevo.totalCitasCliente).toBe(1);
      const htmlNuevo = renderToStaticMarkup(<CitaDetailClienteSection {...viewNuevo} />);
      expect(htmlNuevo).toContain("Cliente nuevo");
      expect(htmlNuevo).toContain("1 cita registrada (primera visita)");

      const viewFrecuente = resolveCitaDetailView(citas[1], [], [], []);
      expect(viewFrecuente.isClienteNuevo).toBe(false);
      expect(viewFrecuente.totalCitasCliente).toBe(3);
      const htmlFrecuente = renderToStaticMarkup(<CitaDetailClienteSection {...viewFrecuente} />);
      expect(htmlFrecuente).toContain("Cliente recurrente");
      expect(htmlFrecuente).toContain("3 citas registradas");
    } finally {
      spy.mockRestore();
    }
  });

  it("GET /api/negocio/clientes filtra por negocioId y renderiza autocompletado en Cita Manual", async () => {
    const eqCalls: Array<[string, unknown]> = [];
    const accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockResolvedValue({
      user: { id: "u1", email: "o@t.com" }, negocioId: "neg-aislado", role: "owner", sucursalId: null, profesionalId: null,
    });
    const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockReturnValue({
      from: (table: string) => {
        expect(table).toBe("clientes");
        const q = {
          select: () => q,
          eq: (col: string, val: unknown) => { eqCalls.push([col, val]); return q; },
          or: () => q,
          order: () => q,
          limit: async () => ({
            data: [{ id: "cli-1", nombre: "Sofía", apellido: "Morales", telefono: "+525511112222", email: "sofia@t.com", bloqueado: false }],
            error: null,
          }),
        };
        return q;
      },
    } as unknown as ReturnType<typeof supabaseAdmin.createAdminClient>);

    try {
      const res = await getClientesHandler(new NextRequest("http://localhost:3000/api/negocio/clientes?q=Sofia&limit=50"));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.clientes).toHaveLength(1);
      expect(eqCalls).toContainEqual(["negocio_id", "neg-aislado"]);

      const html = renderToStaticMarkup(
        <QueryClientProvider client={new QueryClient()}>
          <ModalCitaManualClientFields
            clienteNombre="" onChangeNombre={() => {}} clienteApellido="" onChangeApellido={() => {}}
            clientePhone="" onChangePhone={() => {}} clienteEmail="" onChangeEmail={() => {}}
            notasCliente="" onChangeNotas={() => {}} isSubmitting={false} onSelectCliente={() => {}}
          />
        </QueryClientProvider>,
      );
      expect(html).toContain("<search");
      expect(html).toContain('role="combobox"');
      expect(html).toContain("Buscar cliente existente");
    } finally {
      accessSpy.mockRestore();
      adminSpy.mockRestore();
    }
  });
});
