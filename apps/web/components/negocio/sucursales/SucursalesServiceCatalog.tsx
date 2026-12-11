"use client";

import { Scissors } from "lucide-react";
import { ListToolbar } from "@/components/ui/ListToolbar";
import { ListNoResults } from "@/components/ui/ListNoResults";
import { useListFilters } from "@/lib/hooks/use-list-filters";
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

const isServicioActivo = (s: Servicio) => s.activo !== false;
const serviceSearchFields = (s: Servicio) => [s.nombre, s.descripcion];

export function SucursalesServiceCatalog({
  servicios, isLoading, isError, updatingServiceId, canWriteServices = true,
  onRetry, onCreateFirst, onEdit, onToggleActivo, onDelete,
}: SucursalesServiceCatalogProps) {
  const filters = useListFilters(servicios, { isActivo: isServicioActivo, searchFields: serviceSearchFields });
  const itemProps = { canWrite: canWriteServices, onEdit, onToggleActivo, onDelete };

  return (
    <section id="panel-servicios" role="tabpanel" aria-labelledby="tab-servicios" className="space-y-4">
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
            <Scissors className="w-7 h-7 text-grape mx-auto" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-lg font-bricolage font-bold text-text-primary">Tu catálogo de servicios está vacío</h3>
            <p className="text-xs sm:text-sm text-text-secondary">Solicita a un administrador dar de alta los servicios del negocio.</p>
          </div>
        ))}

      {!isLoading && !isError && servicios.length > 0 && (
        <>
          <ListToolbar
            query={filters.query} onQueryChange={filters.setQuery}
            searchLabel="Buscar servicio" placeholder="Buscar por nombre o descripción…"
            estado={filters.estado} onEstadoChange={filters.setEstado} counts={filters.counts}
            estadoLabels={{ todos: "Todos", activos: "Activos", inactivos: "Pausados" }}
            visibleCount={filters.filtered.length}
          />
          {filters.filtered.length === 0 ? (
            <ListNoResults title="Ningún servicio coincide" onClear={filters.clear} />
          ) : (
            <>
              <div className="hidden sm:block rounded-2xl bg-surface border border-border overflow-hidden shadow-xs panel-grid-isolated">
                <div className="overflow-x-auto">
                  <table className="hidden sm:table w-full text-left border-collapse">
                    <caption className="sr-only">Catálogo de servicios, en el orden en que aparecen en el portal</caption>
                    <thead>
                      <tr className="bg-surface-alt border-b border-border text-[11px] sm:text-xs font-semibold text-text-secondary uppercase tracking-wider">
                        <th scope="col" className="py-3 px-4 sm:px-6">Servicio</th>
                        <th scope="col" className="py-3 px-4">Duración</th>
                        <th scope="col" className="py-3 px-4 text-right">Precio</th>
                        <th scope="col" className="py-3 px-4">Estado</th>
                        <th scope="col" className="py-3 px-4 sm:px-6 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-xs sm:text-sm">
                      {filters.filtered.map((s) => (
                        <SucursalesServiceRow key={s.id} servicio={s} isUpdating={updatingServiceId === s.id} {...itemProps} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="block sm:hidden space-y-3">
                {filters.filtered.map((s, idx) => (
                  <div key={s.id} className={idx >= 4 ? "panel-row-deferred" : undefined}>
                    <SucursalesServiceCard servicio={s} isUpdating={updatingServiceId === s.id} {...itemProps} />
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
