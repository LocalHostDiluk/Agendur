import { describe, expect, it } from "bun:test";
import { toBookingWindow, validarVentanaReserva } from "@/lib/utils/booking-window";

// 2026-12-11 10:00 en America/Mexico_City (UTC-6)
const NOW = new Date("2026-12-11T16:00:00Z");
const TZ = "America/Mexico_City";

describe("ventana de reserva", () => {
  it("rechaza horas pasadas y acepta futuras sin anticipación mínima", () => {
    const w = { minMinutos: 0, maxDias: 90 };
    expect(validarVentanaReserva("2026-12-11", "10:00", TZ, w, NOW)).toBe("PAST_BOOKING_DATE");
    expect(validarVentanaReserva("2026-12-10", "18:00", TZ, w, NOW)).toBe("PAST_BOOKING_DATE");
    expect(validarVentanaReserva("2026-12-11", "10:30", TZ, w, NOW)).toBeNull();
  });

  it("aplica la anticipación mínima, incluso cruzando la medianoche", () => {
    const w = { minMinutos: 120, maxDias: 90 };
    expect(validarVentanaReserva("2026-12-11", "11:30", TZ, w, NOW)).toBe("BOOKING_TOO_SOON");
    expect(validarVentanaReserva("2026-12-11", "12:30", TZ, w, NOW)).toBeNull();
    const dia = { minMinutos: 1440, maxDias: 90 };
    expect(validarVentanaReserva("2026-12-12", "09:00", TZ, dia, NOW)).toBe("BOOKING_TOO_SOON");
    expect(validarVentanaReserva("2026-12-12", "11:00", TZ, dia, NOW)).toBeNull();
  });

  it("aplica el horizonte máximo en días", () => {
    const w = { minMinutos: 0, maxDias: 15 };
    expect(validarVentanaReserva("2026-12-26", "09:00", TZ, w, NOW)).toBeNull();
    expect(validarVentanaReserva("2026-12-27", "09:00", TZ, w, NOW)).toBe("BOOKING_TOO_FAR");
  });

  it("sin columnas no limita el horizonte (comportamiento previo)", () => {
    expect(toBookingWindow(null)).toEqual({ minMinutos: 0, maxDias: 36_500 });
    expect(toBookingWindow({ anticipacion_minima_minutos: 60, anticipacion_maxima_dias: 30 })).toEqual({ minMinutos: 60, maxDias: 30 });
  });
});

import { getDashboardDailySeries } from "@/lib/utils/dashboard-series";
import { toCsv } from "@/lib/utils/csv";

describe("dashboard: rango personalizado y CSV", () => {
  it("genera un punto por día del rango personalizado", () => {
    const serie = getDashboardDailySeries([{ fecha: "2026-12-02" } as never], { desde: "2026-12-01", hasta: "2026-12-05" });
    expect(serie.map((d) => d.date)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(serie[1].citas).toBe(1);
  });

  it("neutraliza fórmulas al exportar CSV", () => {
    expect(toCsv([["=1+1", "Corte, Barba"]])).toBe(`'=1+1,"Corte, Barba"`);
  });
});
