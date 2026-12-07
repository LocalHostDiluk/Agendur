"use client";

import React from "react";
import type { Profesional, Sucursal, Servicio } from "@/lib/types";
import { formatProfesionalOption, formatServicioOption } from "@/lib/utils/cita-manual-helpers";

export interface ModalCitaManualScheduleFieldsProps {
  sucursales: Sucursal[];
  servicios: Servicio[];
  profesionales: Profesional[];
  sucursalId: string;
  onChangeSucursal: (val: string) => void;
  servicioId: string;
  onChangeServicio: (val: string) => void;
  profesionalId: string;
  onChangeProfesional: (val: string) => void;
  fecha: string;
  onChangeFecha: (val: string) => void;
  hora: string;
  onChangeHora: (val: string) => void;
  horariosDisponibles: string[];
  isSubmitting: boolean;
}

const LABEL_CLASS = "block text-xs font-medium text-text-secondary mb-1.5";
const SELECT_CLASS =
  "select-native w-full px-3.5 py-2 rounded-md bg-surface border border-border text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape focus:border-grape focus:ring-2 focus:ring-grape-soft disabled:opacity-50 cursor-pointer";
const DATE_CLASS =
  "w-full px-3.5 py-2 rounded-md bg-surface border border-border text-sm text-text-primary font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape focus:border-grape focus:ring-2 focus:ring-grape-soft disabled:opacity-50";

export function ModalCitaManualScheduleFields({
  sucursales, servicios, profesionales, sucursalId, onChangeSucursal,
  servicioId, onChangeServicio, profesionalId, onChangeProfesional,
  fecha, onChangeFecha, hora, onChangeHora, horariosDisponibles, isSubmitting,
}: ModalCitaManualScheduleFieldsProps) {
  return (
    <>
      <div>
        <label htmlFor="manual-sucursal" className={LABEL_CLASS}>
          Sucursal <span className="text-danger">*</span>
        </label>
        <select
          id="manual-sucursal"
          value={sucursalId}
          onChange={(e) => onChangeSucursal(e.target.value)}
          disabled={isSubmitting || sucursales.length === 0}
          required
          className={SELECT_CLASS}
        >
          {sucursales.length === 0 ? (
            <option value="" disabled>No hay sucursales disponibles</option>
          ) : (
            sucursales.map((suc) => (
              <option key={suc.id} value={suc.id}>
                {suc.nombre}{suc.es_matriz ? " (Matriz)" : ""}{!suc.activa ? " (Inactiva)" : ""}
              </option>
            ))
          )}
        </select>
      </div>

      <div>
        <label htmlFor="manual-servicio" className={LABEL_CLASS}>
          Servicio <span className="text-danger">*</span>
        </label>
        <select
          id="manual-servicio"
          value={servicioId}
          onChange={(e) => onChangeServicio(e.target.value)}
          disabled={isSubmitting || servicios.length === 0}
          required
          className={SELECT_CLASS}
        >
          {servicios.length === 0 ? (
            <option value="" disabled>No hay servicios disponibles</option>
          ) : (
            servicios.map((serv) => (
              <option key={serv.id} value={serv.id}>{formatServicioOption(serv)}</option>
            ))
          )}
        </select>
      </div>

      <div>
        <label htmlFor="manual-profesional" className={LABEL_CLASS}>
          Profesional <span className="text-danger">*</span>
        </label>
        <select
          id="manual-profesional"
          value={profesionalId}
          onChange={(e) => onChangeProfesional(e.target.value)}
          disabled={isSubmitting || profesionales.length === 0}
          required
          className={SELECT_CLASS}
        >
          {profesionales.length === 0 ? (
            <option value="" disabled>Sin profesionales disponibles para este servicio</option>
          ) : (
            profesionales.map((prof) => (
              <option key={prof.id} value={prof.id}>{formatProfesionalOption(prof)}</option>
            ))
          )}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="manual-fecha" className={LABEL_CLASS}>
            Fecha <span className="text-danger">*</span>
          </label>
          <input
            id="manual-fecha"
            type="date"
            required
            value={fecha}
            onChange={(e) => onChangeFecha(e.target.value)}
            disabled={isSubmitting}
            className={DATE_CLASS}
          />
        </div>
        <div>
          <label htmlFor="manual-hora" className={LABEL_CLASS}>
            Hora <span className="text-danger">*</span>
          </label>
          <select
            id="manual-hora"
            value={hora}
            onChange={(e) => onChangeHora(e.target.value)}
            disabled={isSubmitting || horariosDisponibles.length === 0}
            required
            className={`${SELECT_CLASS} font-mono`}
          >
            {horariosDisponibles.length === 0 ? (
              <option value="" disabled>Sin horarios disponibles</option>
            ) : (
              horariosDisponibles.map((slot) => (
                <option key={slot} value={slot}>{slot} hrs</option>
              ))
            )}
          </select>
        </div>
      </div>
    </>
  );
}
