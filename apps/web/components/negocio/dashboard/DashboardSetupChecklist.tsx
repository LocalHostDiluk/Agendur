"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Circle } from "lucide-react";
import type { DashboardPortalSetup } from "@/lib/utils/dashboard-details";

interface DashboardSetupChecklistProps {
  setup: DashboardPortalSetup;
}

export function DashboardSetupChecklist({ setup }: DashboardSetupChecklistProps) {
  const hasServices = setup.activeServicesCount > 0;
  const steps = [
    {
      key: "branch",
      done: setup.hasBranch,
      doneLabel: "Primera sucursal registrada",
      pendingLabel: "Registrar primera sucursal",
      href: "/onboarding",
      actionLabel: "Configurar",
    },
    {
      key: "services",
      done: hasServices,
      doneLabel: `${setup.activeServicesCount} ${setup.activeServicesCount === 1 ? "servicio activo" : "servicios activos"}`,
      pendingLabel: "Crear al menos un servicio",
      href: "/sucursales",
      actionLabel: "Ir a servicios",
    },
    {
      key: "staff",
      done: setup.hasAssignedProfessional,
      doneLabel: "Especialista listo para atender",
      pendingLabel:
        setup.activeProfessionalsCount > 0
          ? "Asigna un servicio a tu profesional"
          : "Agregar profesional y asignarle servicio",
      href: "/personal",
      actionLabel: "Ir a personal",
    },
  ];

  const doneCount = steps.filter((step) => step.done).length;

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-alt/60 p-3">
    <div className="flex items-center justify-between gap-3 text-xs">
      <span id="setup-checklist-title" className="font-medium text-text-primary">Activa tus reservas</span>
      <span className="font-mono tabular-nums text-text-muted">{doneCount} de {steps.length} listos</span>
    </div>
    <progress
      className="block h-1.5 w-full accent-grape"
      max={steps.length}
      value={doneCount}
      aria-labelledby="setup-checklist-title"
    />
    <ul className="space-y-2" aria-labelledby="setup-checklist-title">
      {steps.map((step) => (
        <li key={step.key} className="flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {step.done ? (
              <span className="size-5 rounded-full bg-success-soft text-success flex items-center justify-center shrink-0" aria-hidden="true">
                <Check className="w-3 h-3" strokeWidth={2.5} />
              </span>
            ) : (
              <span className="size-5 rounded-full bg-surface border border-border text-text-muted flex items-center justify-center shrink-0" aria-hidden="true">
                <Circle className="w-2.5 h-2.5" />
              </span>
            )}
            <span className={step.done ? "text-text-secondary line-through decoration-border truncate" : "text-text-primary font-medium truncate"}>
              {step.done ? step.doneLabel : step.pendingLabel}
              {step.done && <span className="sr-only"> (completado)</span>}
            </span>
          </div>
          {!step.done && (
            <Link
              href={step.href}
              className="inline-flex items-center gap-1 font-medium text-grape hover:underline shrink-0 rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
            >
              <span>{step.actionLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </li>
      ))}
    </ul>
    </div>
  );
}
