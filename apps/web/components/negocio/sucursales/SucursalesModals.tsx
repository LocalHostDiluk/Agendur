"use client";

import type { ComponentProps } from "react";
import type { Servicio, Sucursal } from "@/lib/types";
import { ModalNuevaSucursal } from "../modales/ModalNuevaSucursal";
import { ModalNuevoServicio } from "../modales/ModalNuevoServicio";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface SucursalesModalsProps {
  modalSucursalOpen: boolean;
  onCloseModalSucursal: () => void;
  sucursalToEdit?: Sucursal | null;
  modalServicioOpen: boolean;
  onCloseModalServicio: () => void;
  servicioToEdit?: Servicio | null;
  dialogProps: ComponentProps<typeof ConfirmDialog>;
}

export function SucursalesModals({
  modalSucursalOpen,
  onCloseModalSucursal,
  sucursalToEdit,
  modalServicioOpen,
  onCloseModalServicio,
  servicioToEdit,
  dialogProps,
}: SucursalesModalsProps) {
  return (
    <>
      <ModalNuevaSucursal
        key={sucursalToEdit?.id ?? "new-sucursal"}
        isOpen={modalSucursalOpen}
        onClose={onCloseModalSucursal}
        sucursalToEdit={sucursalToEdit}
      />

      <ModalNuevoServicio
        key={servicioToEdit?.id ?? "new-servicio"}
        isOpen={modalServicioOpen}
        onClose={onCloseModalServicio}
        servicioToEdit={servicioToEdit}
      />

      <ConfirmDialog {...dialogProps} />
    </>
  );
}
