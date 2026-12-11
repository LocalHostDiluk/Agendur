export type StepKey = "sucursal" | "fecha" | "servicio" | "hora" | "datos";
export interface StepItem { key: StepKey; label: string; title: string; }

const STEPS_BASE: StepItem[] = [
  { key: "sucursal", label: "Sucursal", title: "¿En qué sucursal?" },
  { key: "fecha", label: "Fecha", title: "Elige el día" },
  { key: "servicio", label: "Servicio", title: "¿Qué servicio necesitas?" },
  { key: "hora", label: "Hora", title: "Elige tu horario" },
  { key: "datos", label: "Datos", title: "Solo faltan tus datos" },
];

export const WIZARD_STEPS = { multi: STEPS_BASE, single: STEPS_BASE.slice(1) };

export const WIZARD_MISSING_HINTS: Record<StepKey, string> = {
  sucursal: "Elige una sucursal para continuar",
  fecha: "Elige una fecha disponible",
  servicio: "Elige un servicio con horarios disponibles",
  hora: "Selecciona un horario para continuar",
  datos: "Completa los campos obligatorios",
};

export function focusStepHeading(stepKey: StepKey) {
  if (typeof window === "undefined" || typeof document?.querySelector !== "function") return;
  const run = () => document.querySelector<HTMLElement>(`[data-step-heading="${stepKey}"]`)?.focus();
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
  else setTimeout(run, 0);
}

export function createClientIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `booking-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function resolveBookingCandidates(
  profesionalId: string | undefined,
  horaProfs: string[] | undefined,
  disponibles: Array<{ id: string }>,
): string[] {
  if (profesionalId) return [profesionalId];
  if (Array.isArray(horaProfs)) {
    return disponibles.filter((p) => horaProfs.includes(p.id)).map((p) => p.id);
  }
  return disponibles.map((p) => p.id);
}

export function focusFirstInvalidControl(formEl: HTMLFormElement | null): boolean {
  if (!formEl || typeof formEl.querySelector !== "function") return false;
  const firstInvalid = formEl.querySelector<HTMLElement>("input:invalid, select:invalid, textarea:invalid");
  if (!firstInvalid) return false;
  firstInvalid.focus();
  return true;
}

export function buildScheduleDateGuard(
  diasLaborables?: number[],
  fechasCerradas?: string[],
): ((dateStr: string) => boolean) | undefined {
  if (!diasLaborables?.length && !fechasCerradas?.length) return undefined;
  return (dateStr: string) => {
    if (fechasCerradas?.includes(dateStr)) return true;
    if (!diasLaborables?.length) return false;
    const [y, m, d] = dateStr.split("-").map(Number);
    return !diasLaborables.includes(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay());
  };
}
