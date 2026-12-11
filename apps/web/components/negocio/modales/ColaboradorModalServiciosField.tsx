"use client";

import { Sparkles } from "lucide-react";
import type { Servicio } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ColaboradorModalSection } from "./ColaboradorModalSection";

interface ColaboradorModalServiciosFieldProps {
  label: string;
  emptyText: string;
  servicios: Servicio[];
  selectedServicios: string[];
  onToggleServicio: (id: string) => void;
  onSelectAll: () => void;
}

/** Servicios como casillas nativas (checkbox) dentro de tarjetas clicables. */
export function ColaboradorModalServiciosField({
  label, emptyText, servicios, selectedServicios, onToggleServicio, onSelectAll,
}: ColaboradorModalServiciosFieldProps) {
  const todos = servicios.length > 0 && selectedServicios.length === servicios.length;
  return (
    <ColaboradorModalSection title={label} icon={<Sparkles className="w-4 h-4 text-grape" aria-hidden="true" />}>
      {servicios.length === 0 ? (
        <p className="text-xs text-text-muted italic">{emptyText}</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-text-secondary" aria-live="polite">
              {selectedServicios.length} de {servicios.length} seleccionados
            </p>
            <button
              type="button" onClick={onSelectAll}
              className="text-xs font-semibold text-grape hover:underline rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape cursor-pointer"
            >
              {todos ? "Quitar todos" : "Seleccionar todos"}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto overscroll-contain p-0.5">
            {servicios.map((serv) => {
              const isChecked = selectedServicios.includes(serv.id);
              return (
                <label
                  key={serv.id}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
                    isChecked ? "bg-grape-soft border-grape/40" : "bg-surface border-border hover:bg-surface-alt",
                  )}
                >
                  <input
                    type="checkbox" name="servicios" value={serv.id} checked={isChecked}
                    onChange={() => onToggleServicio(serv.id)}
                    className="size-4 shrink-0 accent-grape cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-text-primary truncate">{serv.nombre}</span>
                    <span className="block text-[11px] font-mono tabular-nums text-text-muted">
                      {serv.duracion_minutos} min · ${Number(serv.precio).toLocaleString("es-MX")} MXN
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </>
      )}
    </ColaboradorModalSection>
  );
}
