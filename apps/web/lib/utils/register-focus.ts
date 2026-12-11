/**
 * Mueve el foco al primer campo con error tras un intento fallido de avanzar,
 * para que el lector de pantalla anuncie su mensaje (aria-describedby).
 */
export function focusFirstRegisterError(fields: ReadonlyArray<readonly [id: string, error: string]>): string | null {
  const first = fields.find(([, error]) => Boolean(error));
  if (!first) return null;
  if (typeof document !== "undefined" && typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => document.getElementById(first[0])?.focus());
  }
  return first[0];
}
