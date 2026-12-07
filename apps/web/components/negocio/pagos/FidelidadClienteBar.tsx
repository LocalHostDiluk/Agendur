"use client";

import { Gift } from "lucide-react";
import { Button } from "@/components/ui";

interface Props {
  nombre: string;
  visitas: number;
  descuento: number;
  recompensa: string;
  selected?: boolean;
  onSelect?: () => void;
  onValidar?: () => void;
  loading?: boolean;
}

export function FidelidadClienteBar({ nombre, visitas, descuento, recompensa, selected, onSelect, onValidar, loading }: Props) {
  const pct = Math.max(0, Math.min(10, visitas)) * 10;
  return (
    <div className={`rounded-xl border bg-surface p-4 shadow-xs ${selected ? "border-grape ring-1 ring-grape/20" : "border-border"}`}>
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onSelect} className="text-left min-w-0 flex-1" disabled={!onSelect}>
          <p className="font-medium text-text-primary truncate">{nombre}</p>
          <p className="text-xs text-text-secondary mt-0.5">
            <span className="font-mono font-semibold text-text-primary">{visitas}/10</span> visitas · {recompensa}
          </p>
        </button>
        {onValidar ? (
          <Button type="button" variant="secondary" size="sm" onClick={onValidar} disabled={loading} className="shrink-0 gap-1.5">
            <Gift className="w-3.5 h-3.5" />
            Validar visita
          </Button>
        ) : null}
      </div>
      <div className="mt-3 h-2.5 rounded-full bg-surface-alt border border-border overflow-hidden">
        <div className="h-full rounded-full bg-grape transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-text-muted">
        <span>0</span>
        <span className={visitas >= 5 ? "text-grape font-medium" : ""}>5 · 5%</span>
        <span className={visitas >= 7 ? "text-grape font-medium" : ""}>7 · 15%</span>
        <span className={visitas >= 10 ? "text-success font-medium" : ""}>10 · gratis</span>
      </div>
      {descuento > 0 && (
        <p className="mt-2 text-xs font-medium text-success">Beneficio activo: {descuento === 100 ? "sesión gratis" : `${descuento}% de descuento`}.</p>
      )}
    </div>
  );
}
