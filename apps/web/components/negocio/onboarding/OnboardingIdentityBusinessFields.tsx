"use client";

import { memo } from "react";
import { ZONAS_HORARIAS } from "@/lib/utils/modal-sucursal-constants";
import { ONBOARDING_PATTERNS, PAISES_ONBOARDING, zonaSugeridaPorPais } from "@/lib/utils/onboarding-form";

export const onboardingFieldClass =
  "w-full bg-surface-alt/50 border border-border focus:border-grape focus:ring-1 focus:ring-grape rounded-[var(--radius-md)] px-3 py-2 text-sm text-text-primary placeholder:text-text-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";
export const onboardingLabelClass = "space-y-1.5 text-xs font-medium text-text-secondary";

export interface OnboardingIdentityBusinessProps {
  nombresValue: string;
  apellidosValue: string;
  telefonoPerfilValue: string;
  nombreNegocioValue: string;
  giroComercialValue: string;
  paisValue: string;
  zonaHoraria: string;
  setNombres: (val: string) => void;
  setApellidos: (val: string) => void;
  setTelefonoPerfil: (val: string) => void;
  setNombreNegocio: (val: string) => void;
  setGiroComercial: (val: string) => void;
  setPais: (val: string) => void;
  setZonaHoraria: (val: string) => void;
}

export const OnboardingIdentityBusinessFields = memo(function OnboardingIdentityBusinessFields({
  nombresValue,
  apellidosValue,
  telefonoPerfilValue,
  nombreNegocioValue,
  giroComercialValue,
  paisValue,
  zonaHoraria,
  setNombres,
  setApellidos,
  setTelefonoPerfil,
  setNombreNegocio,
  setGiroComercial,
  setPais,
  setZonaHoraria,
}: OnboardingIdentityBusinessProps) {
  const hasCustomZone = Boolean(zonaHoraria) && !ZONAS_HORARIAS.some((tz) => tz.value === zonaHoraria);

  return (
    <>
      <section
        className="bg-surface border border-border rounded-[var(--radius-md)] p-6 shadow-2xs grid gap-4 sm:grid-cols-2"
        aria-labelledby="identity-title"
      >
        <h2 id="identity-title" className="font-semibold text-base text-text-primary sm:col-span-2">
          Tu identidad
        </h2>
        <label className={onboardingLabelClass}>
          <span>Nombres</span>
          <input name="nombres" autoComplete="given-name" className={onboardingFieldClass} value={nombresValue} onChange={(e) => setNombres(e.target.value)} maxLength={120} required />
        </label>
        <label className={onboardingLabelClass}>
          <span>Apellidos</span>
          <input name="apellidos" autoComplete="family-name" className={onboardingFieldClass} value={apellidosValue} onChange={(e) => setApellidos(e.target.value)} maxLength={120} required />
        </label>
        <label className={onboardingLabelClass}>
          <span>Teléfono personal (opcional)</span>
          <input
            name="telefono_perfil"
            type="tel"
            autoComplete="tel"
            pattern={ONBOARDING_PATTERNS.telefonoPerfil}
            title="Formato internacional con código de país, ej. +52 81 1234 5678"
            inputMode="tel"
            className={`${onboardingFieldClass} font-mono tabular-nums`}
            value={telefonoPerfilValue}
            onChange={(e) => setTelefonoPerfil(e.target.value)}
            placeholder="+52 81 1234 5678"
          />
        </label>
      </section>

      <section
        className="bg-surface border border-border rounded-[var(--radius-md)] p-6 shadow-2xs grid gap-4 sm:grid-cols-2"
        aria-labelledby="business-title"
      >
        <h2 id="business-title" className="font-semibold text-base text-text-primary sm:col-span-2">
          Negocio
        </h2>
        <label className={onboardingLabelClass}>
          <span>Nombre comercial</span>
          <input name="nombre_negocio" autoComplete="organization" className={onboardingFieldClass} value={nombreNegocioValue} onChange={(e) => setNombreNegocio(e.target.value)} maxLength={200} required />
        </label>
        <label className={onboardingLabelClass}>
          <span>Giro comercial</span>
          <input name="giro_comercial" autoComplete="off" className={onboardingFieldClass} value={giroComercialValue} onChange={(e) => setGiroComercial(e.target.value)} maxLength={200} required />
        </label>
        <label className={onboardingLabelClass}>
          <span>País</span>
          <select
            name="pais"
            autoComplete="country"
            className={`select-native ${onboardingFieldClass} cursor-pointer`}
            value={paisValue}
            onChange={(e) => {
              setPais(e.target.value);
              const zona = zonaSugeridaPorPais(e.target.value);
              if (zona) setZonaHoraria(zona);
            }}
            required
          >
            {!PAISES_ONBOARDING.some((p) => p.iso === paisValue) && <option value={paisValue}>{paisValue}</option>}
            {PAISES_ONBOARDING.map((p) => (
              <option key={p.iso} value={p.iso}>{p.nombre}</option>
            ))}
          </select>
        </label>
        <label className={onboardingLabelClass}>
          <span>Zona horaria</span>
          <select
            name="zona_horaria"
            className={`select-native ${onboardingFieldClass} cursor-pointer`}
            value={zonaHoraria}
            onChange={(e) => setZonaHoraria(e.target.value)}
            required
          >
            {hasCustomZone && <option value={zonaHoraria}>{zonaHoraria}</option>}
            {ZONAS_HORARIAS.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label} ({tz.value})
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-text-muted sm:col-span-2">
          Al elegir el país sugerimos su zona horaria. Ajústala si tu negocio opera en otra; tus citas y recordatorios usarán esta hora.
        </p>
      </section>
    </>
  );
});
