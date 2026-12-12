"use client";

import { useState } from "react";
import { Banknote } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useUpdateCitaEstado } from "@/lib/hooks/use-negocio-citas";
import { notify } from "@/lib/utils/toast";
import type { Cita } from "@/lib/types";

export interface CitaDetailSaldoLocalProps {
  cita: Cita;
  onCitaUpdated?: (cita: Cita) => void;
}

/** Marca el saldo restante como cobrado en el local (citas con anticipo o sin pago total en línea). */
export function CitaDetailSaldoLocal({ cita, onCitaUpdated }: CitaDetailSaldoLocalProps) {
  const mutation = useUpdateCitaEstado();
  const [cobradoAt, setCobradoAt] = useState<string | null>(null);
  const marcado = cobradoAt ?? cita.saldo_cobrado_local_at;
  const aplica = (cita.estado === "confirmada" || cita.estado === "completada") && !cita.pago_en_linea_total;

  if (marcado) {
    return <p role="status" className="text-xs font-medium text-success flex items-center gap-1.5"><Banknote className="w-4 h-4" aria-hidden="true" />Saldo cobrado en local</p>;
  }
  if (!aplica) return null;

  const cobrar = async () => {
    try {
      const { cita: updated } = await mutation.mutateAsync({ citaId: cita.id, saldoCobradoLocal: true });
      setCobradoAt(updated.saldo_cobrado_local_at ?? new Date().toISOString());
      notify.success("Saldo cobrado", "Se registró el cobro del saldo en el local.");
      onCitaUpdated?.(updated);
    } catch (err: unknown) {
      notify.error(err, "No se pudo registrar el cobro en local.");
    }
  };

  return (
    <Button type="button" variant="secondary" size="md" className="w-full min-h-[44px]" onClick={cobrar} isLoading={mutation.isPending}>
      <Banknote className="w-4 h-4 mr-1.5" strokeWidth={1.75} /><span>Cobrado en local</span>
    </Button>
  );
}
