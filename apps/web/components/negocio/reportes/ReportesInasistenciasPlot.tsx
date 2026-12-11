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
import { ReportesTooltip } from "./ReportesTooltip";
import type { ReporteInasistenciaPunto } from "@/lib/types";

export interface ReportesInasistenciasPlotProps {
  data: ReporteInasistenciaPunto[];
}

export function ReportesInasistenciasPlot({ data }: ReportesInasistenciasPlotProps) {
  const maxTasa = data.reduce((max, pt) => (pt.tasa > max ? pt.tasa : max), 0);
  const yMax = Math.max(10, Math.min(100, Math.ceil(maxTasa / 5) * 5));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 20, right: 15, left: -12, bottom: 5 }}>
        <defs>
          <linearGradient id="dangerGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#d14343" stopOpacity={0.14} />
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
          domain={[0, yMax]}
          tickFormatter={(val) => `${val}%`}
        />
        <Tooltip content={<ReportesTooltip unit="inasistencia" />} />
        <Area
          type="monotone"
          dataKey="tasa"
          name="Tasa de inasistencia"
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
