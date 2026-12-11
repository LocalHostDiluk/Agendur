"use client";

import { useId, type ReactNode } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EstadoCounts, EstadoFiltro } from "@/lib/utils/list-filters";

interface ListToolbarProps {
  query: string;
  onQueryChange: (query: string) => void;
  searchLabel: string;
  placeholder: string;
  estado: EstadoFiltro;
  onEstadoChange: (estado: EstadoFiltro) => void;
  counts: EstadoCounts;
  /** Etiquetas del filtro según el género del sustantivo ("Activas"/"Activos"). */
  estadoLabels: Record<EstadoFiltro, string>;
  visibleCount: number;
  /** Controles extra a la derecha (selector de sede, enlaces). */
  children?: ReactNode;
}

const ESTADOS: EstadoFiltro[] = ["todos", "activos", "inactivos"];

/** Barra de búsqueda + filtro de estado con conteos, común a las listas del panel. */
export function ListToolbar({
  query, onQueryChange, searchLabel, placeholder, estado, onEstadoChange,
  counts, estadoLabels, visibleCount, children,
}: ListToolbarProps) {
  const searchId = useId();
  const isFiltered = query.trim() !== "" || estado !== "todos";

  return (
    <div className="space-y-2">
      <div className="flex flex-col md:flex-row md:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <label htmlFor={searchId} className="sr-only">{searchLabel}</label>
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            className="w-full h-10 pl-9 pr-3 rounded-[var(--radius-md)] bg-surface border border-border text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filtrar por estado" className="inline-flex p-1 rounded-[var(--radius-md)] bg-surface-alt/70 border border-border">
            {ESTADOS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={estado === value}
                onClick={() => onEstadoChange(value)}
                className={cn(
                  "h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape",
                  estado === value ? "bg-surface text-text-primary shadow-xs font-semibold" : "text-text-secondary hover:text-text-primary",
                )}
              >
                {estadoLabels[value]}
                <span className="font-mono tabular-nums text-[11px] text-text-muted">{counts[value]}</span>
              </button>
            ))}
          </div>
          {children}
        </div>
      </div>
      <p aria-live="polite" className="text-xs text-text-muted">
        {isFiltered ? `Mostrando ${visibleCount} de ${counts.todos}` : `${counts.todos} en total`}
      </p>
    </div>
  );
}
