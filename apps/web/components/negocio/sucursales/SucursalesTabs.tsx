"use client";

import { useState } from "react";
import { Store, Sparkles, ArrowUpDown, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PendingBadge } from "@/components/ui/PendingBadge";
import { descargarCsv } from "@/lib/utils/csv";
import type { Servicio } from "@/lib/types";
import type { SucursalesTab } from "./SucursalesHeader";
import { ServiciosReordenarModal } from "./ServiciosReordenarModal";

function exportarServiciosCsv(servicios: Servicio[]) {
  descargarCsv("servicios.csv", [
    ["Nombre", "Descripción", "Duración (min)", "Buffer (min)", "Precio", "Activo"],
    ...servicios.map((s) => [s.nombre, s.descripcion ?? "", s.duracion_minutos ?? s.duracionMinutos ?? "", s.buffer_minutos ?? 0, s.precio, s.activo === false ? "No" : "Sí"]),
  ]);
}

interface SucursalesTabsProps {
  activeTab: SucursalesTab;
  onTabChange: (tab: SucursalesTab) => void;
  sucursalesCount: number;
  servicios: Servicio[];
  canWriteServices: boolean;
  loadingSucursales: boolean;
  loadingServicios: boolean;
}

export function SucursalesTabs({
  activeTab,
  onTabChange,
  sucursalesCount,
  servicios,
  canWriteServices,
  loadingSucursales,
  loadingServicios,
}: SucursalesTabsProps) {
  const [reordenarOpen, setReordenarOpen] = useState(false);
  const serviciosCount = servicios.length;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
      <div
        role="tablist"
        aria-label="Pestañas de sedes y servicios"
        className="inline-flex items-center p-1 bg-surface-alt/70 border border-border rounded-xl text-xs sm:text-sm font-medium"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "sucursales"}
          aria-controls="panel-sucursales"
          id="tab-sucursales"
          onClick={() => onTabChange("sucursales")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all min-h-[36px] cursor-pointer ${
            activeTab === "sucursales"
              ? "bg-surface text-text-primary shadow-xs font-semibold"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <Store className="w-4 h-4" strokeWidth={1.75} />
          <span>Sucursales</span>
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full ${
              activeTab === "sucursales"
                ? "bg-grape-soft text-grape font-bold"
                : "bg-border/60 text-text-muted"
            }`}
          >
            {loadingSucursales ? "…" : sucursalesCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "servicios"}
          aria-controls="panel-servicios"
          id="tab-servicios"
          onClick={() => onTabChange("servicios")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all min-h-[36px] cursor-pointer ${
            activeTab === "servicios"
              ? "bg-surface text-text-primary shadow-xs font-semibold"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <Sparkles className="w-4 h-4" strokeWidth={1.75} />
          <span>Servicios</span>
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full ${
              activeTab === "servicios"
                ? "bg-grape-soft text-grape font-bold"
                : "bg-border/60 text-text-muted"
            }`}
          >
            {loadingServicios ? "…" : serviciosCount}
          </span>
        </button>
      </div>

      {/* 5. Opciones avanzadas con marcas de pendientes */}
      <div className="flex items-center gap-2">
        {activeTab === "servicios" ? (
          <div className="hidden sm:flex items-center gap-2">
            {canWriteServices && (
              <Button variant="outline" size="sm" className="text-xs text-text-secondary" disabled={servicios.length < 2} onClick={() => setReordenarOpen(true)}>
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Reordenar</span>
              </Button>
            )}
            <Button variant="outline" size="sm" className="text-xs text-text-secondary" disabled={servicios.length === 0} onClick={() => exportarServiciosCsv(servicios)}>
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </Button>
            <ServiciosReordenarModal isOpen={reordenarOpen} onClose={() => setReordenarOpen(false)} servicios={servicios} />
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="text-xs text-text-secondary"
              disabled
            >
              <Sparkles className="w-3.5 h-3.5 text-grape" />
              <span>Sincronizar Google Business</span>
              <PendingBadge
                label="Pendiente"
                tooltip="Sincronización automática de sucursales con Google Business"
              />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
