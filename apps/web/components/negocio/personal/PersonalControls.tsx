"use client";
import { Users, Calendar } from "lucide-react";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { ListToolbar } from "@/components/ui/ListToolbar";
import type { Sucursal } from "@/lib/types";
import type { EstadoCounts, EstadoFiltro } from "@/lib/utils/list-filters";
type PersonalTab = "directorio" | "horarios";
interface PersonalControlsProps {
  activeTab: PersonalTab; setActiveTab: (tab: PersonalTab) => void;
  totalColaboradores: number; sucursales: Sucursal[];
  selectedSucursalId: string; setSelectedSucursalId: (id: string) => void;
  searchQuery: string; setSearchQuery: (query: string) => void;
  estado: EstadoFiltro; setEstado: (estado: EstadoFiltro) => void;
  counts: EstadoCounts; visibleCount: number;
}
export function PersonalControls({ activeTab, setActiveTab, totalColaboradores, sucursales,
  selectedSucursalId, setSelectedSucursalId, searchQuery, setSearchQuery,
  estado, setEstado, counts, visibleCount }: PersonalControlsProps) {
  return (
    <div className="space-y-4">
      <div className="border-b border-border pb-3">
        <SegmentedTabs<PersonalTab>
          ariaLabel="Vistas de personal"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            { id: "directorio", label: "Directorio", icon: <Users className="w-4 h-4" aria-hidden="true" />, count: totalColaboradores },
            { id: "horarios", label: "Horarios semanales", icon: <Calendar className="w-4 h-4" aria-hidden="true" /> },
          ]}
        />
      </div>
      {totalColaboradores > 0 && (
        <ListToolbar
          query={searchQuery} onQueryChange={setSearchQuery}
          searchLabel="Buscar colaborador" placeholder="Buscar por nombre, rol o servicio…"
          estado={estado} onEstadoChange={setEstado} counts={counts}
          estadoLabels={{ todos: "Todos", activos: "Activos", inactivos: "Inactivos" }}
          visibleCount={visibleCount}
        >
          {sucursales.length > 1 && (
            <select
              value={selectedSucursalId}
              onChange={(e) => setSelectedSucursalId(e.target.value)}
              className="select-native h-10 px-3 rounded-[var(--radius-md)] bg-surface border border-border text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
              aria-label="Filtrar por sucursal"
            >
              <option value="todas">Todas las sedes</option>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}{s.es_matriz ? " (Matriz)" : ""}</option>
              ))}
            </select>
          )}
        </ListToolbar>
      )}
    </div>
  );
}
