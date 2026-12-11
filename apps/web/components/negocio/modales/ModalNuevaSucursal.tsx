"use client";

import React from "react";
import { X, Loader2, Clock } from "lucide-react";
import type { Sucursal } from "@/lib/types";
import { useModalEscapeAndScrollLock } from "@/lib/hooks/use-modal-colaborador-escape";
import { useModalSucursalForm } from "@/lib/hooks/use-modal-sucursal-form";
import { COLABORADOR_DIAS_SEMANA, COLABORADOR_HORAS_OPCIONES } from "@/lib/utils/modal-colaborador-constants";
import type { SucursalModalDefaults } from "@/lib/utils/modal-sucursal-constants";
import { SucursalModalFields } from "./SucursalModalFields";

export interface ModalNuevaSucursalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  sucursalToEdit?: Sucursal | null;
  isFirstBranch?: boolean;
  defaults?: SucursalModalDefaults;
}

export function ModalNuevaSucursal({
  isOpen,
  onClose,
  onSuccess,
  sucursalToEdit,
  isFirstBranch = false,
  defaults,
}: ModalNuevaSucursalProps) {
  const form = useModalSucursalForm({ onClose, onSuccess, sucursalToEdit, isFirstBranch, defaults });
  const handleClose = () => { form.resetForm(); onClose(); };
  useModalEscapeAndScrollLock(isOpen, handleClose);

  if (!isOpen) return null;

  const isEditing = Boolean(sucursalToEdit);
  const horasOpciones = COLABORADOR_HORAS_OPCIONES.includes(form.horaApertura) && COLABORADOR_HORAS_OPCIONES.includes(form.horaCierre)
    ? COLABORADOR_HORAS_OPCIONES
    : Array.from(new Set([...COLABORADOR_HORAS_OPCIONES, form.horaApertura, form.horaCierre])).sort();

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      onClick={(e) => { if (e.target === e.currentTarget && !form.isSubmitting) handleClose(); }}
      role="presentation"
    >
      <div
        role="dialog" aria-modal="true" aria-labelledby="modal-nueva-sucursal-title"
        className="modal-panel-animate surface-overlay-depth relative w-full max-w-lg bg-surface border border-border rounded-2xl shadow-xl overflow-hidden transform transition-all text-text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-5 sm:p-6 border-b border-border bg-surface">
          <div>
            <h2 id="modal-nueva-sucursal-title" className="heading-balance text-xl sm:text-2xl font-bricolage font-bold tracking-tight text-text-primary">
              {isEditing ? "Editar Sucursal" : "Nueva Sucursal"}
            </h2>
            <p className="prose-pretty text-xs sm:text-sm text-text-secondary mt-1">
              {isEditing ? "Actualiza los datos de la sede y su horario semanal." : "Registra una nueva sede para asignar personal y habilitar horarios."}
            </p>
          </div>
          <button
            type="button" onClick={handleClose} disabled={form.isSubmitting} aria-label="Cerrar modal"
            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-alt transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape disabled:opacity-50 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={form.handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto scroll-shadows-y max-h-[calc(100dvh-11rem)]">
          <SucursalModalFields
            nombre={form.nombre} onChangeNombre={form.setNombre}
            direccion={form.direccion} onChangeDireccion={form.setDireccion}
            ciudad={form.ciudad} onChangeCiudad={form.setCiudad}
            estadoProvincia={form.estadoProvincia} onChangeEstadoProvincia={form.setEstadoProvincia}
            codigoPostal={form.codigoPostal} onChangeCodigoPostal={form.setCodigoPostal}
            telefono={form.telefono} onChangeTelefono={form.setTelefono}
            zonaHoraria={form.zonaHoraria} onChangeZonaHoraria={form.setZonaHoraria}
            isFirstBranch={isFirstBranch && !isEditing}
            isSubmitting={form.isSubmitting}
          />

          {isEditing && (
            <div className="p-4 bg-surface-alt border border-border rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-grape" aria-hidden="true" />
                  <span>Horario Semanal de la Sucursal</span>
                </span>
                {form.isScheduleLoading && <span className="text-[11px] text-text-muted">Cargando horario…</span>}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Días de apertura">
                {COLABORADOR_DIAS_SEMANA.map((d) => {
                  const isOpenDay = form.diasApertura.includes(d.dia);
                  return (
                    <button
                      key={d.dia} type="button" disabled={form.isSubmitting}
                      aria-pressed={isOpenDay} aria-label={`${d.label}: ${isOpenDay ? "abierto" : "cerrado"}`}
                      onClick={() => form.toggleDia(d.dia)}
                      className={`size-8 rounded-lg text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape cursor-pointer disabled:opacity-50 ${
                        isOpenDay ? "bg-grape text-white shadow-xs" : "bg-surface border border-border text-text-muted hover:text-text-primary"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                {[
                  { id: "sucursal-horario-apertura", label: "Apertura", value: form.horaApertura, onChange: form.setHoraApertura },
                  { id: "sucursal-horario-cierre", label: "Cierre", value: form.horaCierre, onChange: form.setHoraCierre },
                ].map((item) => (
                  <div key={item.id}>
                    <label htmlFor={item.id} className="text-[11px] text-text-secondary block mb-1">{item.label}</label>
                    <select
                      id={item.id} value={item.value} disabled={form.isSubmitting}
                      onChange={(e) => item.onChange(e.target.value)}
                      className="select-native w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-xs font-mono text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape focus:ring-2 focus:ring-grape min-h-[38px] cursor-pointer"
                    >
                      {horasOpciones.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border mt-6">
            <button
              type="button" onClick={handleClose} disabled={form.isSubmitting}
              className="px-4 py-2 text-sm font-medium rounded-lg text-text-secondary bg-surface border border-border hover:bg-surface-alt transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit" disabled={form.isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-medium rounded-lg text-white bg-grape hover:opacity-95 active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-xs"
            >
              {form.isSubmitting ? (
                <><Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} /><span>Guardando...</span></>
              ) : (
                <span>{isEditing ? "Guardar Cambios" : "Crear Sucursal"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
