"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useReordenarServicios } from "@/lib/hooks/use-negocio-mutations";
import { notify } from "@/lib/utils/toast";
import type { Servicio } from "@/lib/types";

interface ServiciosReordenarModalProps {
  isOpen: boolean;
  onClose: () => void;
  servicios: Servicio[];
}

/** Ordena el catálogo con botones subir/bajar (accesible con teclado); el portal usa el mismo orden. */
export function ServiciosReordenarModal({ isOpen, onClose, servicios }: ServiciosReordenarModalProps) {
  const [lista, setLista] = useState<Servicio[]>(servicios);
  const [abiertoCon, setAbiertoCon] = useState(servicios);
  const reordenar = useReordenarServicios();
  if (abiertoCon !== servicios) {
    setAbiertoCon(servicios);
    setLista(servicios);
  }

  const mover = (index: number, delta: number) => {
    const destino = index + delta;
    if (destino < 0 || destino >= lista.length) return;
    const next = [...lista];
    [next[index], next[destino]] = [next[destino], next[index]];
    setLista(next);
  };

  const guardar = async () => {
    try {
      await reordenar.mutateAsync({ ids: lista.map((s) => s.id) });
      notify.success("Orden guardado", "El portal de reservas mostrará los servicios en este orden.");
      onClose();
    } catch (error) {
      notify.error(error, "No se pudo guardar el orden.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Reordenar servicios" description="Este orden se usa en el panel y en el portal de reservas.">
      <ol className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
        {lista.map((servicio, index) => (
          <li key={servicio.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm">
            <span className="w-6 text-xs font-mono text-text-muted">{index + 1}</span>
            <span className="flex-1 truncate text-text-primary">{servicio.nombre}</span>
            <Button variant="ghost" size="sm" aria-label={`Subir ${servicio.nombre}`} disabled={index === 0} onClick={() => mover(index, -1)}>
              <ArrowUp className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="sm" aria-label={`Bajar ${servicio.nombre}`} disabled={index === lista.length - 1} onClick={() => mover(index, 1)}>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
        <Button size="sm" onClick={guardar} disabled={reordenar.isPending || lista.length < 2}>
          {reordenar.isPending ? "Guardando…" : "Guardar orden"}
        </Button>
      </div>
    </Modal>
  );
}
