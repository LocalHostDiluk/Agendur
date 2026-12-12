import { describe, expect, it } from "bun:test";
import type { Cita } from "@/lib/types";
import { buildMiDia, formatDiaLargo, formatFaltan, getBusinessMinutes, getSaludo } from "@/lib/utils/mi-dia";
import { filterNavModules, getPageTitle, navModules } from "@/lib/utils/shell-navigation";

const cita = (id: string, fecha: string, hora: string, estado: Cita["estado"] = "confirmada", fin?: string): Cita =>
  ({ id, fecha, hora_inicio: `${hora}:00`, hora_fin_servicio: fin ? `${fin}:00` : undefined, estado, duracion_minutos_snapshot: 30 });

describe("buildMiDia", () => {
  const hoy = "2026-12-12";
  const citas = [
    cita("c", hoy, "12:00"),
    cita("a", hoy, "09:00", "completada"),
    cita("b", hoy, "10:00", "confirmada", "11:00"),
    cita("x", hoy, "13:00", "cancelada"),
    cita("m", "2026-12-13", "09:30"),
    cita("lejos", "2026-12-30", "09:30"),
  ];

  it("ordena el día, detecta la cita en curso y la siguiente", () => {
    const r = buildMiDia(citas, hoy, 10 * 60 + 15);
    expect(r.citasHoy.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(r.enCurso?.id).toBe("b");
    expect(r.siguiente?.id).toBe("c");
    expect(r.porAtender).toBe(2);
    expect(r.completadas).toBe(1);
  });

  it("agrupa solo los próximos 7 días", () => {
    const r = buildMiDia(citas, hoy, 8 * 60);
    expect(r.proximos).toEqual([{ fecha: "2026-12-13", citas: [citas[4]] }]);
    expect(r.enCurso).toBeNull();
    expect(r.siguiente?.id).toBe("b");
  });

  it("sin hora conocida (render de servidor) no marca cita en curso", () => {
    const r = buildMiDia(citas, hoy, null);
    expect(r.enCurso).toBeNull();
    expect(r.siguiente?.id).toBe("b");
  });
});

describe("formatos de Mi día", () => {
  it("formatea lo que falta y el saludo", () => {
    expect(formatFaltan(0)).toBe("ahora");
    expect(formatFaltan(25)).toBe("en 25 min");
    expect(formatFaltan(90)).toBe("en 1 h 30 min");
    expect(getSaludo(8 * 60)).toBe("Buenos días");
    expect(getSaludo(15 * 60)).toBe("Buenas tardes");
    expect(getSaludo(21 * 60)).toBe("Buenas noches");
  });

  it("nombra hoy, mañana y otros días", () => {
    expect(formatDiaLargo("2026-12-12", "2026-12-12")).toBe("Hoy");
    expect(formatDiaLargo("2026-12-13", "2026-12-12")).toBe("Mañana");
    expect(formatDiaLargo("2026-12-15", "2026-12-12")).toContain("15 de diciembre");
  });

  it("calcula los minutos en la zona del negocio", () => {
    expect(getBusinessMinutes("America/Mexico_City", new Date("2026-12-12T16:30:00Z"))).toBe(10 * 60 + 30);
    expect(getBusinessMinutes(null, new Date())).toBeNull();
  });
});

describe("navegación del profesional", () => {
  const caps = ["appointments:read", "appointments:write", "branches:read", "services:read"];
  it("renombra Inicio/Calendario y oculta el catálogo de sedes", () => {
    const names = filterNavModules(navModules, caps, "professional").map((m) => m.name);
    expect(names).toEqual(["Mi día", "Mi agenda", "Reportes"]);
    expect(filterNavModules(navModules, caps).map((m) => m.name)).toContain("Servicios y sucursales");
    expect(getPageTitle("/dashboard", "professional")).toBe("Mi día");
    expect(getPageTitle("/dashboard")).toBe("Inicio");
  });
});
