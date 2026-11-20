"use client";

import Link from "next/link";
import { Building2, ExternalLink, Store } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import {
  formatSucursalLocation,
  getSucursalPersonalCount,
  type SucursalWithPersonal,
} from "@/lib/utils/sucursales-formatters";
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
  canWriteBranches?: boolean;
  onRetry: () => void;
  onCreateFirst: () => void;
  onDelete: (sucursal: SucursalWithPersonal) => void;
}

export function SucursalesBranchList({
  sucursales,
  isLoading,
  isError,
  negocioSlug,
  canWriteBranches = true,
  onRetry,
  onCreateFirst,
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
          <div className="hidden sm:block rounded-2xl bg-surface border border-border overflow-hidden shadow-xs">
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
                      onDelete={onDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="block sm:hidden space-y-4">
            {sucursales.map((suc) =>
              canWriteBranches ? (
                <SucursalesBranchCard key={suc.id} sucursal={suc} negocioSlug={negocioSlug} onDelete={onDelete} />
              ) : (
                <div key={suc.id} className="p-4 sm:p-5 rounded-2xl bg-surface border border-border shadow-xs space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-grape-soft text-grape flex items-center justify-center shrink-0">
                        <Store className="w-4 h-4" strokeWidth={1.75} />
                      </div>
                      <h3 className="font-bricolage font-bold text-base text-text-primary leading-tight">{suc.nombre}</h3>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {suc.es_matriz && <Badge variant="neutral" size="sm" dot={false}>MATRIZ</Badge>}
                      <Badge variant={suc.activa ? "success" : "neutral"} size="sm" dot>{suc.activa ? "ACTIVA" : "INACTIVA"}</Badge>
                    </div>
                  </div>
                  <div className="space-y-2 pt-1 border-t border-border/60 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-text-muted font-medium">Dirección:</span>
                      <span className="font-mono text-text-secondary text-right">{formatSucursalLocation(suc)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-muted font-medium">Teléfono:</span>
                      <span className="font-mono text-text-primary font-semibold">{suc.telefono}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-muted font-medium">Equipo:</span>
                      <span className="text-text-secondary">{getSucursalPersonalCount(suc)} Profesionales</span>
                    </div>
                  </div>
                  {negocioSlug && (
                    <div className="pt-2 border-t border-border flex items-center justify-between">
                      <Link href={`/reserva/${negocioSlug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-grape hover:underline font-semibold text-xs" aria-label={`Ver portal público de reservas para ${suc.nombre}`}>
                        <span>Portal público</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </div>
              ),
            )}
          </div>
        </div>
      )}
    </section>
  );
}
