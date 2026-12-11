"use client";

import Link from "next/link";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import type { DashboardPortalSetup } from "@/lib/utils/dashboard-details";
import { DashboardSetupChecklist } from "./DashboardSetupChecklist";

interface DashboardWelcomeCardProps {
  sucursalesCount: number;
  nombreNegocio?: string;
  negocioSlug?: string;
  copyBookingUrl: () => void;
  copied: boolean;
  portalSetup?: DashboardPortalSetup;
}

export function DashboardWelcomeCard({
  sucursalesCount,
  nombreNegocio,
  negocioSlug,
  copyBookingUrl,
  copied,
  portalSetup,
}: DashboardWelcomeCardProps) {
  const isSetupPending = Boolean(portalSetup?.isPending);

  return (
    <div className="lg:col-span-8 bg-surface border border-border rounded-xl p-6 shadow-xs flex flex-col justify-between gap-5">
      <div className="space-y-3">
        <div className="inline-flex flex-wrap items-center gap-2">
          <Badge variant={isSetupPending ? "warning" : "success"} size="sm" dot={true}>
            {isSetupPending ? "Configuración en progreso" : "Portal en línea activo"}
          </Badge>
          {isSetupPending && portalSetup ? (
            <span className="font-mono text-xs text-text-secondary font-medium">
              {portalSetup.completedSteps} / 3 pasos
            </span>
          ) : (
            sucursalesCount > 0 && (
              <span className="text-xs text-text-secondary font-medium">
                {sucursalesCount}{" "}
                {sucursalesCount === 1 ? "sede operativa" : "sedes operativas"}
              </span>
            )
          )}
        </div>
        <h1 className="font-bricolage font-bold text-2xl sm:text-3xl text-text-primary tracking-tight">
          Hola, {nombreNegocio ?? "—"}
        </h1>
        <p className="text-xs sm:text-sm text-text-secondary max-w-xl leading-relaxed">
          {isSetupPending
            ? "Ya registraste tu primera sucursal. Crea tus servicios y asigna al menos un especialista para que tus clientes puedan reservar en línea."
            : "Tu portal de reservas está activo y listo para recibir clientes en línea en tus sedes."}
        </p>

        {isSetupPending && portalSetup && <DashboardSetupChecklist setup={portalSetup} />}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button
          variant="secondary"
          size="sm"
          onClick={copyBookingUrl}
          disabled={!negocioSlug}
          className="cursor-pointer"
        >
          {copied ? (
            <Check className="w-4 h-4 text-success" />
          ) : (
            <Copy className="w-4 h-4 text-text-secondary" />
          )}
          <span>
            {copied ? "¡Enlace copiado!" : "Copiar enlace de reserva"}
          </span>
        </Button>

        {negocioSlug ? (
          <Link href={`/reserva/${negocioSlug}`} target="_blank" prefetch={false}>
            <Button variant="primary" size="sm">
              <span>Ver portal público</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </Link>
        ) : (
          <Button variant="primary" size="sm" disabled aria-disabled="true">
            <span>Ver portal público</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
