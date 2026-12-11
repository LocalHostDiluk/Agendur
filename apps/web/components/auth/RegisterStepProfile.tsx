"use client";

import { UserRound, Phone, ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  RegisterFieldError, fieldA11y, REGISTER_FOCUS_RING, REGISTER_INPUT_BASE, REGISTER_SELECT_BASE,
} from "./RegisterFieldError";

export const COUNTRY_CODES = [
  { code: "+52", label: "🇲🇽 +52", name: "México", iso: "MX" },
  { code: "+1", label: "🇺🇸 +1", name: "EE.UU.", iso: "US" },
  { code: "+57", label: "🇨🇴 +57", name: "Colombia", iso: "CO" },
  { code: "+54", label: "🇦🇷 +54", name: "Argentina", iso: "AR" },
  { code: "+56", label: "🇨🇱 +56", name: "Chile", iso: "CL" },
  { code: "+34", label: "🇪🇸 +34", name: "España", iso: "ES" },
  { code: "+51", label: "🇵🇪 +51", name: "Perú", iso: "PE" },
];

interface RegisterStepProfileProps {
  direction: number;
  nombres: string; setNombres: (val: string) => void;
  nombresError: string; setNombresError: (val: string) => void;
  apellidos: string; setApellidos: (val: string) => void;
  apellidosError: string; setApellidosError: (val: string) => void;
  codigoPais: string; setCodigoPais: (val: string) => void;
  telefono: string; setTelefono: (val: string) => void;
  phoneError: string; setPhoneError: (val: string) => void;
  onPrev: () => void;
  onNext: () => void;
}

const ICON = "w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none";

export function RegisterStepProfile(props: RegisterStepProfileProps) {
  const {
    direction, nombres, setNombres, nombresError, setNombresError,
    apellidos, setApellidos, apellidosError, setApellidosError,
    codigoPais, setCodigoPais, telefono, setTelefono, phoneError, setPhoneError, onPrev, onNext,
  } = props;

  return (
    <div className={cn("w-full space-y-4", direction >= 0 ? "auth-step-enter-next" : "auth-step-enter-prev")}>
      <div className="space-y-1.5 text-center sm:text-left">
        <h1 className="text-[26px] sm:text-[28px] font-bricolage font-semibold text-text-primary tracking-tight">Datos personales</h1>
        <p className="text-[14px] text-text-secondary">Así te verá tu equipo dentro de Agendur.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="register-nombres" className="block text-[12px] font-medium text-text-primary">Nombres</label>
          <div className="relative">
            <UserRound className={ICON} aria-hidden="true" />
            <input
              id="register-nombres" name="given-name" type="text" autoComplete="given-name" enterKeyHint="next" required
              value={nombres} onChange={(e) => { setNombres(e.target.value); if (nombresError) setNombresError(""); }}
              placeholder="Juan Carlos" maxLength={100} {...fieldA11y("register-nombres-error", nombresError)}
              className={cn(REGISTER_INPUT_BASE, "pr-3", nombresError ? "border-danger" : "border-border")}
            />
          </div>
          <RegisterFieldError id="register-nombres-error" message={nombresError} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-apellidos" className="block text-[12px] font-medium text-text-primary">Apellidos</label>
          <div className="relative">
            <UserRound className={ICON} aria-hidden="true" />
            <input
              id="register-apellidos" name="family-name" type="text" autoComplete="family-name" enterKeyHint="next" required
              value={apellidos} onChange={(e) => { setApellidos(e.target.value); if (apellidosError) setApellidosError(""); }}
              placeholder="Pérez Gómez" maxLength={100} {...fieldA11y("register-apellidos-error", apellidosError)}
              className={cn(REGISTER_INPUT_BASE, "pr-3", apellidosError ? "border-danger" : "border-border")}
            />
          </div>
          <RegisterFieldError id="register-apellidos-error" message={apellidosError} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="register-phone" className="block text-[12px] font-medium text-text-primary">Teléfono de contacto</label>
        <div className="flex gap-2">
          <select
            aria-label="Código de país" name="tel-country-code" autoComplete="tel-country-code"
            value={codigoPais} onChange={(e) => setCodigoPais(e.target.value)}
            className={cn(REGISTER_SELECT_BASE, "w-[105px] shrink-0 px-2 text-[13px]")}
          >
            {COUNTRY_CODES.map((c) => (<option key={c.code} value={c.code}>{c.label}</option>))}
          </select>
          <div className="relative flex-1">
            <Phone className={ICON} aria-hidden="true" />
            <input
              id="register-phone" name="tel-national" type="tel" inputMode="tel" autoComplete="tel-national" enterKeyHint="next" required
              value={telefono} onChange={(e) => { setTelefono(e.target.value); if (phoneError) setPhoneError(""); }}
              placeholder="55 1234 5678" maxLength={20} {...fieldA11y("register-phone-error", phoneError, "register-phone-hint")}
              className={cn(REGISTER_INPUT_BASE, "pr-3.5", phoneError ? "border-danger" : "border-border")}
            />
          </div>
        </div>
        <p id="register-phone-hint" className="text-[11px] text-text-muted">
          Lo usaremos para avisos de tu cuenta y como teléfono inicial de tu primera sucursal.
        </p>
        <RegisterFieldError id="register-phone-error" message={phoneError} className="mt-0" />
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="button" onClick={onPrev}
          className={cn("h-[40px] px-4 rounded-md border border-border bg-surface text-text-secondary hover:text-text-primary hover:bg-surface-alt font-medium text-sm transition-all flex items-center gap-1.5", REGISTER_FOCUS_RING)}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Atrás</span>
        </button>
        <button
          type="button" onClick={onNext}
          className={cn("flex-1 h-[40px] px-4 rounded-md bg-grape text-white font-medium text-sm hover:opacity-95 transition-all flex items-center justify-center gap-2", REGISTER_FOCUS_RING)}
        >
          <span>Continuar a datos del negocio</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
