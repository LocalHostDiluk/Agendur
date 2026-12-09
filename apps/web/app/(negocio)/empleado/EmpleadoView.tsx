"use client";

import { useState } from "react";
import { useCitasNegocio, useUpdateCitaEstado, type CitasFiltros } from "@/lib/hooks/use-negocio-citas";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";
import type { EstadoCita } from "@/lib/types";

const ESTADO_LABEL: Record<EstadoCita, string> = { pendiente_pago: "Pendiente de pago", confirmada: "Confirmada", completada: "Completada", cancelada: "Cancelada", no_asistio: "No asistió" };
const ESTADO_VARIANT: Record<EstadoCita, "success" | "warning" | "danger" | "neutral"> = { pendiente_pago: "warning", confirmada: "success", completada: "neutral", cancelada: "danger", no_asistio: "danger" };
const TRANSICIONES: Record<EstadoCita, EstadoCita[]> = { pendiente_pago: ["confirmada", "cancelada"], confirmada: ["completada", "cancelada", "no_asistio"], completada: [], cancelada: [], no_asistio: [] };

interface EmpleadoViewProps { initialCitasFiltros?: CitasFiltros; canReadAppointments: boolean; canWriteAppointments: boolean; rol: string; profesionalId?: string; userEmail?: string; }

export default function EmpleadoView({ initialCitasFiltros, canReadAppointments, canWriteAppointments, rol, profesionalId, userEmail }: EmpleadoViewProps) {
  const [editando, setEditando] = useState(false);
  const [dias, setDias] = useState<number[]>([1, 2, 3, 4, 5]);
  const [hi, setHi] = useState("09:00");
  const [hf, setHf] = useState("18:00");
  const filtros: CitasFiltros = { ...initialCitasFiltros };
  if (rol !== "professional" && initialCitasFiltros?.sucursalId) filtros.sucursalId = initialCitasFiltros.sucursalId;
  const { data: citasData, isLoading } = useCitasNegocio(canReadAppointments ? filtros : undefined);
  const updateCita = useUpdateCitaEstado();
  const citas = citasData?.citas ?? [];
  const puedeEditarHorario = rol === "professional" && Boolean(profesionalId) && canWriteAppointments;

  const cambiarEstado = async (id: string, e: EstadoCita) => {
    try { await updateCita.mutateAsync({ citaId: id, nuevoEstado: e }); }
    catch (err: unknown) { notify.error("No se pudo actualizar", err instanceof Error ? err.message : "Error al cambiar el estado de la cita."); }
  };
  const guardarHorario = async () => {
    if (!profesionalId) return;
    try { await apiFetch("/api/negocio/profesionales/horarios", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profesionalId, horarios: dias.map((d) => ({ dia_semana: d, hora_inicio: hi, hora_fin: hf })) }) }); setEditando(false); } catch {}
  };

  if (!canReadAppointments) {
    return (
      <div className="max-w-2xl mx-auto py-10 text-center">
        <h2 className="font-bricolage font-bold text-lg text-text-primary">Acceso restringido</h2>
        <p className="text-sm text-text-secondary">No tienes permiso para consultar citas.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bricolage font-bold text-lg text-text-primary">Mis Citas</h1>
          <p className="text-sm text-text-secondary">{userEmail}</p>
        </div>
      </div>

      {puedeEditarHorario && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-text-primary">Horario Semanal</h2>
            <Button variant="ghost" size="sm" onClick={() => setEditando(true)}>{editando ? "Cancelar" : "Editar horario"}</Button>
          </div>
          <div className="grid grid-cols-7 text-center gap-1 text-xs">
            {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d, i) => (
              <div key={i} className={`px-2 py-1 rounded ${dias.includes(i === 6 ? 0 : i + 1) ? "bg-grape/10 text-grape" : "text-text-muted"}`}>{d}</div>
            ))}
          </div>
          <p className="text-xs text-text-muted">{hi} – {hf}</p>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Hora</TableHead>
              <TableHead>Estado</TableHead>
              {canWriteAppointments && <TableHead>Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5}>Cargando citas...</TableCell></TableRow>
            ) : citas.length === 0 ? (
              <TableRow><TableCell colSpan={5}>No hay citas programadas.</TableCell></TableRow>
            ) : (
              citas.map((cita) => (
                <TableRow key={cita.id}>
                  <TableCell>{cita.cliente_nombre} {cita.cliente_apellido}</TableCell>
                  <TableCell>{cita.fecha}</TableCell>
                  <TableCell>{cita.hora_inicio ?? "—"}</TableCell>
                  <TableCell><Badge variant={ESTADO_VARIANT[cita.estado]}>{ESTADO_LABEL[cita.estado]}</Badge></TableCell>
                  {canWriteAppointments && (
                    <TableCell>
                      <div className="flex gap-1">
                        {TRANSICIONES[cita.estado].map((e) => (
                          <Button key={e} variant="outline" size="sm" onClick={() => cambiarEstado(cita.id, e)} disabled={updateCita.isPending}>{ESTADO_LABEL[e]}</Button>
                        ))}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {editando && (
        <Card className="p-4 space-y-3">
          <h3 className="font-semibold text-text-primary">Editar Horario</h3>
          <div className="grid grid-cols-7 text-center gap-1 text-xs mb-2">
            {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d, i) => {
              const nd = i === 6 ? 0 : i + 1;
              const sel = dias.includes(nd);
              return (
                <button key={i} type="button" onClick={() => setDias((prev) => (prev.includes(nd) ? prev.filter((x) => x !== nd) : [...prev, nd]))} aria-pressed={sel}
                  className={`px-2 py-1 rounded-lg text-xs transition-colors ${sel ? "bg-grape text-white" : "bg-surface border border-border hover:bg-surface-alt"}`}>{d}</button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs text-text-secondary block mb-1">Entrada</label><select value={hi} onChange={(e) => setHi(e.target.value)} className="w-full px-2 py-1 rounded bg-surface border border-border text-xs">{[...Array(10)].map((_, i) => { const h = String(8 + i).padStart(2, "0"); return <option key={h} value={`${h}:00`}>{h}:00</option>; })}</select></div>
            <div><label className="text-xs text-text-secondary block mb-1">Salida</label><select value={hf} onChange={(e) => setHf(e.target.value)} className="w-full px-2 py-1 rounded bg-surface border border-border text-xs">{[...Array(10)].map((_, i) => { const h = String(9 + i).padStart(2, "0"); return <option key={h} value={`${h}:00`}>{h}:00</option>; })}</select></div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditando(false)}>Cancelar</Button>
            <Button size="sm" onClick={guardarHorario} disabled={dias.length === 0}>Guardar</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
