"use client";

import { cn } from "@/lib/utils";

interface StatusSwitchProps {
  /** Estado actual: true = activo / visible en el portal. */
  checked: boolean;
  onToggle: () => void;
  /** Nombre accesible; describe el ajuste, no la acción. */
  label: string;
  /** Pista al pasar el cursor (p. ej. "Pausar sucursal"). */
  hint?: string;
  disabled?: boolean;
  isBusy?: boolean;
  className?: string;
}

/** Interruptor accesible (role="switch") para activar o pausar un elemento de una lista. */
export function StatusSwitch({ checked, onToggle, label, hint, disabled = false, isBusy = false, className }: StatusSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={isBusy || undefined}
      title={hint}
      disabled={disabled || isBusy}
      onClick={onToggle}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-transparent transition-colors cursor-pointer",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape",
        "disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-success" : "bg-border",
        isBusy && "animate-pulse",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-block size-5 rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[18px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}
