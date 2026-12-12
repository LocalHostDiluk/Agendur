import type { Suscripcion } from "@/lib/types";

interface PlanPausadosAvisoProps {
  suscripcion?: Pick<Suscripcion, "plan_nombre" | "limite_sucursales" | "limite_profesionales"> | null;
  /** Cantidad de elementos pausados por el plan en la vista actual. */
  pausados: number;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Aviso cuando el plan actual dejó elementos pausados; no se muestra si no hay ninguno. */
export function PlanPausadosAviso({ suscripcion, pausados }: PlanPausadosAvisoProps) {
  if (!suscripcion || pausados <= 0) return null;
  const plan = String(suscripcion.plan_nombre);
  const titulo = plan.charAt(0).toUpperCase() + plan.slice(1);
  return (
    <div role="status" className="rounded-2xl border border-warning/20 bg-warning-soft p-4 text-sm text-[var(--warning-text)]">
      Tu plan {titulo} incluye {plural(suscripcion.limite_sucursales, "sucursal", "sucursales")} y{" "}
      {plural(suscripcion.limite_profesionales, "profesional", "profesionales")}. Pausamos {pausados}; puedes elegir cuáles quedan activos.
    </div>
  );
}
