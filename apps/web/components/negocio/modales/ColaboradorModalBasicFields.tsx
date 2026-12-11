"use client";

import React from "react";
import { IdCard, Store } from "lucide-react";
import type { Sucursal } from "@/lib/types";
import { COLABORADOR_ROLES } from "@/lib/utils/modal-colaborador-constants";
import { ColaboradorModalSection } from "./ColaboradorModalSection";

interface ColaboradorModalBasicFieldsProps {
  idPrefix: string;
  rolLabel: string;
  nombre: string;
  onChangeNombre: (val: string) => void;
  apellido: string;
  onChangeApellido: (val: string) => void;
  sucursalId: string;
  onChangeSucursalId: (val: string) => void;
  sucursales: Sucursal[];
  rol: string;
  onChangeRol: (val: string) => void;
  telefono: string;
  onChangeTelefono: (val: string) => void;
  email: string;
  onChangeEmail: (val: string) => void;
  /** Solo al registrar: sin este handler no se muestra el campo de contraseña. */
  password?: string;
  onChangePassword?: (val: string) => void;
  afterNameSlot?: React.ReactNode;
}

const LABEL_CLS = "text-xs font-semibold text-text-secondary";
const INPUT_CLS = "w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape user-invalid:border-danger";
const ROL_HINT = "El cargo es una etiqueta visible para tus clientes; el acceso al panel se gestiona en Roles y Permisos.";

export function ColaboradorModalBasicFields({
  idPrefix, rolLabel, nombre, onChangeNombre, apellido, onChangeApellido,
  sucursalId, onChangeSucursalId, sucursales, rol, onChangeRol,
  telefono, onChangeTelefono, email, onChangeEmail, password = "", onChangePassword,
  afterNameSlot,
}: ColaboradorModalBasicFieldsProps) {
  const id = (campo: string) => `${idPrefix}-${campo}`;
  return (
    <>
      <ColaboradorModalSection title="Datos personales" icon={<IdCard className="w-4 h-4 text-grape" aria-hidden="true" />}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor={id("nombre")} className={LABEL_CLS}>Nombre <span aria-hidden="true">*</span></label>
            <input id={id("nombre")} name="nombre" type="text" required autoComplete="off" value={nombre}
              onChange={(e) => onChangeNombre(e.target.value)} placeholder="Ej. Carlos" className={INPUT_CLS} />
          </div>
          <div className="space-y-1">
            <label htmlFor={id("apellido")} className={LABEL_CLS}>Apellido <span aria-hidden="true">*</span></label>
            <input id={id("apellido")} name="apellido" type="text" required autoComplete="off" value={apellido}
              onChange={(e) => onChangeApellido(e.target.value)} placeholder="Ej. Mendoza" className={INPUT_CLS} />
          </div>
          <div className="space-y-1">
            <label htmlFor={id("telefono")} className={LABEL_CLS}>Teléfono</label>
            <input id={id("telefono")} name="telefono" type="tel" inputMode="tel" autoComplete="off" value={telefono}
              onChange={(e) => onChangeTelefono(e.target.value)} placeholder="+52 55 1234 5678" className={`${INPUT_CLS} font-mono tabular-nums`} />
          </div>
          <div className="space-y-1">
            <label htmlFor={id("email")} className={LABEL_CLS}>Correo electrónico</label>
            <input id={id("email")} name="email" type="email" required={Boolean(onChangePassword)} inputMode="email" autoComplete="off" spellCheck={false} autoCapitalize="none" value={email}
              onChange={(e) => onChangeEmail(e.target.value)} placeholder="colaborador@negocio.com" className={INPUT_CLS} />
          </div>
          {onChangePassword && (
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor={id("password")} className={LABEL_CLS}>Contraseña de acceso</label>
              <input id={id("password")} name="password" type="password" autoComplete="new-password" minLength={6} required value={password}
                onChange={(e) => onChangePassword(e.target.value)} aria-describedby={id("password-hint")} className={INPUT_CLS} />
              <p id={id("password-hint")} className="text-[11px] text-text-muted">
                Mínimo 6 caracteres. Con este correo y contraseña la persona podrá iniciar sesión.
              </p>
            </div>
          )}
        </div>
        {afterNameSlot}
      </ColaboradorModalSection>

      <ColaboradorModalSection title="Sede y cargo" icon={<Store className="w-4 h-4 text-grape" aria-hidden="true" />}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor={id("sucursal")} className={LABEL_CLS}>Sucursal <span aria-hidden="true">*</span></label>
            <select id={id("sucursal")} name="sucursal" required value={sucursalId}
              onChange={(e) => onChangeSucursalId(e.target.value)} className={`select-native ${INPUT_CLS}`}>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}{s.es_matriz ? " (Matriz)" : ""}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor={id("rol")} className={LABEL_CLS}>{rolLabel}</label>
            <select id={id("rol")} name="cargo" value={rol} onChange={(e) => onChangeRol(e.target.value)}
              aria-describedby={id("rol-hint")} className={`select-native ${INPUT_CLS}`}>
              {COLABORADOR_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
        </div>
        <p id={id("rol-hint")} className="text-[11px] text-text-muted">{ROL_HINT}</p>
      </ColaboradorModalSection>
    </>
  );
}
