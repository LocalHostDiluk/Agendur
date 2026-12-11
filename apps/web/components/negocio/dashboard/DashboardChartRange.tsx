"use client";

import type { RangoCitas } from "@/lib/types";
import { getDashboardCitasWindow } from "@/lib/utils/dashboard-series";

interface DashboardChartRangeProps {
  rangoCitas: RangoCitas;
  setRangoCitas: (range: RangoCitas) => void;
}

const tabClass = (active: boolean) =>
  `px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
    active ? "bg-surface text-text-primary shadow-2xs font-semibold" : "text-text-secondary hover:text-text-primary"
  }`;
const inputClass =
  "rounded-md border border-border bg-surface px-1.5 py-0.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-grape";

export function DashboardChartRange({ rangoCitas, setRangoCitas }: DashboardChartRangeProps) {
  const custom = typeof rangoCitas === "object" ? rangoCitas : null;
  const { fechaInicio, fechaFin } = getDashboardCitasWindow();
  const startCustom = () => {
    const hasta = new Date().toLocaleDateString("en-CA");
    const desde = new Date(Date.now() - 13 * 86_400_000).toLocaleDateString("en-CA");
    setRangoCitas({ desde, hasta });
  };
  const update = (field: "desde" | "hasta", value: string) => {
    if (!custom || !value) return;
    const next = { ...custom, [field]: value };
    if (next.desde > next.hasta) return;
    setRangoCitas(next);
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div className="flex items-center gap-1 bg-surface-alt p-1 rounded-lg border border-border text-xs" role="group" aria-label="Rango de fechas">
        <button type="button" aria-pressed={rangoCitas === "30d"} onClick={() => setRangoCitas("30d")} className={tabClass(rangoCitas === "30d")}>
          Últimos 30 días
        </button>
        <button type="button" aria-pressed={rangoCitas === "mes"} onClick={() => setRangoCitas("mes")} className={tabClass(rangoCitas === "mes")}>
          Este mes
        </button>
        <button type="button" aria-pressed={Boolean(custom)} onClick={() => !custom && startCustom()} className={tabClass(Boolean(custom))}>
          Personalizado
        </button>
      </div>
      {custom && (
        <div className="flex items-center gap-1 text-xs text-text-secondary">
          <label className="sr-only" htmlFor="dashboard-rango-desde">Desde</label>
          <input id="dashboard-rango-desde" type="date" className={inputClass} value={custom.desde} min={fechaInicio} max={custom.hasta} onChange={(e) => update("desde", e.target.value)} />
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="dashboard-rango-hasta">Hasta</label>
          <input id="dashboard-rango-hasta" type="date" className={inputClass} value={custom.hasta} min={custom.desde} max={fechaFin} onChange={(e) => update("hasta", e.target.value)} />
        </div>
      )}
    </div>
  );
}
