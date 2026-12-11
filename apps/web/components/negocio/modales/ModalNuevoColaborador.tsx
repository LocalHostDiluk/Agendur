"use client";

import type { Sucursal, Servicio } from "@/lib/types";
import type { ColaboradorCreadoPayload } from "@/lib/utils/modal-colaborador-constants";
import { useModalColaboradorCreate } from "@/lib/hooks/use-modal-colaborador-create";
import { ColaboradorModalShell } from "./ColaboradorModalShell";
import { ColaboradorModalBasicFields } from "./ColaboradorModalBasicFields";
import { ColaboradorModalHorarioField } from "./ColaboradorModalHorarioField";
import { ColaboradorModalServiciosField } from "./ColaboradorModalServiciosField";

export type { ColaboradorCreadoPayload };

export interface ModalNuevoColaboradorProps {
  isOpen: boolean;
  onClose: () => void;
  sucursales: Sucursal[];
  servicios: Servicio[];
  onColaboradorCreado?: (colaborador: ColaboradorCreadoPayload) => void;
}

export function ModalNuevoColaborador({
  isOpen, onClose, sucursales, servicios, onColaboradorCreado,
}: ModalNuevoColaboradorProps) {
  const form = useModalColaboradorCreate({ sucursales, servicios, onClose, onColaboradorCreado });

  return (
    <ColaboradorModalShell
      isOpen={isOpen} onClose={onClose}
      title="Registrar Colaborador"
      description="Crea su cuenta de acceso, asígnale sede, horario y servicios."
      onSubmit={form.handleSubmit} isPending={form.isPending}
      submitLabel="Registrar Colaborador" pendingLabel="Registrando…"
    >
      <ColaboradorModalBasicFields
        idPrefix="colaborador" rolLabel="Cargo"
        nombre={form.nombre} onChangeNombre={form.setNombre}
        apellido={form.apellido} onChangeApellido={form.setApellido}
        sucursalId={form.sucursalId} onChangeSucursalId={form.setSucursalId}
        sucursales={sucursales} rol={form.rol} onChangeRol={form.setRol}
        telefono={form.telefono} onChangeTelefono={form.setTelefono}
        email={form.email} onChangeEmail={form.setEmail}
        password={form.password} onChangePassword={form.setPassword}
      />
      <ColaboradorModalHorarioField
        diasLaborables={form.diasLaborables} onToggleDia={form.toggleDia} onSetDias={form.setDiasLaborables}
        horaInicio={form.horaInicio} onChangeHoraInicio={form.setHoraInicio}
        horaFin={form.horaFin} onChangeHoraFin={form.setHoraFin}
      />
      <ColaboradorModalServiciosField
        label="Servicios que atiende"
        emptyText="No hay servicios creados en el catálogo. Podrás asignarlos más adelante."
        servicios={servicios} selectedServicios={form.selectedServicios}
        onToggleServicio={form.toggleServicio} onSelectAll={form.selectAllServicios}
      />
    </ColaboradorModalShell>
  );
}
