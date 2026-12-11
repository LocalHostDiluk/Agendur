import { describe, expect, it } from "bun:test";
import { countByEstado, matchesEstado, matchesSearch, normalizeSearchText } from "@/lib/utils/list-filters";

describe("list-filters", () => {
  it("normaliza acentos y mayúsculas", () => {
    expect(normalizeSearchText("  Peñón CORTÉS ")).toBe("penon cortes");
  });

  it("busca en cualquier campo e ignora vacíos", () => {
    expect(matchesSearch("", ["x"])).toBe(true);
    expect(matchesSearch("polanco", ["Sucursal Central", null, "Av. Horacio, Polanco"])).toBe(true);
    expect(matchesSearch("roma", ["Sucursal Central", undefined])).toBe(false);
    expect(matchesSearch("afeitado", ["Afeitádo clásico"])).toBe(true);
  });

  it("filtra por estado", () => {
    expect(matchesEstado(true, "todos")).toBe(true);
    expect(matchesEstado(false, "activos")).toBe(false);
    expect(matchesEstado(false, "inactivos")).toBe(true);
    expect(matchesEstado(true, "inactivos")).toBe(false);
  });

  it("cuenta activos e inactivos", () => {
    const items = [{ a: true }, { a: false }, { a: true }];
    expect(countByEstado(items, (i) => i.a)).toEqual({ todos: 3, activos: 2, inactivos: 1 });
  });
});
