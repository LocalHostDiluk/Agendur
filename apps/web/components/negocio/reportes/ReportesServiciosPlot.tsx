"use client";

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { SERVICIOS_POPULARES_DATA } from "@/lib/utils/reportes-data";
import { ReportesTooltip } from "./ReportesTooltip";

export function ReportesServiciosPlot() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Tooltip content={<ReportesTooltip unit="citas" />} />
        <Pie
          data={SERVICIOS_POPULARES_DATA}
          dataKey="citas"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={3}
          isAnimationActive={false}
        >
          {SERVICIOS_POPULARES_DATA.map((entry, index) => (
            <Cell key={`donut-cell-${index}`} fill={entry.color} stroke="var(--surface)" strokeWidth={2} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
