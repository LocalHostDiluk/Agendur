"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { INASISTENCIAS_DATA } from "@/lib/utils/reportes-data";
import { ReportesTooltip } from "./ReportesTooltip";

export function ReportesInasistenciasPlot() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={INASISTENCIAS_DATA}
        margin={{ top: 20, right: 15, left: -20, bottom: 5 }}
      >
        <defs>
          <linearGradient id="dangerGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#d14343" stopOpacity={0.12} />
            <stop offset="95%" stopColor="#d14343" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="fecha"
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
          domain={[0, 10]}
          tickFormatter={(val) => `${val}%`}
        />
        <Tooltip content={<ReportesTooltip unit="%" />} />
        <Area
          type="monotone"
          dataKey="tasa"
          name="Tasa de Inasistencia"
          stroke="#d14343"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#dangerGradient)"
          isAnimationActive={false}
          activeDot={{ r: 5, fill: "#d14343", stroke: "var(--surface)", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
