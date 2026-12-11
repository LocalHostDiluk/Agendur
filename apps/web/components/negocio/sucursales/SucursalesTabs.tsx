"use client";

import { useState } from "react";
import { Store, Sparkles, ArrowUpDown, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { descargarCsv } from "@/lib/utils/csv";
import type { Servicio } from "@/lib/types";
import type { SucursalesTab } from "./SucursalesHeader";
import { ServiciosReordenarModal } from "./ServiciosReordenarModal";

interface SucursalesTabsProps {
  activeTab: SucursalesTab;
  onTabChange: (tab: SucursalesTab) => void;
  sucursalesCount: number;
  servicios: Servicio[];
  canWriteServices: boolean;
  loadingSucursales: boolean;
  loadingServicios: boolean;
}

function exportarServiciosCsv(servicios: Servicio[]) {
  descargarCsv("servicios.csv", [
    ["Nombre", "Descripción", "Duración (min)", "Buffer (min)", "Precio", "Activo"],
    ...servicios.map((s) => [s.nombre, s.descripcion ?? "", s.duracion_minutos ?? s.duracionMinutos ?? "", s.buffer_minutos ?? 0, s.precio, s.activo === false ? "No" : "Sí"]),
  ]);
}

export function SucursalesTabs({
  activeTab, onTabChange, sucursalesCount, servicios, canWriteServices, loadingSucursales, loadingServicios,
}: SucursalesTabsProps) {
  const [reordenarOpen, setReordenarOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <SegmentedTabs<SucursalesTab>
        ariaLabel="Pestañas de sedes y servicios"
        value={activeTab}
        onChange={onTabChange}
        items={[
          { id: "sucursales", label: "Sucursales", icon: <Store className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />, count: loadingSucursales ? "…" : sucursalesCount },
          { id: "servicios", label: "Servicios", icon: <Sparkles className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />, count: loadingServicios ? "…" : servicios.length },
        ]}
      />
      {activeTab === "servicios" && (
        <div className="flex items-center gap-2">
          {canWriteServices && (
            <Button variant="outline" size="sm" disabled={servicios.length < 2} onClick={() => setReordenarOpen(true)}>
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reordenar</span>
            </Button>
          )}
          <Button variant="outline" size="sm" disabled={servicios.length === 0} onClick={() => exportarServiciosCsv(servicios)}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exportar CSV</span>
          </Button>
          <ServiciosReordenarModal isOpen={reordenarOpen} onClose={() => setReordenarOpen(false)} servicios={servicios} />
        </div>
      )}
    </div>
  );
}
