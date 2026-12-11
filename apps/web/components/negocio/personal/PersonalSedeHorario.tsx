"use client";

import { useState, type FormEvent } from "react";
import { Store, Save } from "lucide-react";
import type { Sucursal } from "@/lib/types";
import { useBranchWeeklySchedule, useSaveBranchWeeklySchedule } from "@/lib/hooks/use-negocio-horarios";
import { COLABORADOR_HORAS_OPCIONES } from "@/lib/utils/modal-colaborador-constants";
import { notify } from "@/lib/utils/toast";
import { Button } from "@/components/ui/Button";
import { WeekdayPicker } from "@/components/ui/WeekdayPicker";
import { TimeRangeFields } from "@/components/ui/TimeRangeFields";

interface PersonalSedeHorarioProps {
  sucursales: Sucursal[];
}

type Draft = { dias: number[]; apertura: string; cierre: string };

/** Horario semanal de una sede: días de apertura + rango de horas, guardado como un solo formulario. */
export function PersonalSedeHorario({ sucursales }: PersonalSedeHorarioProps) {
  const [selectedBranchId, setSelectedBranchId] = useState(sucursales[0]?.id ?? "");
  const [draftByBranch, setDraftByBranch] = useState<Record<string, Draft>>({});
  const branchId = sucursales.some((s) => s.id === selectedBranchId) ? selectedBranchId : (sucursales[0]?.id ?? "");
  const { data: branchData, isLoading } = useBranchWeeklySchedule(branchId || undefined);
  const saveBranch = useSaveBranchWeeklySchedule();

  const serverRows = branchData?.horarios ?? [];
  const current: Draft = draftByBranch[branchId] ?? {
    dias: serverRows.length > 0 ? [...new Set(serverRows.map((h) => h.dia_semana))] : [1, 2, 3, 4, 5, 6],
    apertura: serverRows[0]?.hora_apertura.slice(0, 5) || "09:00",
    cierre: serverRows[0]?.hora_cierre.slice(0, 5) || "18:00",
  };
  const opciones = Array.from(new Set([...COLABORADOR_HORAS_OPCIONES, current.apertura, current.cierre])).sort();
  const isDirty = Boolean(draftByBranch[branchId]);
  const updateDraft = (patch: Partial<Draft>) =>
    setDraftByBranch((prev) => ({ ...prev, [branchId]: { ...current, ...patch } }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
    <form onSubmit={handleSubmit} aria-labelledby="branch-weekly-schedule-title" className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h3 id="branch-weekly-schedule-title" className="font-bricolage font-bold text-base text-text-primary flex items-center gap-2">
            <Store className="w-4 h-4 text-grape" aria-hidden="true" />Horario Semanal de Sucursal
          </h3>
          <p className="text-xs text-text-secondary">Define cuándo abre la sede. Los horarios del equipo deben quedar dentro de este rango.</p>
        </div>
        {sucursales.length > 1 && (
          <div className="space-y-1 min-w-[200px]">
            <label htmlFor="branch-weekly-select" className="text-xs font-semibold text-text-secondary">Sede</label>
            <select
              id="branch-weekly-select" value={branchId} onChange={(e) => setSelectedBranchId(e.target.value)}
              className="select-native w-full h-11 px-3 rounded-lg border border-border bg-surface text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
            >
              {sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_minmax(0,18rem)] md:items-start" aria-busy={isLoading || undefined}>
        <WeekdayPicker
          legend="Días de apertura" dias={current.dias} onToggle={(dia) => updateDraft({ dias: current.dias.includes(dia) ? current.dias.filter((x) => x !== dia) : [...current.dias, dia] })}
          onSetDias={(dias) => updateDraft({ dias })} onText="abierto" offText="cerrado"
        />
        <TimeRangeFields
          idPrefix="branch" startLabel="Apertura" endLabel="Cierre" start={current.apertura} end={current.cierre}
          onChangeStart={(apertura) => updateDraft({ apertura })} onChangeEnd={(cierre) => updateDraft({ cierre })} options={opciones}
        />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-border">
        <p className="text-xs text-text-muted mr-auto" aria-live="polite">
          {isLoading ? "Cargando horario…" : isDirty ? "Tienes cambios sin guardar." : "Sin cambios pendientes."}
        </p>
        <Button type="submit" size="sm" isLoading={saveBranch.isPending}>
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{saveBranch.isPending ? "Guardando..." : "Guardar horario de sede"}</span>
        </Button>
      </div>
    </form>
  );
}
