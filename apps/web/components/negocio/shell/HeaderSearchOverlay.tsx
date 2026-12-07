"use client";

import { ArrowUpRight, Search, X } from "lucide-react";
import type { ShellSearchItem } from "@/lib/utils/shell-navigation";

export interface HeaderSearchOverlayProps {
  isOpen: boolean;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onClose: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  results?: ShellSearchItem[];
  onSelectResult?: (href: string) => void;
}

export function HeaderSearchOverlay({
  isOpen,
  searchQuery,
  onSearchQueryChange,
  onClose,
  inputRef,
  results = [],
  onSelectResult,
}: HeaderSearchOverlayProps) {
  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 z-40 animate-in fade-in duration-150">
      <div className="h-full bg-surface/95 backdrop-blur-md px-4 sm:px-6 flex items-center gap-3">
        <Search className="w-4 h-4 text-grape shrink-0" strokeWidth={2} />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="Buscar secciones o atajos (ej. Calendario, Horarios, Suscripción)..."
          aria-label="Buscar secciones o atajos"
          className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-grape rounded px-1"
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.keyCode === 229) return;
            if (e.key === "Escape") onClose();
            if (e.key === "Enter" && results.length > 0) {
              e.preventDefault();
              onSelectResult?.(results[0].href);
            }
          }}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchQueryChange("")}
            className="text-xs text-text-muted hover:text-text-primary px-1.5 py-0.5 rounded bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
          >
            Limpiar
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-alt transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
          aria-label="Cerrar búsqueda"
        >
          <X className="w-5 h-5" strokeWidth={1.75} />
        </button>
      </div>

      <div
        className="mx-4 sm:mx-6 mt-1.5 max-w-xl rounded-lg border border-border bg-surface p-1.5 shadow-xl"
        role="listbox"
        aria-label="Resultados de navegación rápida"
      >
        {results.length > 0 ? (
          results.map((item) => (
            <button
              key={`${item.href}-${item.label}`}
              type="button"
              onClick={() => onSelectResult?.(item.href)}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-md text-left text-sm text-text-primary hover:bg-surface-alt transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
              role="option"
              aria-selected={false}
            >
              <span className="font-medium truncate">{item.label}</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-text-muted shrink-0">
                {item.category}
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </span>
            </button>
          ))
        ) : (
          <p className="px-3 py-2 text-xs text-text-muted">
            Sin secciones coincidentes para &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
        )}
      </div>
    </div>
  );
}
