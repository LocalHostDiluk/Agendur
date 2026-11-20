"use client";

import { Clock, Scissors } from "lucide-react";
import type { Servicio } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { formatServicioPrecio, getServicioDuracion } from "@/lib/utils/sucursales-formatters";
import { ServiciosLoadingSkeleton } from "./SucursalesSkeletons";
import { SucursalesError } from "./SucursalesError";
import { SucursalesEmpty } from "./SucursalesEmpty";
import { SucursalesServiceRow } from "./SucursalesServiceRow";
import { SucursalesServiceCard } from "./SucursalesServiceCard";

interface SucursalesServiceCatalogProps {
  servicios: Servicio[];
  isLoading: boolean;
  isError: boolean;
  updatingServiceId: string | null;
  canWriteServices?: boolean;
  onRetry: () => void;
  onCreateFirst: () => void;
  onToggleActivo: (id: string, isActivo: boolean) => void;
  onDelete: (servicio: Servicio) => void;
}

export function SucursalesServiceCatalog({
  servicios,
  isLoading,
  isError,
  updatingServiceId,
  canWriteServices = true,
  onRetry,
  onCreateFirst,
  onToggleActivo,
  onDelete,
}: SucursalesServiceCatalogProps) {
  return (
    <section id="panel-servicios" role="tabpanel" aria-labelledby="tab-servicios" className="space-y-6">
      {isLoading && <ServiciosLoadingSkeleton />}

      {!isLoading && isError && (
        <SucursalesError
          title="No se pudieron cargar los servicios"
          description="Ocurrió un problema de conexión con el catálogo. Intenta recargar la información."
          onRetry={onRetry}
        />
      )}

      {!isLoading && !isError && servicios.length === 0 &&
        (canWriteServices ? (
          <SucursalesEmpty variant="servicios" onCreateFirst={onCreateFirst} />
        ) : (
          <div className="p-10 rounded-2xl bg-surface border border-dashed border-border text-center space-y-2">
            <Scissors className="w-7 h-7 text-grape mx-auto" strokeWidth={1.75} />
            <h3 className="text-lg font-bricolage font-bold text-text-primary">Tu catálogo de servicios está vacío</h3>
            <p className="text-xs sm:text-sm text-text-secondary">Solicita a un administrador dar de alta los servicios del negocio.</p>
          </div>
        ))}

      {!isLoading && !isError && servicios.length > 0 && (
        <div className="space-y-4">
          <div className="hidden sm:block rounded-2xl bg-surface border border-border overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="hidden sm:table w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-alt border-b border-border text-[11px] sm:text-xs font-semibold text-text-secondary uppercase tracking-wider">
                    <th scope="col" className="py-3.5 px-4 sm:px-6">Servicio</th>
                    <th scope="col" className="py-3.5 px-4 text-center">Duración</th>
                    <th scope="col" className="py-3.5 px-4 text-right">Precio</th>
                    <th scope="col" className="py-3.5 px-4 text-center">Estado</th>
                    <th scope="col" className="py-3.5 px-4 sm:px-6 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs sm:text-sm">
                  {servicios.map((s) => (
                    <SucursalesServiceRow
                      key={s.id}
                      servicio={s}
                      isUpdating={updatingServiceId === s.id}
                      canWrite={canWriteServices}
                      onToggleActivo={onToggleActivo}
                      onDelete={onDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="block sm:hidden space-y-4">
            {servicios.map((s) =>
              canWriteServices ? (
                <SucursalesServiceCard
                  key={s.id}
                  servicio={s}
                  isUpdating={updatingServiceId === s.id}
                  onToggleActivo={onToggleActivo}
                  onDelete={onDelete}
                />
              ) : (
                <div key={s.id} className="p-4 rounded-2xl bg-surface border border-border shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <h3 className="font-bricolage font-bold text-base text-text-primary">{s.nombre}</h3>
                      {s.descripcion && <p className="text-xs text-text-secondary line-clamp-2">{s.descripcion}</p>}
                    </div>
                    <Badge variant={s.activo !== false ? "success" : "neutral"} size="sm" dot>
                      {s.activo !== false ? "ACTIVA" : "PAUSADA"}
                    </Badge>
                  </div>
                  <div className="space-y-2 pt-1 border-t border-border/60 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-muted font-medium">Duración:</span>
                      <span className="font-mono font-semibold text-text-primary inline-flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-text-muted" />
                        <span>{getServicioDuracion(s)} min</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-muted font-medium">Precio:</span>
                      <span className="font-mono font-bold text-text-primary text-sm">
                        ${formatServicioPrecio(s.precio)} <span className="text-[10px] text-text-muted font-normal">MXN</span>
                      </span>
                    </div>
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      )}
    </section>
  );
}
