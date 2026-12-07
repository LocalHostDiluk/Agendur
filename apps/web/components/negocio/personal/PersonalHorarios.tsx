"use client";

import { useState } from "react";
import { Calendar, Clock, Save } from "lucide-react";
import type { Sucursal, UnifiedColaborador } from "@/lib/types";
import { useBranchWeeklySchedule, useSaveBranchWeeklySchedule } from "@/lib/hooks/use-negocio-horarios";
import { COLABORADOR_DIAS_SEMANA, COLABORADOR_HORAS_OPCIONES } from "@/lib/utils/modal-colaborador-constants";
import { notify } from "@/lib/utils/toast";
import { Button } from "@/components/ui/Button";
import { DeferredHorariosEspeciales } from "./DeferredHorariosEspeciales";
import { PersonalHorarioRow } from "./PersonalHorarioRow";

interface PersonalHorariosProps {
  colaboradoresFiltrados: UnifiedColaborador[]; todosLosColaboradores: UnifiedColaborador[];
  sucursales: Sucursal[]; canWrite: boolean; onEditHorario?: (colab: UnifiedColaborador) => void;
}

const SELECT_CLS = "select-native mt-1 w-full h-9 rounded-lg border border-border bg-surface px-2 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";
const DIAS_SEMANA_HEADERS = [
  { dia: 1, nombre: "Lunes", corto: "Lun" }, { dia: 2, nombre: "Martes", corto: "Mar" }, { dia: 3, nombre: "Miércoles", corto: "Mié" },
  { dia: 4, nombre: "Jueves", corto: "Jue" }, { dia: 5, nombre: "Viernes", corto: "Vie" }, { dia: 6, nombre: "Sábado", corto: "Sáb" }, { dia: 0, nombre: "Domingo", corto: "Dom" },
];

export function PersonalHorarios({
  colaboradoresFiltrados, todosLosColaboradores, sucursales, canWrite, onEditHorario,
}: PersonalHorariosProps) {
  const sucursalMap = new Map(sucursales.map((s) => [s.id, s]));
  const [selectedBranchId, setSelectedBranchId] = useState(sucursales[0]?.id ?? "");
  const [draftByBranch, setDraftByBranch] = useState<Record<string, { dias: number[]; apertura: string; cierre: string }>>({});
  const branchId = sucursales.some((s) => s.id === selectedBranchId) ? selectedBranchId : (sucursales[0]?.id ?? "");
  const { data: branchData, isLoading: isBranchLoading } = useBranchWeeklySchedule(canWrite && branchId ? branchId : undefined);
  const saveBranch = useSaveBranchWeeklySchedule();

  const serverRows = branchData?.horarios ?? [];
  const current = draftByBranch[branchId] ?? {
    dias: serverRows.length > 0 ? [...new Set(serverRows.map((h) => h.dia_semana))] : [1, 2, 3, 4, 5, 6],
    apertura: serverRows[0]?.hora_apertura.slice(0, 5) || "09:00",
    cierre: serverRows[0]?.hora_cierre.slice(0, 5) || "18:00",
  };
  const horasOpciones = COLABORADOR_HORAS_OPCIONES.includes(current.apertura) && COLABORADOR_HORAS_OPCIONES.includes(current.cierre)
    ? COLABORADOR_HORAS_OPCIONES
    : Array.from(new Set([...COLABORADOR_HORAS_OPCIONES, current.apertura, current.cierre])).sort();
  const updateDraft = (patch: Partial<typeof current>) =>
    setDraftByBranch((prev) => ({ ...prev, [branchId]: { ...current, ...patch } }));

  const handleSaveBranch = async () => {
    if (!branchId) return;
    if (current.dias.length === 0) return void notify.warning("Horario requerido", "Selecciona al menos un día de atención.");
    if (current.apertura >= current.cierre) return void notify.warning("Horario inválido", "La hora de cierre debe ser posterior a la apertura.");
    const horarios = [...new Set(current.dias)].sort((a, b) => a - b)
      .map((dia_semana) => ({ dia_semana, hora_apertura: current.apertura, hora_cierre: current.cierre }));
    try {
      await saveBranch.mutateAsync({ sucursalId: branchId, horarios });
      setDraftByBranch((prev) => { const next = { ...prev }; delete next[branchId]; return next; });
      notify.success("Horario de sede guardado", "La disponibilidad semanal de la sucursal fue actualizada.");
    } catch (err: unknown) {
      notify.error("No se pudo guardar", err instanceof Error ? err.message : "Error al guardar el horario de la sucursal.");
    }
  };

  return (
    <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-xs">
      <div className="p-4 border-b border-border bg-surface-alt flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-bricolage font-bold text-base text-text-primary flex items-center gap-2">
            <Calendar className="w-4 h-4 text-grape" aria-hidden="true" /><span>Turnos y Jornadas Semanales</span>
          </h2>
          <p className="text-xs text-text-secondary">Horarios de disponibilidad habitual de los colaboradores de lunes a domingo.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <span className="size-2.5 rounded-full bg-mint" /><span>Jornada activa</span>
          <span className="size-2.5 rounded-full bg-border ml-2" /><span>Día de descanso</span>
        </div>
      </div>

      {canWrite && sucursales.length > 0 && (
        <section className="p-4 border-b border-border bg-surface-alt/60 space-y-3" aria-labelledby="branch-weekly-schedule-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="branch-weekly-schedule-title" className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-grape" aria-hidden="true" /><span>Horario Semanal de Sucursal</span>
            </h3>
            {isBranchLoading && <span className="text-[11px] text-text-muted">Cargando horario…</span>}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label htmlFor="branch-weekly-select" className="text-xs font-medium text-text-secondary min-w-[180px] flex-1 sm:flex-initial">
              Sede
              <select id="branch-weekly-select" value={branchId} onChange={(e) => setSelectedBranchId(e.target.value)} className={SELECT_CLS}>
                {sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Días de apertura">
              {COLABORADOR_DIAS_SEMANA.map((d) => {
                const isActive = current.dias.includes(d.dia);
                return (
                  <button
                    key={d.dia} type="button" aria-pressed={isActive} aria-label={`${d.label}: ${isActive ? "abierto" : "cerrado"}`}
                    onClick={() => updateDraft({ dias: isActive ? current.dias.filter((x) => x !== d.dia) : [...current.dias, d.dia] })}
                    className={`size-8 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape cursor-pointer ${isActive ? "bg-grape text-white shadow-xs" : "bg-surface border border-border text-text-muted hover:text-text-primary"}`}
                  >{d.label}</button>
                );
              })}
            </div>
            {[
              { id: "branch-open", label: "Apertura", val: current.apertura, key: "apertura" as const },
              { id: "branch-close", label: "Cierre", val: current.cierre, key: "cierre" as const },
            ].map((f) => (
              <label key={f.id} htmlFor={f.id} className="text-xs font-medium text-text-secondary w-24">
                {f.label}
                <select id={f.id} value={f.val} onChange={(e) => updateDraft({ [f.key]: e.target.value })} className={`${SELECT_CLS} font-mono`}>
                  {horasOpciones.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
            ))}
            <Button type="button" size="sm" onClick={handleSaveBranch} isLoading={saveBranch.isPending}>
              <Save className="w-3.5 h-3.5" aria-hidden="true" /><span>{saveBranch.isPending ? "Guardando..." : "Guardar horario de sede"}</span>
            </Button>
          </div>
        </section>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-border bg-surface">
              <th className="p-3.5 text-xs font-semibold uppercase tracking-wider text-text-secondary w-56 sticky left-0 bg-surface z-10">Colaborador</th>
              {DIAS_SEMANA_HEADERS.map((d) => (
                <th key={d.dia} className="p-3 text-center text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  <span className="block font-bricolage font-bold text-text-primary">{d.corto}</span>
                  <span className="text-[10px] text-text-muted font-normal">{d.nombre}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {colaboradoresFiltrados.map((colab) => (
              <PersonalHorarioRow
                key={colab.id} colab={colab} sucursal={colab.sucursal_id ? sucursalMap.get(colab.sucursal_id) : undefined}
                dias={DIAS_SEMANA_HEADERS} canWrite={canWrite} onEditHorario={onEditHorario}
              />
            ))}
          </tbody>
        </table>
      </div>
      <DeferredHorariosEspeciales sucursales={sucursales} profesionales={todosLosColaboradores} canWrite={canWrite} />
    </div>
  );
}
