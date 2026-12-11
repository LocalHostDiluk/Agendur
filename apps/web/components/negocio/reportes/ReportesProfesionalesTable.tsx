"use client";

import { memo } from "react";
import { Users } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { formatReporteMoney } from "@/lib/utils/reportes-data";
import type { ReporteRendimientoProfesional } from "@/lib/types";

export interface ReportesProfesionalesTableProps {
  rows: ReporteRendimientoProfesional[];
  moneda?: string;
  soloPropias?: boolean;
}

export const ReportesProfesionalesTable = memo(function ReportesProfesionalesTable({
  rows,
  moneda = "MXN",
  soloPropias = false,
}: ReportesProfesionalesTableProps) {
  return (
    <section className="reporte-print-card rounded-2xl bg-surface border border-border shadow-xs overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-grape" aria-hidden="true" />
            <h2 className="font-bricolage font-bold text-base text-text-primary">
              {soloPropias ? "Tu rendimiento en el periodo" : "Rendimiento por profesional"}
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Citas atendidas, inasistencias, utilización de agenda e ingresos generados.
          </p>
        </div>
        <span className="font-mono text-xs text-text-secondary">
          {rows.length === 1 ? "1 especialista" : `${rows.length} especialistas`}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="p-8 text-center text-xs text-text-secondary">
          No hay especialistas con actividad registrada en este periodo y sucursal.
        </div>
      ) : (
        <Table aria-label="Rendimiento por profesional">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Especialista</TableHead>
              <TableHead>Sucursal</TableHead>
              <TableHead className="text-end">Citas</TableHead>
              <TableHead className="text-end">Completadas</TableHead>
              <TableHead className="text-end">Inasistencias</TableHead>
              <TableHead className="text-end">Ocupación</TableHead>
              <TableHead className="text-end">Ingresos</TableHead>
              <TableHead className="text-end">Ticket promedio</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.profesionalId}>
                <TableCell className="font-medium text-text-primary">{row.nombre}</TableCell>
                <TableCell className="text-text-secondary">{row.sucursalNombre}</TableCell>
                <TableCell className="text-end font-mono tabular-nums">{row.totalCitas}</TableCell>
                <TableCell className="text-end font-mono tabular-nums text-success">{row.completadas}</TableCell>
                <TableCell className="text-end font-mono tabular-nums text-text-secondary">
                  {row.noAsistio + row.canceladas}
                </TableCell>
                <TableCell className="text-end font-mono tabular-nums font-semibold">
                  {row.ocupacion.toFixed(1)}%
                </TableCell>
                <TableCell className="text-end font-mono tabular-nums font-semibold text-text-primary">
                  {formatReporteMoney(row.ingresos, moneda)}
                </TableCell>
                <TableCell className="text-end font-mono tabular-nums text-text-secondary">
                  {formatReporteMoney(row.ticketPromedio, moneda)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
});
