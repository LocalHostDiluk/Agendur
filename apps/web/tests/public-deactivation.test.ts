import { describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { GET as getCatalog } from "@/app/api/cliente/catalogo/route";
import { obtenerDisponibilidad } from "@/lib/backend/reservas/disponibilidad";
import { getAdminClient } from "@/lib/supabase/admin";

describe("portales públicos de negocios desactivados", () => {
  it("oculta catálogo y disponibilidad usando desactivado_at IS NULL", async () => {
    const client = getAdminClient();
    const originalFrom = client.from;
    const filters: string[] = [];

    try {
      (client as unknown as Record<string, unknown>).from = (table: string) => {
        if (table !== "negocios" && table !== "sucursales") {
          throw new Error(`Consulta inesperada: ${table}`);
        }
        const query = {
          select: () => query,
          eq: () => query,
          is: (column: string, value: null) => {
            filters.push(`${column}:${value}`);
            return query;
          },
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return query;
      };

      const catalog = await getCatalog(
        new NextRequest("http://localhost:3000/api/cliente/catalogo?slug=apagado"),
      );
      expect(catalog.status).toBe(404);
      expect(
        await obtenerDisponibilidad({
          sucursalId: "11111111-1111-4111-8111-111111111111",
          servicioId: "22222222-2222-4222-8222-222222222222",
          fecha: "2026-10-15",
        }),
      ).toEqual([]);
      expect(filters).toEqual([
        "desactivado_at:null",
        "negocios.desactivado_at:null",
      ]);
    } finally {
      (client as unknown as Record<string, unknown>).from = originalFrom;
    }
  });
});
