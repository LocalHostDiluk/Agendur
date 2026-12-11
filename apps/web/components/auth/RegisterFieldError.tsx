import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface RegisterFieldErrorProps {
  id: string;
  message: string;
  className?: string;
}

/** Mensaje de error de campo enlazado vía aria-describedby; sólo se renderiza cuando hay error. */
export function RegisterFieldError({ id, message, className = "mt-1" }: RegisterFieldErrorProps) {
  if (!message) return null;
  return (
    <p id={id} className={cn("text-[11px] text-danger flex items-center gap-1", className)}>
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only">Error: </span><span>{message}</span>
    </p>
  );
}

export const REGISTER_FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";
export const REGISTER_INPUT_BASE = `w-full pl-10 h-[40px] bg-surface border rounded-md text-[14px] text-text-primary placeholder-text-muted focus:border-grape focus:ring-[3px] focus:ring-grape-soft ${REGISTER_FOCUS_RING} transition-all`;
export const REGISTER_SELECT_BASE = `select-native h-[40px] bg-surface border border-border rounded-md text-text-primary focus:border-grape focus:ring-[3px] focus:ring-grape-soft ${REGISTER_FOCUS_RING} transition-all`;

/** Props ARIA estándar para un campo con error opcional y pista opcional. */
export function fieldA11y(errorId: string, error: string, hintId?: string) {
  const describedBy = [hintId, error ? errorId : undefined].filter(Boolean).join(" ");
  return { "aria-invalid": Boolean(error), "aria-describedby": describedBy || undefined };
}
