import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui";
import type { Cita, Servicio, Sucursal } from "@/lib/types";
import { DashboardCitaCard } from "./DashboardCitaCard";
import { DashboardCitaRow } from "./DashboardCitaRow";

interface DashboardCitasViewsProps {
  citas: Cita[];
  sucursales?: Sucursal[];
  servicios?: Servicio[];
}

export function DashboardCitasViews({ citas, sucursales = [], servicios = [] }: DashboardCitasViewsProps) {
  const visibleCitas = citas.slice(0, 10);
  const sucursalMap = new Map(sucursales.map((s) => [s.id, s.nombre]));
  const servicioMap = new Map(servicios.map((s) => [s.id, s.nombre]));
  const getSucursalNombre = (cita: Cita) => {
    const id = cita.sucursal_id ?? cita.sucursalId;
    return id ? sucursalMap.get(id) : undefined;
  };
  const getServicioNombre = (cita: Cita) => {
    const id = cita.servicio_id ?? cita.servicioId;
    return id ? servicioMap.get(id) : undefined;
  };

  return (
    <>
      {/* Desktop Table view */}
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Folio</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Sede / Sucursal</TableHead>
              <TableHead>Servicio</TableHead>
              <TableHead>Fecha y Hora</TableHead>
              <TableHead>Precio</TableHead>
              <TableHead className="text-right">Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleCitas.map((cita) => (
              <DashboardCitaRow
                key={cita.id}
                cita={cita}
                sucursalNombre={getSucursalNombre(cita)}
                servicioNombre={getServicioNombre(cita)}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Cards view (Section 8) */}
      <div className="sm:hidden space-y-3">
        {visibleCitas.map((cita) => (
          <DashboardCitaCard
            key={cita.id}
            cita={cita}
            sucursalNombre={getSucursalNombre(cita)}
            servicioNombre={getServicioNombre(cita)}
          />
        ))}
      </div>
    </>
  );
}
