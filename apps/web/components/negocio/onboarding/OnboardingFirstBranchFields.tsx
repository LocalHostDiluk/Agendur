"use client";

import { memo } from "react";
import { ONBOARDING_PATTERNS } from "@/lib/utils/onboarding-form";
import {
  onboardingFieldClass,
  onboardingLabelClass,
} from "./OnboardingIdentityBusinessFields";

export interface OnboardingFirstBranchProps {
  nombreSucursal: string;
  telefonoSucursal: string;
  direccion: string;
  ciudad: string;
  estadoProvincia: string;
  codigoPostal: string;
  setNombreSucursal: (val: string) => void;
  setTelefonoSucursal: (val: string) => void;
  setDireccion: (val: string) => void;
  setCiudad: (val: string) => void;
  setEstadoProvincia: (val: string) => void;
  setCodigoPostal: (val: string) => void;
}

export const OnboardingFirstBranchFields = memo(function OnboardingFirstBranchFields({
  nombreSucursal,
  telefonoSucursal,
  direccion,
  ciudad,
  estadoProvincia,
  codigoPostal,
  setNombreSucursal,
  setTelefonoSucursal,
  setDireccion,
  setCiudad,
  setEstadoProvincia,
  setCodigoPostal,
}: OnboardingFirstBranchProps) {
  return (
    <section
      className="bg-surface border border-border rounded-[var(--radius-md)] p-6 shadow-2xs grid gap-4 sm:grid-cols-2"
      aria-labelledby="branch-title"
    >
      <h2 id="branch-title" className="font-semibold text-base text-text-primary sm:col-span-2">
        Primera sucursal
      </h2>
      <label className={onboardingLabelClass}>
        <span>Nombre de la sucursal</span>
        <input
          name="nombre_sucursal"
          autoComplete="off"
          className={onboardingFieldClass}
          value={nombreSucursal}
          onChange={(e) => setNombreSucursal(e.target.value)}
          placeholder="Ej. Sucursal Centro"
          maxLength={120}
          required
        />
      </label>
      <label className={onboardingLabelClass}>
        <span>Teléfono de la sucursal (con código de país)</span>
        <input
          name="telefono_sucursal"
          type="tel"
          autoComplete="tel"
          pattern={ONBOARDING_PATTERNS.telefonoSucursal}
          title="Formato internacional con código de país, ej. +52 81 1234 5678"
          inputMode="tel"
          className={`${onboardingFieldClass} font-mono tabular-nums`}
          value={telefonoSucursal}
          onChange={(e) => setTelefonoSucursal(e.target.value)}
          placeholder="+52 81 1234 5678"
          required
        />
      </label>
      <label className={onboardingLabelClass}>
        <span>Dirección</span>
        <input
          name="direccion"
          autoComplete="address-line1"
          className={onboardingFieldClass}
          value={direccion}
          onChange={(e) => setDireccion(e.target.value)}
          placeholder="Ej. Av. Reforma 100"
          maxLength={250}
          required
        />
      </label>
      <label className={onboardingLabelClass}>
        <span>Ciudad</span>
        <input
          name="ciudad"
          autoComplete="address-level2"
          className={onboardingFieldClass}
          value={ciudad}
          onChange={(e) => setCiudad(e.target.value)}
          placeholder="Ej. Monterrey"
          maxLength={120}
          required
        />
      </label>
      <label className={onboardingLabelClass}>
        <span>Estado o provincia</span>
        <input
          name="estado_provincia"
          autoComplete="address-level1"
          className={onboardingFieldClass}
          value={estadoProvincia}
          onChange={(e) => setEstadoProvincia(e.target.value)}
          placeholder="Ej. Nuevo León"
          maxLength={120}
          required
        />
      </label>
      <label className={onboardingLabelClass}>
        <span>Código postal</span>
        <input
          name="codigo_postal"
          autoComplete="postal-code"
          pattern={ONBOARDING_PATTERNS.codigoPostal}
          title="Entre 3 y 10 letras o números"
          className={`${onboardingFieldClass} font-mono tabular-nums`}
          value={codigoPostal}
          onChange={(e) => setCodigoPostal(e.target.value)}
          placeholder="Ej. 64000"
          maxLength={10}
          required
        />
      </label>
      <p className="text-xs text-text-muted sm:col-span-2">
        Esta sede iniciará con horario base de Lunes a Sábado (09:00–18:00), editable después en Sucursales.
      </p>
    </section>
  );
});
