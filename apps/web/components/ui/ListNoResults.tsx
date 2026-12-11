"use client";

import { SearchX } from "lucide-react";
import { Button } from "./Button";

interface ListNoResultsProps {
  title?: string;
  onClear: () => void;
}

/** Estado vacío cuando la búsqueda o los filtros no devuelven resultados. */
export function ListNoResults({ title = "No hay resultados con estos filtros", onClear }: ListNoResultsProps) {
  return (
    <div className="p-8 rounded-2xl bg-surface border border-dashed border-border text-center space-y-3">
      <SearchX className="w-7 h-7 text-text-muted mx-auto" strokeWidth={1.75} aria-hidden="true" />
      <div className="space-y-1">
        <h3 className="font-bricolage font-bold text-base text-text-primary">{title}</h3>
        <p className="text-xs sm:text-sm text-text-secondary">Prueba con otro término o cambia el filtro de estado.</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onClear}>
        Limpiar filtros
      </Button>
    </div>
  );
}
