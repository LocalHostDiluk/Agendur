"use client";

import { ModalNuevaCitaManual } from "@/components/negocio/modales/ModalNuevaCitaManual";
import { useServicios, useSucursales } from "@/lib/hooks/use-negocio-queries";

export interface NegocioAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NegocioAppointmentModal({
  isOpen,
  onClose,
}: NegocioAppointmentModalProps) {
  const { data: sucursalesData } = useSucursales();
  const { data: serviciosData } = useServicios();

  return (
    <ModalNuevaCitaManual
      isOpen={isOpen}
      onClose={onClose}
      sucursales={sucursalesData?.sucursales ?? []}
      servicios={serviciosData?.servicios ?? []}
    />
  );
}
