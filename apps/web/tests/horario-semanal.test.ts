import { describe, expect, it } from "bun:test";
import { formatHoras, minutosEntre, mismosDias, resumirDias } from "@/lib/utils/horario-semanal";

describe("horario-semanal", () => {
  it("resume días agrupando rangos consecutivos de lunes a domingo", () => {
    expect(resumirDias([1, 2, 3, 4, 5])).toBe("Lun–Vie");
    expect(resumirDias([6, 1, 2, 3])).toBe("Lun–Mié, Sáb");
    expect(resumirDias([5, 6, 0])).toBe("Vie–Dom");
    expect(resumirDias([1, 3])).toBe("Lun, Mié");
    expect(resumirDias([0, 1, 2, 3, 4, 5, 6])).toBe("Toda la semana");
    expect(resumirDias([])).toBe("Sin días");
  });

  it("calcula minutos y los formatea", () => {
    expect(minutosEntre("09:00", "18:00")).toBe(540);
    expect(minutosEntre("08:30", "12:00")).toBe(210);
    expect(minutosEntre("18:00", "09:00")).toBe(0);
    expect(formatHoras(540)).toBe("9 h");
    expect(formatHoras(210)).toBe("3 h 30 min");
  });

  it("compara conjuntos de días sin importar el orden", () => {
    expect(mismosDias([1, 2], [2, 1])).toBe(true);
    expect(mismosDias([1, 2], [1, 2, 3])).toBe(false);
  });
});
