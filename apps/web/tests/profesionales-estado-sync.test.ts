import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useUpdateProfesional } from "@/lib/hooks/use-negocio-mutations";
import { consultarSucursales } from "@/lib/backend/sucursales/servicio";
import { getAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";

function renderHook<T>(hookFn: () => T, client: QueryClient): T {
  let result!: T;
  function Harness() {
    result = hookFn();
    return null;
  }
  renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(Harness)));
  return result;
}

describe("Activar/desactivar profesional refresca Personal y Sucursales", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = originalFetch; });

  it("useUpdateProfesional invalida ['negocio','personal'] y ['negocio','sucursales']", async () => {
    globalThis.fetch = mock(() => Promise.resolve(new Response(JSON.stringify({ profesional: { id: "p1" } }), {
      status: 200, headers: { "Content-Type": "application/json" },
    }))) as unknown as typeof fetch;
    const queryClient = new QueryClient();
    const spy = spyOn(queryClient, "invalidateQueries");

    await renderHook(() => useUpdateProfesional(), queryClient).mutateAsync({ id: "p1", activo: false });

    const keys = spy.mock.calls.map(([filters]) => (filters as { queryKey: unknown }).queryKey);
    expect(keys).toContainEqual(["negocio", "personal"]);
    expect(keys).toContainEqual(["negocio", "sucursales"]);
    expect(keys).toContainEqual(["negocio", "profesionales"]);
  });
});

describe("consultarSucursales — conteo de profesionales activos", () => {
  it("devuelve personalCount por sucursal contando solo profesionales activos", async () => {
    const client = getAdminClient();
    const originalFrom = client.from;
    const profFilters: Array<[string, unknown]> = [];
    const sucursales = [
      { id: "s1", nombre: "Matriz", es_matriz: true },
      { id: "s2", nombre: "Norte", es_matriz: false },
      { id: "s3", nombre: "Sur", es_matriz: false },
    ];
    const activos = [{ sucursal_id: "s1" }, { sucursal_id: "s1" }, { sucursal_id: "s2" }];

    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        if (table === "sucursales") {
          const q = { select: () => q, eq: () => q, in: () => q, order: () => q,
            then: (r: (v: unknown) => unknown) => r({ data: sucursales, error: null }) };
          return q;
        }
        if (table === "profesionales") {
          const q = {
            select: () => q,
            eq: (col: string, val: unknown) => { profFilters.push([col, val]); return q; },
            in: (col: string, val: unknown) => { profFilters.push([col, val]); return Promise.resolve({ data: activos, error: null }); },
          };
          return q;
        }
        throw new Error(`Tabla inesperada: ${table}`);
      };

      const { sucursales: result } = await consultarSucursales({ negocioId: "n1", sucursalId: null } as unknown as NegocioAccess);

      expect(result.map((s) => [s.id, s.personalCount])).toEqual([["s1", 2], ["s2", 1], ["s3", 0]]);
      expect(profFilters).toContainEqual(["activo", true]);
      expect(profFilters).toContainEqual(["sucursal_id", ["s1", "s2", "s3"]]);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });
});
