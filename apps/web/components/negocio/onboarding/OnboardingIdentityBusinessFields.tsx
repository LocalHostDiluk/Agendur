"use client";

import { memo } from "react";
import { PendingBadge } from "@/components/ui/PendingBadge";
import { ZONAS_HORARIAS } from "@/lib/utils/modal-sucursal-constants";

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
          <input name="nombres" className={onboardingFieldClass} value={nombresValue} onChange={(e) => setNombres(e.target.value)} maxLength={120} required />
        </label>
        <label className={onboardingLabelClass}>
          <span>Apellidos</span>
          <input name="apellidos" className={onboardingFieldClass} value={apellidosValue} onChange={(e) => setApellidos(e.target.value)} maxLength={120} required />
        </label>
        <label className={onboardingLabelClass}>
          <span className="inline-flex items-center">
            Teléfono personal (opcional)
            <PendingBadge label="Opcional" tooltip="Dato opcional para contacto del administrador" className="ml-2" />
          </span>
          <input
            name="telefono_perfil"
            type="tel"
            inputMode="tel"
            className={`${onboardingFieldClass} font-mono tabular-nums`}
            value={telefonoPerfilValue}
            onChange={(e) => setTelefonoPerfil(e.target.value)}
            placeholder="+528112345678"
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
          <input name="nombre_negocio" className={onboardingFieldClass} value={nombreNegocioValue} onChange={(e) => setNombreNegocio(e.target.value)} maxLength={200} required />
        </label>
        <label className={onboardingLabelClass}>
          <span>Giro comercial</span>
          <input name="giro_comercial" className={onboardingFieldClass} value={giroComercialValue} onChange={(e) => setGiroComercial(e.target.value)} maxLength={200} required />
        </label>
        <label className={onboardingLabelClass}>
          <span>País (código ISO de dos letras)</span>
          <input
            name="pais"
            className={`${onboardingFieldClass} font-mono uppercase`}
            value={paisValue}
            onChange={(e) => setPais(e.target.value.toUpperCase())}
            maxLength={2}
            pattern="[A-Z]{2}"
            required
          />
        </label>
        <label className={onboardingLabelClass}>
          <span>Zona horaria IANA</span>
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
          Selecciona la zona donde opera tu negocio; no uses la zona de tu dispositivo si es distinta.
        </p>
      </section>
    </>
  );
});
