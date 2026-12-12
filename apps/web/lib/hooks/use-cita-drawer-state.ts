"use client";

import { useState, useEffect } from "react";
import type { Cita, EstadoCita } from "@/lib/types";
import { notify } from "@/lib/utils/toast";
import { useUpdateCitaEstado } from "./use-negocio-citas";
import { useConfirmDialog } from "./use-confirm-dialog";

interface UseCitaDrawerStateArgs {
  isOpen: boolean;
  onClose: () => void;
  cita: Cita | null;
  onCitaUpdated?: (cita: Cita) => void;
}

const ESTADO_LABELS: Record<string, string> = {
  confirmada: "confirmada", completada: "marcada como completada",
  cancelada: "cancelada", no_asistio: "marcada como no asistió",
};

export function useCitaDrawerState({ isOpen, onClose, cita, onCitaUpdated }: UseCitaDrawerStateArgs) {
  const updateCitaMutation = useUpdateCitaEstado();
  const [activeCita, setActiveCita] = useState<Cita | null>(cita);
  const [prevSyncKey, setPrevSyncKey] = useState<string | null>(null);
  const [prevNotasKey, setPrevNotasKey] = useState<string | null>(null);
  const [notas, setNotas] = useState<string>("");
  const [isSavingNotas, setIsSavingNotas] = useState(false);
  const [pendingEstado, setPendingEstado] = useState<EstadoCita | null>(null);
  const { confirm: confirmAction, dialogProps: confirmDialogProps } = useConfirmDialog();

  const syncKey = cita ? `${cita.id}:${cita.estado}:${cita.notas_internas ?? ""}:${cita.updated_at ?? ""}` : null;
  const notasKey = cita ? `${cita.id}:${cita.notas_internas ?? ""}` : null;

  if (syncKey !== prevSyncKey) { setPrevSyncKey(syncKey); if (cita) setActiveCita(cita); }
  if (notasKey !== prevNotasKey) { setPrevNotasKey(notasKey); if (cita) setNotas(cita.notas_internas ?? ""); }

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = originalOverflow; };
  }, [isOpen, onClose]);

  const currentCita = activeCita ?? cita;

  const handleGuardarNotas = async () => {
    if (!currentCita) return;
    setIsSavingNotas(true);
    try {
      const { cita: updated } = await updateCitaMutation.mutateAsync({ citaId: currentCita.id, notas: notas.trim() });
      setActiveCita(updated);
      setNotas(updated.notas_internas ?? "");
      notify.success("Notas guardadas", "Las notas internas de la cita se guardaron correctamente.");
      onCitaUpdated?.(updated);
    } catch (err: unknown) {
      notify.error(err, "No se pudieron guardar las notas.");
    } finally {
      setIsSavingNotas(false);
    }
  };

  const handleUpdateEstado = async (nuevoEstado: EstadoCita, folio: string) => {
    if (!currentCita) return;
    if (nuevoEstado === "cancelada") {
      const ok = await confirmAction({
        type: "cancelar_cita", level: 1, targetName: folio,
        consequences: ["La cita quedará registrada como cancelada en el panel.", "El horario quedará liberado inmediatamente en la agenda."],
      });
      if (!ok) return;
    }
    setPendingEstado(nuevoEstado);
    try {
      const { cita: updated, aviso } = await updateCitaMutation.mutateAsync({ citaId: currentCita.id, nuevoEstado });
      setActiveCita(updated);
      notify.success("Cita actualizada", `La cita ha sido ${ESTADO_LABELS[nuevoEstado] ?? nuevoEstado} exitosamente.`);
      if (aviso) notify.warning("Reembolso pendiente", aviso);
      onCitaUpdated?.(updated);
    } catch (err: unknown) {
      notify.error(err, "No se pudo actualizar el estado de la cita.");
    } finally {
      setPendingEstado(null);
    }
  };

  return {
    activeCita, currentCita, notas, setNotas, isSavingNotas, pendingEstado,
    isMutating: updateCitaMutation.isPending, confirmDialogProps, handleGuardarNotas, handleUpdateEstado,
  };
}
