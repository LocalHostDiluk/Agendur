"use client";

import type { ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "./Button";

interface RowActionsProps {
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel: string;
  deleteLabel: string;
  /** Acciones secundarias que van entre Editar y Eliminar. */
  children?: ReactNode;
}

/** Acciones de fila: Editar con texto (acción principal) y Eliminar como icono destructivo. */
export function RowActions({ onEdit, onDelete, editLabel, deleteLabel, children }: RowActionsProps) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      {onEdit && (
        <Button type="button" variant="outline" size="sm" onClick={onEdit} aria-label={editLabel} className="gap-1.5">
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Editar</span>
        </Button>
      )}
      {children}
      {onDelete && (
        <Button type="button" variant="danger" size="sm" onClick={onDelete} aria-label={deleteLabel} title={deleteLabel} className="w-8 shrink-0 px-0!">
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
