"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LabelList,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { ReportesTooltip } from "./ReportesTooltip";
import type { ReporteOcupacionSucursal } from "@/lib/types";

export interface ReportesOcupacionPlotProps {
  data: ReporteOcupacionSucursal[];
  moneda?: string;
}

export function ReportesOcupacionPlot({ data, moneda = "MXN" }: ReportesOcupacionPlotProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 10, right: 44, left: 8, bottom: 5 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
        <XAxis
          type="number"
          stroke="var(--text-muted)"
          fontSize={12}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
          domain={[0, 100]}
          tickFormatter={(val) => `${val}%`}
        />
        <YAxis
          type="category"
          dataKey="sucursal"
          stroke="var(--text-muted)"
          fontSize={12}
          width={110}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
        />
        <Tooltip
          cursor={{ fill: "var(--surface-alt)", opacity: 0.6 }}
          content={<ReportesTooltip unit="ocupacion" moneda={moneda} />}
        />
        <Bar dataKey="ocupacion" radius={[0, 6, 6, 0]} isAnimationActive={false} barSize={24}>
          {data.map((entry, index) => (
            <Cell key={`bar-cell-${entry.sucursalId || index}`} fill={entry.color} />
          ))}
          <LabelList
            dataKey="ocupacion"
            position="right"
            formatter={(val) => `${val ?? 0}%`}
            style={{ fill: "var(--text-primary)", fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
