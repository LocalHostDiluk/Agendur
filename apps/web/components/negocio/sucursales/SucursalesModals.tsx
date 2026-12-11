"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { Servicio, Sucursal } from "@/lib/types";
import type { SucursalModalDefaults } from "@/lib/utils/modal-sucursal-constants";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

const ModalNuevaSucursal = dynamic(
  () => import("../modales/ModalNuevaSucursal").then((mod) => mod.ModalNuevaSucursal),
  { ssr: false },
);

const ModalNuevoServicio = dynamic(
  () => import("../modales/ModalNuevoServicio").then((mod) => mod.ModalNuevoServicio),
  { ssr: false },
);

interface SucursalesModalsProps {
  modalSucursalOpen: boolean;
  onCloseModalSucursal: () => void;
  sucursalToEdit?: Sucursal | null;
  isFirstBranch?: boolean;
  sucursalDefaults?: SucursalModalDefaults;
  modalServicioOpen: boolean;
  onCloseModalServicio: () => void;
  servicioToEdit?: Servicio | null;
  dialogProps: ComponentProps<typeof ConfirmDialog>;
}

export function SucursalesModals({
  modalSucursalOpen,
  onCloseModalSucursal,
  sucursalToEdit,
  isFirstBranch = false,
  sucursalDefaults,
  modalServicioOpen,
  onCloseModalServicio,
  servicioToEdit,
  dialogProps,
}: SucursalesModalsProps) {
  return (
    <>
      {modalSucursalOpen ? (
        <ModalNuevaSucursal
          key={sucursalToEdit?.id ?? "new-sucursal"}
          isOpen={modalSucursalOpen}
          onClose={onCloseModalSucursal}
          sucursalToEdit={sucursalToEdit}
          isFirstBranch={isFirstBranch}
          defaults={sucursalDefaults}
        />
      ) : null}

      {modalServicioOpen ? (
        <ModalNuevoServicio
          key={servicioToEdit?.id ?? "new-servicio"}
          isOpen={modalServicioOpen}
          onClose={onCloseModalServicio}
          servicioToEdit={servicioToEdit}
        />
      ) : null}

      <ConfirmDialog {...dialogProps} />
    </>
  );
}
