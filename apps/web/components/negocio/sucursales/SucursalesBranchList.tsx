"use client";

import { Building2 } from "lucide-react";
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

export function SucursalesBranchList({
  sucursales,
  isLoading,
  isError,
  negocioSlug,
  updatingBranchId = null,
  canWriteBranches = true,
  onRetry,
  onCreateFirst,
  onEdit,
  onToggleActiva,
  onDelete,
}: SucursalesBranchListProps) {
  return (
    <section id="panel-sucursales" role="tabpanel" aria-labelledby="tab-sucursales" className="space-y-6">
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
            <Building2 className="w-7 h-7 text-grape mx-auto" strokeWidth={1.75} />
            <h3 className="text-lg font-bricolage font-bold text-text-primary">Aún no hay sucursales registradas</h3>
            <p className="text-xs sm:text-sm text-text-secondary">Solicita a un administrador registrar la primera sede física.</p>
          </div>
        ))}

      {!isLoading && !isError && sucursales.length > 0 && (
        <div className="space-y-4">
          <div className="hidden sm:block rounded-2xl bg-surface border border-border overflow-hidden shadow-xs panel-grid-isolated">
            <div className="overflow-x-auto">
              <table className="hidden sm:table w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-alt border-b border-border text-[11px] sm:text-xs font-semibold text-text-secondary uppercase tracking-wider">
                    <th scope="col" className="py-3.5 px-4 sm:px-6">Sucursal</th>
                    <th scope="col" className="py-3.5 px-4">Dirección</th>
                    <th scope="col" className="py-3.5 px-4">Teléfono</th>
                    <th scope="col" className="py-3.5 px-4 text-center">Equipo</th>
                    <th scope="col" className="py-3.5 px-4 text-center">Estado</th>
                    <th scope="col" className="py-3.5 px-4 sm:px-6 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs sm:text-sm">
                  {sucursales.map((suc) => (
                    <SucursalesBranchRow
                      key={suc.id}
                      sucursal={suc}
                      negocioSlug={negocioSlug}
                      canWrite={canWriteBranches}
                      isUpdating={updatingBranchId === suc.id}
                      onEdit={onEdit}
                      onToggleActiva={onToggleActiva}
                      onDelete={onDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="block sm:hidden space-y-4">
            {sucursales.map((suc, idx) => {
              const card = (
                <SucursalesBranchCard
                  key={suc.id}
                  sucursal={suc}
                  negocioSlug={negocioSlug}
                  canWrite={canWriteBranches}
                  isUpdating={updatingBranchId === suc.id}
                  onEdit={onEdit}
                  onToggleActiva={onToggleActiva}
                  onDelete={onDelete}
                />
              );
              return idx >= 4 ? <div key={suc.id} className="panel-row-deferred">{card}</div> : card;
            })}
          </div>
        </div>
      )}
    </section>
  );
}
