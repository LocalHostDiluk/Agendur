"use client";

import { AlertCircle, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { RegisterPasswordStrength } from "@/components/auth/RegisterPasswordStrength";
import { Button } from "@/components/ui/Button";
import { useAccountSecurity } from "@/lib/hooks/use-account-security";
import { cn } from "@/lib/utils";

export interface ConfiguracionCuentaAccesoCardProps {
  accountEmail: string;
}

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";
const INPUT_CLASS = `w-full px-3.5 py-2.5 rounded-[var(--radius-sm)] bg-surface border text-sm text-text-primary placeholder-text-muted min-h-[44px] ${FOCUS_RING}`;

function handleEnterAction(e: React.KeyboardEvent<HTMLInputElement>, action: () => void) {
  if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  e.stopPropagation();
  action();
}

export function ConfiguracionCuentaAccesoCard({ accountEmail }: ConfiguracionCuentaAccesoCardProps) {
  const {
    currentPassword, setCurrentPassword, newPassword, setNewPassword,
    confirmPassword, setConfirmPassword, showPassword, setShowPassword,
    passwordLoading, passwordError, newEmail, setNewEmail,
    emailLoading, emailError, emailPendingMessage,
    handleChangePassword, handleChangeEmail,
  } = useAccountSecurity(accountEmail);

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-6">
      <div className="border-b border-border pb-3">
        <h2 className="font-bricolage font-bold text-lg text-text-primary">Acceso y seguridad de la cuenta</h2>
        <p className="text-xs text-text-secondary mt-0.5">Actualiza tu contraseña o solicita el cambio de correo electrónico de acceso.</p>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-grape" aria-hidden="true" />
            <span>Cambiar contraseña</span>
          </h3>
          <button
            type="button" onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Ocultar contraseñas" : "Ver contraseñas"} aria-pressed={showPassword}
            className={cn("inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary rounded-xs px-1.5 py-1", FOCUS_RING)}
          >
            {showPassword ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{showPassword ? "Ocultar" : "Mostrar"}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="security-current-password" className="block text-xs font-medium text-text-primary">Contraseña actual</label>
            <input
              id="security-current-password" type={showPassword ? "text" : "password"} autoComplete="current-password"
              value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}
              onKeyDown={(e) => handleEnterAction(e, handleChangePassword)}
              aria-invalid={passwordError ? true : undefined} aria-describedby={passwordError ? "security-password-error" : undefined}
              placeholder="••••••••" className={cn(INPUT_CLASS, passwordError ? "border-danger" : "border-border")}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="security-new-password" className="block text-xs font-medium text-text-primary">Nueva contraseña</label>
            <input
              id="security-new-password" type={showPassword ? "text" : "password"} autoComplete="new-password"
              value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
              onKeyDown={(e) => handleEnterAction(e, handleChangePassword)}
              aria-invalid={passwordError ? true : undefined}
              aria-describedby={passwordError ? "security-password-hint security-password-error" : "security-password-hint"}
              placeholder="Mínimo 12 caracteres" className={cn(INPUT_CLASS, passwordError ? "border-danger" : "border-border")}
            />
            <p id="security-password-hint" className="text-[11px] text-text-muted">Mínimo 12 caracteres.</p>
            <RegisterPasswordStrength password={newPassword} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="security-confirm-password" className="block text-xs font-medium text-text-primary">Confirmar nueva contraseña</label>
            <input
              id="security-confirm-password" type={showPassword ? "text" : "password"} autoComplete="new-password"
              value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={(e) => handleEnterAction(e, handleChangePassword)}
              aria-invalid={passwordError ? true : undefined} aria-describedby={passwordError ? "security-password-error" : undefined}
              placeholder="Repite tu nueva contraseña" className={cn(INPUT_CLASS, passwordError ? "border-danger" : "border-border")}
            />
          </div>
        </div>
        {passwordError && (
          <p id="security-password-error" role="alert" className="text-xs text-danger-text flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{passwordError}</span>
          </p>
        )}
        <Button type="button" variant="primary" isLoading={passwordLoading} disabled={!accountEmail} onClick={handleChangePassword}>
          Actualizar contraseña
        </Button>
      </div>

      <div className="border-t border-border pt-5 space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
            <Mail className="w-4 h-4 text-grape" aria-hidden="true" />
            <span>Cambiar correo electrónico</span>
          </h3>
          <p className="text-xs text-text-secondary">
            Correo actual: <span className="font-medium text-text-primary">{accountEmail || "No disponible"}</span>. Por seguridad, recibirás enlaces para confirmar ambos correos (el actual y el nuevo) antes de aplicar el cambio.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="security-new-email" className="block text-xs font-medium text-text-primary">Nuevo correo electrónico</label>
            <input
              id="security-new-email" type="email" inputMode="email" autoComplete="email" autoCorrect="off" autoCapitalize="none" spellCheck={false}
              value={newEmail} onChange={(e) => setNewEmail(e.target.value)}
              onKeyDown={(e) => handleEnterAction(e, handleChangeEmail)}
              aria-invalid={emailError ? true : undefined} aria-describedby={emailError ? "security-email-error" : undefined}
              placeholder="nuevo@negocio.com" className={cn(INPUT_CLASS, emailError ? "border-danger" : "border-border")}
            />
          </div>
          <Button type="button" variant="secondary" isLoading={emailLoading} disabled={!accountEmail} onClick={handleChangeEmail} className="min-h-[44px]">
            Cambiar correo
          </Button>
        </div>
        {emailError && (
          <p id="security-email-error" role="alert" className="text-xs text-danger-text flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{emailError}</span>
          </p>
        )}
        {emailPendingMessage && (
          <p role="status" className="text-xs text-text-secondary bg-surface-alt border border-border rounded-md p-3">
            {emailPendingMessage}
          </p>
        )}
      </div>
    </div>
  );
}
