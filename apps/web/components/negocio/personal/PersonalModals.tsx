"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { Sucursal, Servicio, UnifiedColaborador } from "@/lib/types";
import type { usePersonalActions } from "@/lib/hooks/use-personal-actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PersonalRolesModal } from "./PersonalRolesModal";
import { PersonalRolesEditor } from "./PersonalRolesEditor";

const ModalNuevoColaborador = dynamic(
  () => import("../modales/ModalNuevoColaborador").then((mod) => mod.ModalNuevoColaborador),
  { ssr: false },
);

const ModalEditarColaborador = dynamic(
  () => import("../modales/ModalEditarColaborador").then((mod) => mod.ModalEditarColaborador),
  { ssr: false },
);

interface PersonalModalsProps {
  isPermisosModalOpen: boolean; setIsPermisosModalOpen: (open: boolean) => void;
  isModalOpen: boolean; setIsModalOpen: (open: boolean) => void;
  isEditModalOpen: boolean; setIsEditModalOpen: (open: boolean) => void;
  colaboradorAEditar: UnifiedColaborador | null;
  setColaboradorAEditar: (colab: UnifiedColaborador | null) => void;
  sucursales: Sucursal[]; servicios: Servicio[];
  handleColaboradorCreado: ReturnType<typeof usePersonalActions>["handleColaboradorCreado"];
  handleColaboradorActualizado: ReturnType<typeof usePersonalActions>["handleColaboradorActualizado"];
  dialogProps: ComponentProps<typeof ConfirmDialog>;
}

export function PersonalModals({ isPermisosModalOpen, setIsPermisosModalOpen, isModalOpen,
  setIsModalOpen, isEditModalOpen, setIsEditModalOpen, colaboradorAEditar, setColaboradorAEditar,
  sucursales, servicios, handleColaboradorCreado, handleColaboradorActualizado, dialogProps }: PersonalModalsProps) {
  return (
    <>
      {isPermisosModalOpen ? (
        <PersonalRolesModal
          isOpen={isPermisosModalOpen}
          onClose={() => setIsPermisosModalOpen(false)}
        >
          <PersonalRolesEditor />
        </PersonalRolesModal>
      ) : null}

      {isModalOpen ? (
        <ModalNuevoColaborador
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          sucursales={sucursales}
          servicios={servicios}
          onColaboradorCreado={handleColaboradorCreado}
        />
      ) : null}

      {isEditModalOpen && colaboradorAEditar ? (
        <ModalEditarColaborador
          key={colaboradorAEditar.id}
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setColaboradorAEditar(null);
          }}
          colaborador={colaboradorAEditar}
          sucursales={sucursales}
          servicios={servicios}
          onColaboradorActualizado={handleColaboradorActualizado}
        />
      ) : null}

      <ConfirmDialog {...dialogProps} />
    </>
  );
}
