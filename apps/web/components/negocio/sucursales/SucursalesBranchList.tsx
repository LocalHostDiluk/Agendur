"use client";

import Link from "next/link";
import { Building2, ExternalLink } from "lucide-react";
import { ListToolbar } from "@/components/ui/ListToolbar";
import { ListNoResults } from "@/components/ui/ListNoResults";
import { useListFilters } from "@/lib/hooks/use-list-filters";
import type { SucursalWithPersonal } from "@/lib/utils/sucursales-formatters";
import { SucursalesLoadingSkeleton } from "./SucursalesSkeletons";
import { SucursalesError } from "./SucursalesError";
import { SucursalesEmpty } from "./SucursalesEmpty";
import { SucursalesBranchRow } from "./SucursalesBranchRow";
import { SucursalesBranchCard } from "./SucursalesBranchCard";

interface SucursalesBranchListProps {
  sucursales: SucursalWithPersonal[];
  isLoading: boolean;
  isError: boolean;
  negocioSlug?: string;
  updatingBranchId?: string | null;
  canWriteBranches?: boolean;
  onRetry: () => void;
  onCreateFirst: () => void;
  onEdit?: (sucursal: SucursalWithPersonal) => void;
  onToggleActiva?: (sucursal: SucursalWithPersonal) => void;
  onDelete: (sucursal: SucursalWithPersonal) => void;
}

const isActiva = (s: SucursalWithPersonal) => s.activa;
const branchSearchFields = (s: SucursalWithPersonal) => [s.nombre, s.direccion, s.ciudad, s.estado_provincia, s.telefono];

export function SucursalesBranchList({
  sucursales, isLoading, isError, negocioSlug, updatingBranchId = null, canWriteBranches = true,
  onRetry, onCreateFirst, onEdit, onToggleActiva, onDelete,
}: SucursalesBranchListProps) {
  const filters = useListFilters(sucursales, { isActivo: isActiva, searchFields: branchSearchFields });
  const itemProps = { canWrite: canWriteBranches, onEdit, onToggleActiva, onDelete };

  return (
    <section id="panel-sucursales" role="tabpanel" aria-labelledby="tab-sucursales" className="space-y-4">
      {isLoading && <SucursalesLoadingSkeleton />}
      {!isLoading && isError && (
        <SucursalesError
          title="No se pudieron cargar las sucursales"
          description="Ocurrió un problema de conexión con el servidor. Intenta recargar la información."
          onRetry={onRetry}
        />
      )}
      {!isLoading && !isError && sucursales.length === 0 &&
        (canWriteBranches ? (
          <SucursalesEmpty variant="sucursales" onCreateFirst={onCreateFirst} />
        ) : (
          <div className="p-10 rounded-2xl bg-surface border border-dashed border-border text-center space-y-2">
            <Building2 className="w-7 h-7 text-grape mx-auto" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-lg font-bricolage font-bold text-text-primary">Aún no hay sucursales registradas</h3>
            <p className="text-xs sm:text-sm text-text-secondary">Solicita a un administrador registrar la primera sede física.</p>
          </div>
        ))}

      {!isLoading && !isError && sucursales.length > 0 && (
        <>
          <ListToolbar
            query={filters.query} onQueryChange={filters.setQuery}
            searchLabel="Buscar sucursal" placeholder="Buscar por nombre, dirección o teléfono…"
            estado={filters.estado} onEstadoChange={filters.setEstado} counts={filters.counts}
            estadoLabels={{ todos: "Todas", activos: "Activas", inactivos: "Inactivas" }}
            visibleCount={filters.filtered.length}
          >
            {negocioSlug && (
              <Link
                href={`/reserva/${negocioSlug}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-[var(--radius-md)] text-grape text-xs font-semibold hover:bg-grape-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
              >
                <span>Portal público</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="sr-only">(se abre en una pestaña nueva)</span>
              </Link>
            )}
          </ListToolbar>

          {filters.filtered.length === 0 ? (
            <ListNoResults title="Ninguna sucursal coincide" onClear={filters.clear} />
          ) : (
            <>
              <div className="hidden sm:block rounded-2xl bg-surface border border-border overflow-hidden shadow-xs panel-grid-isolated">
                <div className="overflow-x-auto">
                  <table className="hidden sm:table w-full text-left border-collapse">
                    <caption className="sr-only">Sucursales del negocio</caption>
                    <thead>
                      <tr className="bg-surface-alt border-b border-border text-[11px] sm:text-xs font-semibold text-text-secondary uppercase tracking-wider">
                        <th scope="col" className="py-3 px-4 sm:px-6">Sucursal</th>
                        <th scope="col" className="py-3 px-4">Teléfono</th>
                        <th scope="col" className="py-3 px-4">Equipo</th>
                        <th scope="col" className="py-3 px-4">Estado</th>
                        <th scope="col" className="py-3 px-4 sm:px-6 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-xs sm:text-sm">
                      {filters.filtered.map((suc) => (
                        <SucursalesBranchRow key={suc.id} sucursal={suc} isUpdating={updatingBranchId === suc.id} {...itemProps} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="block sm:hidden space-y-3">
                {filters.filtered.map((suc, idx) => (
                  <div key={suc.id} className={idx >= 4 ? "panel-row-deferred" : undefined}>
                    <SucursalesBranchCard sucursal={suc} isUpdating={updatingBranchId === suc.id} {...itemProps} />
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
