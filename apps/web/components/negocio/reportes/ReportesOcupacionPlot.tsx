"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { OCUPACION_SUCURSALES_DATA } from "@/lib/utils/reportes-data";
import { ReportesTooltip } from "./ReportesTooltip";

export function ReportesOcupacionPlot() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={OCUPACION_SUCURSALES_DATA}
        margin={{ top: 20, right: 10, left: -15, bottom: 5 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="sucursal"
          stroke="var(--text-muted)"
          fontSize={12}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
        />
        <YAxis
          stroke="var(--text-muted)"
          fontSize={12}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
          domain={[0, 100]}
          tickFormatter={(val) => `${val}%`}
        />
        <Tooltip
          cursor={{ fill: "var(--surface-alt)", opacity: 0.6 }}
          content={<ReportesTooltip unit="%" />}
        />
        <Bar
          dataKey="ocupacion"
          radius={[6, 6, 0, 0]}
          isAnimationActive={false}
        >
          {OCUPACION_SUCURSALES_DATA.map((entry, index) => (
            <Cell key={`bar-cell-${index}`} fill={entry.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
