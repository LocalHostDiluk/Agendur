"use client";

import { Building2, MapPin, Loader2, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import TurnstileWidget from "@/components/security/TurnstileWidget";
import { RegisterSucursalesSelector, type SucursalesOption } from "./RegisterSucursalesSelector";
import {
  RegisterFieldError, fieldA11y, REGISTER_FOCUS_RING, REGISTER_INPUT_BASE, REGISTER_SELECT_BASE,
} from "./RegisterFieldError";

export const GIROS_PREDEFINIDOS = [
  "Clínica", "Barbería", "Spa", "Nutriólogo", "Salón de belleza", "Consultorio", "Otro",
];

interface RegisterStepBusinessProps {
  direction: number;
  nombreComercial: string; setNombreComercial: (val: string) => void;
  nombreComercialError: string; setNombreComercialError: (err: string) => void;
  giroComercial: string; setGiroComercial: (val: string) => void;
  otroGiro: string; setOtroGiro: (val: string) => void;
  otroGiroError: string; setOtroGiroError: (err: string) => void;
  sucursales: SucursalesOption; setSucursales: (val: SucursalesOption) => void;
  ciudad: string; setCiudad: (val: string) => void;
  ciudadError: string; setCiudadError: (err: string) => void;
  turnstileKey: number;
  setTurnstileToken: (val: string | null) => void;
  turnstileError: string; setTurnstileError: (err: string) => void;
  loading: boolean;
  onPrev: () => void;
}

const ICON = "w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none";
const LABEL = "block text-[12px] font-medium text-text-primary";

export function RegisterStepBusiness(props: RegisterStepBusinessProps) {
  const {
    direction, nombreComercial, setNombreComercial, nombreComercialError, setNombreComercialError,
    giroComercial, setGiroComercial, otroGiro, setOtroGiro, otroGiroError, setOtroGiroError,
    sucursales, setSucursales, ciudad, setCiudad, ciudadError, setCiudadError,
    turnstileKey, setTurnstileToken, turnstileError, setTurnstileError, loading, onPrev,
  } = props;

  return (
    <div className={cn("w-full space-y-4", direction >= 0 ? "auth-step-enter-next" : "auth-step-enter-prev")}>
      <div className="space-y-1.5 text-center sm:text-left">
        <h1 className="text-[26px] sm:text-[28px] font-bricolage font-semibold text-text-primary tracking-tight">Datos de tu negocio</h1>
        <p className="text-[14px] text-text-secondary">Último paso: con esto preparamos tu portal de reservas.</p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="register-negocio" className={LABEL}>Nombre del negocio</label>
        <div className="relative">
          <Building2 className={ICON} aria-hidden="true" />
          <input
            id="register-negocio" name="organization" type="text" autoComplete="organization" enterKeyHint="next" required maxLength={200}
            value={nombreComercial} {...fieldA11y("register-negocio-error", nombreComercialError, "register-negocio-hint")}
            onChange={(e) => { setNombreComercial(e.target.value); if (nombreComercialError) setNombreComercialError(""); }}
            placeholder="Ej. Clínica Dental Sonrisas o Barber Club"
            className={cn(REGISTER_INPUT_BASE, "pr-3.5", nombreComercialError ? "border-danger" : "border-border")}
          />
        </div>
        <p id="register-negocio-hint" className="text-[11px] text-text-muted">Aparecerá en tu portal y en la dirección de reservas.</p>
        <RegisterFieldError id="register-negocio-error" message={nombreComercialError} className="mt-0" />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="register-giro" className={LABEL}>Tipo de industria</label>
        <select
          id="register-giro" name="giro" autoComplete="off" value={giroComercial} onChange={(e) => setGiroComercial(e.target.value)}
          className={cn(REGISTER_SELECT_BASE, "w-full px-3 text-[14px]")}
        >
          {GIROS_PREDEFINIDOS.map((giro) => (<option key={giro} value={giro}>{giro}</option>))}
        </select>
        {giroComercial === "Otro" && (
          <div className="pt-1.5">
            <label htmlFor="register-otro-giro" className="sr-only">Especifica el giro de tu negocio</label>
            <input
              id="register-otro-giro" name="otro-giro" type="text" autoComplete="off" required maxLength={200}
              value={otroGiro} {...fieldA11y("register-otro-giro-error", otroGiroError)}
              onChange={(e) => { setOtroGiro(e.target.value); if (otroGiroError) setOtroGiroError(""); }}
              placeholder="Especifica el giro de tu negocio..."
              className={cn(REGISTER_INPUT_BASE, "pl-3 pr-3 text-[13px]", otroGiroError ? "border-danger" : "border-border")}
            />
            <RegisterFieldError id="register-otro-giro-error" message={otroGiroError} />
          </div>
        )}
      </div>
      <RegisterSucursalesSelector value={sucursales} onChange={setSucursales} />
      <div className="space-y-1.5">
        <label htmlFor="register-ciudad" className={LABEL}>Ciudad</label>
        <div className="relative">
          <MapPin className={ICON} aria-hidden="true" />
          <input
            id="register-ciudad" name="address-level2" type="text" autoComplete="address-level2" enterKeyHint="done" required maxLength={120}
            value={ciudad} {...fieldA11y("register-ciudad-error", ciudadError)}
            onChange={(e) => { setCiudad(e.target.value); if (ciudadError) setCiudadError(""); }}
            placeholder="Ej. Ciudad de México, Guadalajara..."
            className={cn(REGISTER_INPUT_BASE, "pr-3.5", ciudadError ? "border-danger" : "border-border")}
          />
        </div>
        <RegisterFieldError id="register-ciudad-error" message={ciudadError} />
      </div>
      <div className="pt-1">
        <TurnstileWidget
          key={turnstileKey}
          onVerify={(token) => { setTurnstileToken(token); if (turnstileError) setTurnstileError(""); }}
          onError={() => setTurnstileToken(null)}
          onExpire={() => setTurnstileToken(null)}
          size="normal"
        />
        <div role="alert" className="flex justify-center">
          <RegisterFieldError id="register-turnstile-error" message={turnstileError} />
        </div>
      </div>
      <div className="flex items-center gap-3 pt-2">
        <button
          type="button" onClick={onPrev} disabled={loading}
          className={cn("h-[40px] px-4 rounded-md border border-border bg-surface text-text-secondary hover:text-text-primary hover:bg-surface-alt font-medium text-sm transition-all flex items-center gap-1.5 disabled:opacity-50", REGISTER_FOCUS_RING)}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Atrás</span>
        </button>
        <button
          type="submit" disabled={loading} aria-busy={loading}
          className={cn("flex-1 h-[40px] px-4 rounded-md bg-grape text-white font-medium text-sm hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed", REGISTER_FOCUS_RING)}
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span>Creando tu cuenta…</span></>
          ) : (
            <span>Crear cuenta y empezar prueba</span>
          )}
        </button>
      </div>
    </div>
  );
}
