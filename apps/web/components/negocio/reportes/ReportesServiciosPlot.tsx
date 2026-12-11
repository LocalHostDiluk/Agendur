"use client";

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { ReportesTooltip } from "./ReportesTooltip";
import type { ReporteServicioPopular } from "@/lib/types";

export interface ReportesServiciosPlotProps {
  data: ReporteServicioPopular[];
  moneda?: string;
}

export function ReportesServiciosPlot({ data, moneda = "MXN" }: ReportesServiciosPlotProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Tooltip content={<ReportesTooltip unit="citas" moneda={moneda} />} />
        <Pie
          data={data}
          dataKey="citas"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={3}
          isAnimationActive={false}
        >
          {data.map((entry, index) => (
            <Cell
              key={`donut-cell-${entry.servicioId ?? index}`}
              fill={entry.color}
              stroke="var(--surface)"
              strokeWidth={2}
            />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
