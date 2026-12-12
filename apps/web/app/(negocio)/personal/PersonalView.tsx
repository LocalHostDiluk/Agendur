"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import { useSucursales, useServicios, useProfesionales, usePersonal } from "@/lib/hooks/use-negocio-queries";
import { useCitasNegocio, type CitasFiltros } from "@/lib/hooks/use-negocio-citas";
import { useDeleteProfesional, useUpdateProfesional } from "@/lib/hooks/use-negocio-mutations";
import { useConfirmDialog } from "@/lib/hooks/use-confirm-dialog";
import { usePersonalMutations } from "@/lib/hooks/use-personal-mutations";
import { usePersonalActions } from "@/lib/hooks/use-personal-actions";
import { useCitasRealtime } from "@/lib/hooks/use-citas-realtime";
import { PersonalError } from "@/components/negocio/personal/PersonalError";
import { PersonalEmpty } from "@/components/negocio/personal/PersonalEmpty";
import { PersonalDirectorio } from "@/components/negocio/personal/PersonalDirectorio";
import { PersonalHeader } from "@/components/negocio/personal/PersonalHeader";
import { PersonalControls } from "@/components/negocio/personal/PersonalControls";
import { PersonalHorarios } from "@/components/negocio/personal/PersonalHorarios";
import { PersonalModals } from "@/components/negocio/personal/PersonalModals";
import { PlanPausadosAviso } from "@/components/negocio/PlanPausadosAviso";
import { ListNoResults } from "@/components/ui/ListNoResults";
import type { Profesional, UnifiedColaborador } from "@/lib/types";
import { mergePersonalColaboradores, filterPersonalColaboradores } from "@/lib/utils/personal-colaboradores";
import { countByEstado, matchesEstado, type EstadoFiltro } from "@/lib/utils/list-filters";
import { PersonalLoading } from "./loading";

export default function PersonalView({
  initialTab = "directorio",
  initialPermisosOpen = false,
  initialCitasFiltros,
}: {
  initialTab?: "directorio" | "horarios";
  initialPermisosOpen?: boolean;
  initialCitasFiltros?: CitasFiltros;
} = {}) {
  const [activeTab, setActiveTab] = useState<"directorio" | "horarios">(initialTab);
  const [selectedSucursalId, setSelectedSucursalId] = useState<string>("todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoFiltro>("todos");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPermisosModalOpen, setIsPermisosModalOpen] = useState(initialPermisosOpen);
  const [colaboradorAEditar, setColaboradorAEditar] = useState<UnifiedColaborador | null>(null);
  const [colaboradoresLocales, setColaboradoresLocales] = useState<UnifiedColaborador[]>([]);

  const queryClient = useQueryClient();
  const confirmDialog = useConfirmDialog();
  const updateProfesional = useUpdateProfesional();
  const deleteProfesional = useDeleteProfesional();
  const { data: auth, isLoading: authLoading, isError: authError } = useAuthMe();
  const negocioSlug = auth?.negocio?.slug;
  useCitasRealtime(auth?.negocio?.id);

  const canReadStaff = auth?.access?.capabilities.includes("staff:read") ?? false;
  const canWriteStaff = auth?.access?.capabilities.includes("staff:write") ?? false;
  const { data: profesionalesData, isLoading: profesionalesLoading, isError: profesionalesError, refetch: refetchProfesionales } = useProfesionales();
  const { data: personalData, isLoading: personalLoading, isError: personalError } = usePersonal();
  const { data: sucursalesData, isLoading: sucursalesLoading, isError: sucursalesError, refetch: refetchSucursales } = useSucursales();
  const { data: serviciosData } = useServicios();
  const { data: citasData } = useCitasNegocio(initialCitasFiltros);
  const cachedCatalogo = negocioSlug
    ? queryClient.getQueryData<{ data?: { profesionales?: Profesional[] } }>(["cliente", "catalogo", negocioSlug])
    : undefined;

  const sucursales = useMemo(() => sucursalesData?.sucursales ?? [], [sucursalesData?.sucursales]);
  const servicios = useMemo(() => serviciosData?.servicios ?? [], [serviciosData?.servicios]);
  const citas = useMemo(() => citasData?.citas ?? [], [citasData?.citas]);
  const serverColaboradores = useMemo(() =>
    (personalData?.personal ?? []).map((p) => ({
      id: p.id, kind: p.kind, nombre: p.nombre, apellido: p.apellido,
      sucursal_id: p.sucursalId ?? undefined, email: p.email, telefono: p.telefono,
      rol: p.rol, serviciosIds: p.servicioIds, activo: p.activo, pausado_por_plan: p.pausadoPorPlan, usuario_id: p.usuarioId,
    })),
    [personalData?.personal],
  );
  const todosLosColaboradores = useMemo(
    () => mergePersonalColaboradores(
      serverColaboradores.length === 0 ? profesionalesData : undefined,
      cachedCatalogo,
      colaboradoresLocales,
      serverColaboradores,
    ),
    [profesionalesData, cachedCatalogo, colaboradoresLocales, serverColaboradores],
  );
  const colaboradoresFiltrados = useMemo(
    () => filterPersonalColaboradores(todosLosColaboradores, selectedSucursalId, searchQuery, servicios)
      .filter((c) => matchesEstado(c.activo !== false, estadoFiltro)),
    [todosLosColaboradores, selectedSucursalId, searchQuery, servicios, estadoFiltro],
  );
  const estadoCounts = useMemo(() => countByEstado(todosLosColaboradores, (c) => c.activo !== false), [todosLosColaboradores]);
  const limpiarFiltros = () => { setSearchQuery(""); setEstadoFiltro("todos"); setSelectedSucursalId("todas"); };

  const limiteProfesionales = auth?.suscripcion?.limite_profesionales ?? 0;
  const staffLimitReached = limiteProfesionales > 0 && todosLosColaboradores.length >= limiteProfesionales;
  const { handleColaboradorCreado, handleColaboradorActualizado, handleRetryAll, openEditarModal } = usePersonalActions({
    setColaboradoresLocales, refetchProfesionales, refetchSucursales, setColaboradorAEditar, setIsEditModalOpen,
  });
  const { handleToggleActivo, handleEliminarColaborador } = usePersonalMutations({
    confirmDialog, updateProfesional, deleteProfesional, setColaboradoresLocales,
  });

  const isLoading = (authLoading || profesionalesLoading || sucursalesLoading || personalLoading) && !profesionalesData && !cachedCatalogo;
  const isError = (authError || profesionalesError || sucursalesError || personalError) && !profesionalesData && !cachedCatalogo;

  return (
    <>
      {!authLoading && auth && !canReadStaff ? (
        <div role="alert" className="bg-surface border border-border rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-3">
          <div className="size-12 rounded-full bg-danger/15 text-danger flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-bricolage font-bold text-lg text-text-primary">Acceso restringido</h2>
          <p className="text-sm text-text-secondary">No tienes permiso para consultar el directorio del personal.</p>
          <div className="pt-2">
            <Link href="/dashboard" className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--action-bg)] text-[var(--action-fg)] hover:bg-[var(--action-hover)] text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape">
              Volver al dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
          <PersonalHeader canWriteStaff={canWriteStaff} setIsPermisosModalOpen={setIsPermisosModalOpen} setIsModalOpen={setIsModalOpen} staffLimitReached={staffLimitReached} esOwner={auth?.access?.role === "owner"} />
          <PlanPausadosAviso suscripcion={auth?.suscripcion} pausados={todosLosColaboradores.filter((c) => c.pausado_por_plan && c.activo === false).length} />
          <PersonalControls activeTab={activeTab} setActiveTab={setActiveTab} totalColaboradores={todosLosColaboradores.length} sucursales={sucursales} selectedSucursalId={selectedSucursalId} setSelectedSucursalId={setSelectedSucursalId} searchQuery={searchQuery} setSearchQuery={setSearchQuery} estado={estadoFiltro} setEstado={setEstadoFiltro} counts={estadoCounts} visibleCount={colaboradoresFiltrados.length} />
          {isLoading && <PersonalLoading />}
          {!isLoading && isError && <PersonalError handleRetryAll={handleRetryAll} />}
          {!isLoading && !isError && todosLosColaboradores.length === 0 && <PersonalEmpty searchQuery={searchQuery} setSearchQuery={setSearchQuery} setIsModalOpen={setIsModalOpen} />}
          {!isLoading && !isError && todosLosColaboradores.length > 0 && colaboradoresFiltrados.length === 0 && <ListNoResults title="Ningún colaborador coincide" onClear={limpiarFiltros} />}
          {!isLoading && !isError && colaboradoresFiltrados.length > 0 && (
            <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
              {activeTab === "directorio" && <PersonalDirectorio colaboradoresFiltrados={colaboradoresFiltrados} sucursales={sucursales} servicios={servicios} citas={citas} canWriteStaff={canWriteStaff} setActiveTab={setActiveTab} setColaboradorAEditar={setColaboradorAEditar} setIsEditModalOpen={setIsEditModalOpen} handleToggleActivo={handleToggleActivo} handleEliminarColaborador={handleEliminarColaborador} />}
              {activeTab === "horarios" && <PersonalHorarios colaboradoresFiltrados={colaboradoresFiltrados} todosLosColaboradores={todosLosColaboradores} sucursales={sucursales} canWrite={canWriteStaff} onEditHorario={openEditarModal} />}
            </div>
          )}
          <PersonalModals isPermisosModalOpen={isPermisosModalOpen} setIsPermisosModalOpen={setIsPermisosModalOpen} isModalOpen={isModalOpen} setIsModalOpen={setIsModalOpen} isEditModalOpen={isEditModalOpen} setIsEditModalOpen={setIsEditModalOpen} colaboradorAEditar={colaboradorAEditar} setColaboradorAEditar={setColaboradorAEditar} sucursales={sucursales} servicios={servicios} handleColaboradorCreado={handleColaboradorCreado} handleColaboradorActualizado={handleColaboradorActualizado} dialogProps={confirmDialog.dialogProps} />
        </div>
      )}
    </>
  );
}
