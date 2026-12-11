"use client";

import type { Sucursal, Servicio, UnifiedColaborador } from "@/lib/types";
import { useModalColaboradorEdit } from "@/lib/hooks/use-modal-colaborador-edit";
import { ColaboradorModalShell } from "./ColaboradorModalShell";
import { ColaboradorModalBasicFields } from "./ColaboradorModalBasicFields";
import { ColaboradorModalAvatarField, ColaboradorModalEstadoField } from "./ColaboradorModalEditExtras";
import { ColaboradorModalHorarioField } from "./ColaboradorModalHorarioField";
import { ColaboradorModalServiciosField } from "./ColaboradorModalServiciosField";

export interface ModalEditarColaboradorProps {
  isOpen: boolean;
  onClose: () => void;
  colaborador: UnifiedColaborador;
  sucursales: Sucursal[];
  servicios: Servicio[];
  onColaboradorActualizado?: (colaborador: UnifiedColaborador) => void;
}

export function ModalEditarColaborador({
  isOpen, onClose, colaborador, sucursales, servicios, onColaboradorActualizado,
}: ModalEditarColaboradorProps) {
  const form = useModalColaboradorEdit({ colaborador, sucursales, servicios, onClose, onColaboradorActualizado });
  const nombreCompleto = `${colaborador.nombre} ${colaborador.apellido ?? ""}`.trim();

  return (
    <ColaboradorModalShell
      isOpen={isOpen} onClose={onClose}
      title={`Editar a ${nombreCompleto}`}
      description="Perfil, sede, horario semanal y servicios que atiende."
      onSubmit={form.handleSubmit} isPending={form.isPending}
      submitLabel="Guardar Cambios" pendingLabel="Guardando…"
    >
      <ColaboradorModalEstadoField activo={form.activo} onChangeActivo={form.setActivo} />
      <ColaboradorModalBasicFields
        idPrefix="edit-colaborador" rolLabel="Cargo"
        nombre={form.nombre} onChangeNombre={form.setNombre}
        apellido={form.apellido} onChangeApellido={form.setApellido}
        sucursalId={form.sucursalId} onChangeSucursalId={form.setSucursalId}
        sucursales={sucursales} rol={form.rol} onChangeRol={form.setRol}
        telefono={form.telefono} onChangeTelefono={form.setTelefono}
        email={form.email} onChangeEmail={form.setEmail}
        afterNameSlot={
          <ColaboradorModalAvatarField
            avatarUrl={form.avatarUrl} nombre={form.nombre}
            sucursalId={form.sucursalId} colaboradorId={colaborador.id}
            onUploaded={form.setAvatarUrl}
          />
        }
      />
      <ColaboradorModalHorarioField
        diasLaborables={form.diasLaborables} onToggleDia={form.toggleDia} onSetDias={form.setDiasLaborables}
        horaInicio={form.horaInicio} onChangeHoraInicio={form.setHoraInicio}
        horaFin={form.horaFin} onChangeHoraFin={form.setHoraFin}
      />
      <ColaboradorModalServiciosField
        label="Servicios que atiende" emptyText="No hay servicios creados en el catálogo."
        servicios={servicios} selectedServicios={form.selectedServicios}
        onToggleServicio={form.toggleServicio} onSelectAll={form.selectAllServicios}
      />
    </ColaboradorModalShell>
  );
}
