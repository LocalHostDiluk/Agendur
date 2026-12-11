"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

export type SucursalesTab = "sucursales" | "servicios";

interface SucursalesHeaderProps {
  activeTab: SucursalesTab;
  canWriteBranches?: boolean;
  canWriteServices?: boolean;
  /** Presente solo cuando el negocio ya alcanzó el límite de sucursales de su plan. */
  limiteSucursales?: number;
  onOpenModalSucursal: () => void;
  onOpenModalServicio: () => void;
}

export function SucursalesHeader({
  activeTab,
  canWriteBranches = true,
  canWriteServices = true,
  limiteSucursales,
  onOpenModalSucursal,
  onOpenModalServicio,
}: SucursalesHeaderProps) {
  const showAddButton = activeTab === "sucursales" ? canWriteBranches : canWriteServices;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bricolage font-bold text-text-primary tracking-tight">
          Servicios y sucursales
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Administra las sedes físicas de tu negocio y el catálogo de
          servicios ofrecidos.
        </p>
      </div>

      {showAddButton && (
        <div className="flex items-center gap-3">
          {activeTab === "sucursales" && limiteSucursales !== undefined && (
            <p id="limite-sucursales-hint" className="text-xs text-text-secondary max-w-[220px] text-right">
              Tu plan permite {limiteSucursales} {limiteSucursales === 1 ? "sucursal" : "sucursales"}. Mejora tu plan para agregar más.
            </p>
          )}
          {activeTab === "sucursales" ? (
            <Button
              variant="primary"
              onClick={onOpenModalSucursal}
              disabled={limiteSucursales !== undefined}
              aria-describedby={limiteSucursales !== undefined ? "limite-sucursales-hint" : undefined}
              className="min-h-[44px]"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
              <span>Agregar Sucursal</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={onOpenModalServicio}
              className="min-h-[44px]"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
              <span>Agregar Servicio</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
