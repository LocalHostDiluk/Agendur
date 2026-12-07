"use client";

import { Gift } from "lucide-react";
import { Button } from "@/components/ui";

interface Props {
  nombre: string;
  visitas: number;
  descuento: number;
  recompensa: string;
  codigo?: string | null;
  selected?: boolean;
  onSelect?: () => void;
  onValidar?: () => void;
  loading?: boolean;
}

export function FidelidadClienteBar({ nombre, visitas, descuento, recompensa, codigo, selected, onSelect, onValidar, loading }: Props) {
  const safe = Math.max(0, Math.min(10, visitas));
  return (
    <div className={`rounded-xl border bg-surface p-4 shadow-xs ${selected ? "border-grape ring-1 ring-grape/20" : "border-border"}`}>
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onSelect} className="text-left min-w-0 flex-1" disabled={!onSelect}>
          <p className="font-medium text-text-primary truncate">{nombre}</p>
          <p className="text-xs text-text-secondary mt-0.5">
            <span className="font-mono font-semibold text-text-primary">{safe}/10</span> visitas pagadas · {recompensa}
          </p>
          {codigo ? <p className="text-[11px] text-text-muted mt-1">Código: <span className="font-mono text-text-secondary">{codigo}</span></p> : null}
        </button>
        {onValidar ? (
          <Button type="button" variant="secondary" size="sm" onClick={onValidar} disabled={loading} className="shrink-0 gap-1.5">
            <Gift className="w-3.5 h-3.5" />
            Validar visita
          </Button>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-5 gap-2">
        {Array.from({ length: 10 }).map((_, i) => {
          const filled = i < safe;
          const n = i + 1;
          const milestone = n === 5 || n === 7 || n === 10;
          return (
            <div
              key={n}
              className={`h-9 rounded-lg border flex items-center justify-center text-xs font-mono ${
                filled
                  ? "bg-grape text-white border-grape"
                  : milestone
                    ? "bg-surface-alt border-grape/30 text-text-secondary"
                    : "bg-surface-alt border-border text-text-muted"
              }`}
              aria-label={`Visita ${n}${filled ? " completada" : " pendiente"}`}
              title={`Visita ${n}`}
            >
              {filled ? "✓" : n}
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex justify-between text-[11px] text-text-muted">
        <span>Inicio</span>
        <span className={safe >= 5 ? "text-grape font-medium" : ""}>5 · 5%</span>
        <span className={safe >= 7 ? "text-grape font-medium" : ""}>7 · 15%</span>
        <span className={safe >= 10 ? "text-success font-medium" : ""}>10 · gratis</span>
      </div>
      {descuento > 0 && (
        <p className="mt-2 text-xs font-medium text-success">
          Beneficio activo: {descuento === 100 ? "sesión gratis (la próxima validación reinicia el ciclo)" : `${descuento}% de descuento`}.
        </p>
      )}
    </div>
  );
}
