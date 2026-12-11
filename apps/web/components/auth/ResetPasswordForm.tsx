"use client";

import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { useResetPassword } from "@/lib/hooks/use-reset-password";
import { cn } from "@/lib/utils";
import { RegisterPasswordStrength } from "./RegisterPasswordStrength";

export interface ResetPasswordFormProps {
  email: string;
}

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";
const INPUT_CLASS = `w-full pl-10 pr-10 h-[40px] bg-surface border rounded-md text-[14px] text-text-primary placeholder-text-muted focus:border-grape focus:ring-[3px] focus:ring-grape-soft ${FOCUS_RING} transition-all`;

function renderFieldError(id: string, message?: string) {
  if (!message) return null;
  return (
    <p id={id} className="text-[11px] text-danger mt-1 flex items-center gap-1">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only">Error: </span>
      <span>{message}</span>
    </p>
  );
}

export function ResetPasswordForm({ email }: ResetPasswordFormProps) {
  const {
    password, setPassword, confirmPassword, setConfirmPassword,
    showPassword, setShowPassword, loading,
    passwordError, confirmError, formError, handleSubmit,
  } = useResetPassword();

  return (
    <div className="w-full bg-surface border border-border rounded-[var(--radius-md)] p-6 sm:p-8 space-y-6 shadow-xs">
      <div className="space-y-1.5">
        <h1 className="text-[26px] font-bricolage font-semibold text-text-primary tracking-tight">
          Nueva contraseña
        </h1>
        <p className="text-[14px] text-text-secondary">
          {email ? (
            <>Crea una nueva contraseña para <span className="font-medium text-text-primary">{email}</span>.</>
          ) : (
            "Crea una nueva contraseña segura para recuperar el acceso a tu cuenta."
          )}
        </p>
      </div>

      {formError && (
        <div role="alert" className="rounded-md border border-danger/30 bg-danger-soft p-3 text-[13px] text-danger-text flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reset-password" className="block text-[12px] font-medium text-text-primary">
            Nueva contraseña
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              id="reset-password" name="password" type={showPassword ? "text" : "password"}
              autoComplete="new-password" required value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={passwordError ? true : undefined}
              aria-describedby={passwordError ? "reset-password-hint reset-password-error" : "reset-password-hint"}
              placeholder="••••••••••••"
              className={cn(INPUT_CLASS, passwordError ? "border-danger" : "border-border")}
            />
            <button
              type="button" onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"} aria-pressed={showPassword}
              className={cn("absolute right-3.5 top-1/2 -translate-y-1/2 rounded-sm text-text-muted hover:text-text-primary transition-colors", FOCUS_RING)}
            >
              {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
          <p id="reset-password-hint" className="text-[11px] text-text-muted">Mínimo 12 caracteres.</p>
          {renderFieldError("reset-password-error", passwordError)}
          <RegisterPasswordStrength password={password} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reset-confirm-password" className="block text-[12px] font-medium text-text-primary">
            Confirmar nueva contraseña
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              id="reset-confirm-password" name="confirmPassword" type={showPassword ? "text" : "password"}
              autoComplete="new-password" required value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={confirmError ? true : undefined}
              aria-describedby={confirmError ? "reset-confirm-error" : undefined}
              placeholder="••••••••••••"
              className={cn(INPUT_CLASS, confirmError ? "border-danger" : "border-border")}
            />
          </div>
          {renderFieldError("reset-confirm-error", confirmError)}
        </div>

        <button
          type="submit" disabled={loading}
          className={cn("w-full h-[40px] rounded-md bg-grape hover:opacity-90 text-white font-medium text-[14px] flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed", FOCUS_RING)}
        >
          {loading ? (<><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />Guardando...</>) : "Guardar nueva contraseña"}
        </button>
      </form>

      <div className="pt-2 text-center border-t border-border">
        <Link href="/login" className={cn("text-[13px] font-medium text-grape hover:underline rounded-xs", FOCUS_RING)}>
          Volver a iniciar sesión
        </Link>
      </div>
    </div>
  );
}
