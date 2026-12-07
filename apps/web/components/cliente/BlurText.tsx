import type { ReactNode } from "react";

interface BlurTextProps {
  children: ReactNode;
  className?: string;
}

/**
 * BlurText - Efecto de impresión de ticket risográfico (REGLA B.16)
 * Se anima una sola vez por CSS opt-in cuando una fila pasa de vacía a llena.
 */
export function BlurText({ children, className = "" }: BlurTextProps) {
  return (
    <span className={`riso-text-enter ${className}`.trim()}>
      {children}
    </span>
  );
}
