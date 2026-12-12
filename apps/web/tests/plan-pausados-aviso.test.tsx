import { describe, it, expect } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanPausadosAviso } from "@/components/negocio/PlanPausadosAviso";
import { StatusCell } from "@/components/ui/StatusCell";

const starter = { plan_nombre: "starter", limite_sucursales: 1, limite_profesionales: 3 };

describe("Aviso de elementos pausados por plan", () => {
  it("describe el límite del plan y cuántos se pausaron", () => {
    const html = renderToStaticMarkup(<PlanPausadosAviso suscripcion={starter} pausados={2} />);
    expect(html).toContain("Tu plan Starter incluye 1 sucursal y 3 profesionales. Pausamos 2; puedes elegir cuáles quedan activos.");
  });

  it("no se muestra sin pausados", () => {
    expect(renderToStaticMarkup(<PlanPausadosAviso suscripcion={starter} pausados={0} />)).toBe("");
  });

  it("la etiqueta indica 'Pausado por tu plan' solo si está inactivo y marcado", () => {
    const base = { activeText: "Activo", inactiveText: "Inactivo", canWrite: false, switchLabel: "x" };
    expect(renderToStaticMarkup(<StatusCell {...base} isActivo={false} pausadoPorPlan />)).toContain("Pausado por tu plan");
    expect(renderToStaticMarkup(<StatusCell {...base} isActivo={false} />)).toContain("Inactivo");
    expect(renderToStaticMarkup(<StatusCell {...base} isActivo pausadoPorPlan />)).not.toContain("Pausado por tu plan");
  });
});
