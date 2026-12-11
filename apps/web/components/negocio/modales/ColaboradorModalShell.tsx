"use client";

import type { FormEvent, ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface ColaboradorModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isPending: boolean;
  submitLabel: string;
  pendingLabel: string;
  children: ReactNode;
}

/**
 * Contenedor común de los modales de personal sobre el <dialog> nativo (Modal):
 * foco atrapado, Esc, fondo inerte y retorno de foco los da el navegador.
 * El pie con las acciones queda fijo al hacer scroll.
 */
export function ColaboradorModalShell({
  isOpen, onClose, title, description, onSubmit, isPending, submitLabel, pendingLabel, children,
}: ColaboradorModalShellProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} description={description} className="max-w-2xl!">
      <form onSubmit={onSubmit} className="space-y-6" aria-label={title}>
        {children}
        <div className="sticky z-2 -bottom-4 sm:-bottom-6 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 px-4 sm:px-6 py-3 bg-surface border-t border-border flex items-center justify-end gap-2.5">
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="submit" isLoading={isPending}>{isPending ? pendingLabel : submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}
