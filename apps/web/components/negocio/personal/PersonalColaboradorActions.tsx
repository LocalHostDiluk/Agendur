"use client";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RowActions } from "@/components/ui/RowActions";
import type { UnifiedColaborador } from "@/lib/types";
interface PersonalColaboradorActionsProps {
  colab: UnifiedColaborador;
  esActivo: boolean;
  setActiveTab: (tab: "directorio" | "horarios") => void;
  setColaboradorAEditar: (colab: UnifiedColaborador | null) => void;
  setIsEditModalOpen: (open: boolean) => void;
  handleToggleActivo: (colab: UnifiedColaborador) => Promise<void>;
  handleEliminarColaborador: (colab: UnifiedColaborador) => Promise<void>;
}
/** Activar/desactivar vive en la columna Estado (StatusCell); aquí quedan horario, editar y eliminar. */
export function PersonalColaboradorActions({ colab, setActiveTab, setColaboradorAEditar,
  setIsEditModalOpen, handleEliminarColaborador }: PersonalColaboradorActionsProps) {
  const abrirEdicion = () => {
    setColaboradorAEditar(colab);
    setIsEditModalOpen(true);
  };
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        title="Ver horario semanal"
        aria-label={`Ver horario de ${colab.nombre}`}
        onClick={() => {
          setActiveTab("horarios");
          abrirEdicion();
        }}
        className="w-8 shrink-0 px-0!"
      >
        <CalendarDays className="w-4 h-4 text-grape" aria-hidden="true" />
      </Button>
      <RowActions
        onEdit={abrirEdicion}
        onDelete={() => handleEliminarColaborador(colab)}
        editLabel={`Editar a ${colab.nombre}`}
        deleteLabel={`Eliminar a ${colab.nombre}`}
      />
    </>
  );
}
