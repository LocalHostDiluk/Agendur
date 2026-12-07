"use client";

import { Scissors } from "lucide-react";
import type { Servicio } from "@/lib/types";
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
  onEdit?: (servicio: Servicio) => void;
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
  onEdit,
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
          <div className="hidden sm:block rounded-2xl bg-surface border border-border overflow-hidden shadow-xs panel-grid-isolated">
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
                      onEdit={onEdit}
                      onToggleActivo={onToggleActivo}
                      onDelete={onDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="block sm:hidden space-y-4">
            {servicios.map((s, idx) => {
              const card = (
                <SucursalesServiceCard
                  key={s.id}
                  servicio={s}
                  isUpdating={updatingServiceId === s.id}
                  canWrite={canWriteServices}
                  onEdit={onEdit}
                  onToggleActivo={onToggleActivo}
                  onDelete={onDelete}
                />
              );
              return idx >= 4 ? <div key={s.id} className="panel-row-deferred">{card}</div> : card;
            })}
          </div>
        </div>
      )}
    </section>
  );
}
