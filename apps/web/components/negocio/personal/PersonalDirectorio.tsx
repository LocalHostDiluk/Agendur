import { useMemo } from "react";
import type { Sucursal, Servicio, Cita, UnifiedColaborador } from "@/lib/types";
import { buildPersonalDirectorioIndex } from "@/lib/utils/personal-colaboradores";
import { PersonalColaboradorCard } from "./PersonalColaboradorCard";
import { PersonalColaboradorRow } from "./PersonalColaboradorRow";
import { PersonalColaboradorActions } from "./PersonalColaboradorActions";

interface PersonalDirectorioProps {
  colaboradoresFiltrados: UnifiedColaborador[]; sucursales: Sucursal[]; servicios: Servicio[]; citas: Cita[];
  canWriteStaff: boolean; setActiveTab: (tab: "directorio" | "horarios") => void;
  setColaboradorAEditar: (colab: UnifiedColaborador | null) => void;
  setIsEditModalOpen: (open: boolean) => void;
  handleToggleActivo: (colab: UnifiedColaborador) => Promise<void>;
  handleEliminarColaborador: (colab: UnifiedColaborador) => Promise<void>;
}

const COLUMNAS = ["Colaborador", "Rol", "Sucursal", "Especialidades", "Citas", "Estado", "Acciones"];

export function PersonalDirectorio({ colaboradoresFiltrados, sucursales, servicios, citas,
  canWriteStaff, setActiveTab, setColaboradorAEditar, setIsEditModalOpen,
  handleToggleActivo, handleEliminarColaborador }: PersonalDirectorioProps) {
  const index = useMemo(
    () => buildPersonalDirectorioIndex(sucursales, servicios, citas),
    [sucursales, servicios, citas],
  );
  const itemsProps = colaboradoresFiltrados.map((colab) => ({
    ...index.getColabDetails(colab),
    colab,
    canWriteStaff,
    onToggleActivo: handleToggleActivo,
    acciones: (
      <PersonalColaboradorActions colab={colab} esActivo={colab.activo !== false} setActiveTab={setActiveTab} setColaboradorAEditar={setColaboradorAEditar} setIsEditModalOpen={setIsEditModalOpen} handleToggleActivo={handleToggleActivo} handleEliminarColaborador={handleEliminarColaborador} />
    ),
  }));

  return (
    <div className="space-y-5">
      <div className="sm:hidden space-y-3" data-testid="colaboradores-mobile-list">
        {itemsProps.map((props, idx) => (
          <div key={`mob-${props.colab.id}`} className={idx >= 6 ? "panel-row-deferred" : undefined}>
            <PersonalColaboradorCard {...props} />
          </div>
        ))}
      </div>

      <div className="hidden sm:block bg-surface border border-border rounded-2xl overflow-hidden shadow-xs panel-grid-isolated">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <caption className="sr-only">Directorio del equipo</caption>
            <thead>
              <tr className="border-b border-border bg-surface-alt">
                {COLUMNAS.map((col) => (
                  <th
                    key={col}
                    scope="col"
                    className={`p-3.5 text-text-secondary font-semibold uppercase tracking-wider text-[11px] ${col === "Citas" ? "text-center" : ""} ${col === "Acciones" ? "text-right" : ""}`}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {itemsProps.map((props) => <PersonalColaboradorRow key={`desk-${props.colab.id}`} {...props} />)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
