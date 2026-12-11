"use client";

import { useId, useState } from "react";
import { Search, UserCheck, Ban } from "lucide-react";
import { useBuscarClientes } from "@/lib/hooks/use-buscar-clientes";
import type { ClienteBusquedaItem } from "@/lib/types";

export interface ModalCitaManualClientSearchProps {
  onSelectCliente: (cliente: ClienteBusquedaItem) => void;
  isDisabled?: boolean;
}

export function ModalCitaManualClientSearch({
  onSelectCliente,
  isDisabled = false,
}: ModalCitaManualClientSearchProps) {
  const inputId = useId();
  const listId = useId();
  const [term, setTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const searchQuery = useBuscarClientes(term, isOpen && !isDisabled);
  const clientes = searchQuery.data?.clientes ?? [];

  const handleSelect = (cliente: ClienteBusquedaItem) => {
    if (cliente.bloqueado || isDisabled) return;
    onSelectCliente(cliente);
    setTerm([cliente.nombre, cliente.apellido].filter(Boolean).join(" "));
    setIsOpen(false);
  };

  return (
    <search className="relative space-y-1.5 pb-1 border-b border-border/70">
      <label htmlFor={inputId} className="block text-xs font-medium text-text-secondary">
        Buscar cliente existente <span className="text-text-muted text-[11px]">(opcional)</span>
      </label>
      <div className="relative">
        <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          value={term}
          disabled={isDisabled}
          aria-expanded={isOpen}
          aria-controls={isOpen ? listId : undefined}
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Nombre, teléfono o correo para autocompletar…"
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 180)}
          onChange={(e) => {
            setTerm(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          className="w-full min-h-[40px] pl-9 pr-3.5 py-2 rounded-md bg-surface-alt/60 border border-border text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape focus:border-grape"
        />
      </div>

      {isOpen && (
        <div
          id={listId}
          role="listbox"
          aria-label="Coincidencias de clientes"
          className="absolute z-20 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-border bg-surface shadow-lg divide-y divide-border/60"
        >
          {searchQuery.isLoading ? (
            <p className="px-3 py-2.5 text-xs text-text-muted">Buscando clientes…</p>
          ) : clientes.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-text-muted">
              Sin coincidencias. Puedes capturar los datos abajo para registrarlo.
            </p>
          ) : (
            clientes.map((c) => {
              const fullName = [c.nombre, c.apellido].filter(Boolean).join(" ");
              const contact = [c.telefono, c.email].filter(Boolean).join(" · ");
              return (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  disabled={c.bloqueado}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(c);
                  }}
                  className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-surface-alt transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-text-primary truncate">{fullName}</p>
                    {contact && <p className="text-[11px] font-mono text-text-muted truncate">{contact}</p>}
                  </div>
                  {c.bloqueado ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-danger-soft text-[var(--danger-text)] text-[10px] font-semibold shrink-0">
                      <Ban className="w-3 h-3" aria-hidden="true" />
                      Bloqueado
                    </span>
                  ) : (
                    <UserCheck className="w-4 h-4 text-grape shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </search>
  );
}
