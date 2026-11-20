"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useAuthMe, useCatalogo, useSucursales, useServicios, useCitasNegocio,
  useProfesionales, useUpdateProfesional, useDeleteProfesional, useConfirmDialog,
  usePersonalMutations, usePersonalActions } from "@/lib/hooks";
import { PersonalError, PersonalEmpty, PersonalDirectorio, PersonalHeader,
  PersonalControls, PersonalLoading, PersonalHorarios, PersonalModals } from "@/components/negocio";
import type { UnifiedColaborador } from "@/lib/types";
import { mergePersonalColaboradores, filterPersonalColaboradores } from "@/lib/utils/personal-colaboradores";

export default function PersonalView({ initialTab = "directorio", initialPermisosOpen = false }: {
  initialTab?: "directorio" | "horarios"; initialPermisosOpen?: boolean;
} = {}) {
  const [activeTab, setActiveTab] = useState<"directorio" | "horarios">(initialTab);
  const [selectedSucursalId, setSelectedSucursalId] = useState<string>("todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPermisosModalOpen, setIsPermisosModalOpen] = useState(initialPermisosOpen);
  const [colaboradorAEditar, setColaboradorAEditar] = useState<UnifiedColaborador | null>(null);
  const [colaboradoresLocales, setColaboradoresLocales] = useState<UnifiedColaborador[]>([]);

  const confirmDialog = useConfirmDialog();
  const updateProfesional = useUpdateProfesional();
  const deleteProfesional = useDeleteProfesional();
  const { data: auth, isLoading: authLoading, isError: authError } = useAuthMe();
  const negocioSlug = auth?.negocio?.slug;
  const canReadStaff = auth?.access?.capabilities.includes("staff:read") ?? false;
  const canWriteStaff = auth?.access?.capabilities.includes("staff:write") ?? false;
  const { data: profesionalesData, isLoading: profesionalesLoading, isError: profesionalesError,
    refetch: refetchProfesionales } = useProfesionales();
  const { data: catalogoData, isLoading: catalogoLoading, isError: catalogoError,
    refetch: refetchCatalogo } = useCatalogo(negocioSlug);
  const { data: sucursalesData, isLoading: sucursalesLoading, isError: sucursalesError,
    refetch: refetchSucursales } = useSucursales();
  const { data: serviciosData } = useServicios();
  const { data: citasData } = useCitasNegocio();

  const sucursales = useMemo(() => sucursalesData?.sucursales ?? [], [sucursalesData?.sucursales]);
  const servicios = useMemo(() => serviciosData?.servicios ?? [], [serviciosData?.servicios]);
  const citas = useMemo(() => citasData?.citas ?? [], [citasData?.citas]);
  const todosLosColaboradores = useMemo(() => {
    return mergePersonalColaboradores(profesionalesData, catalogoData, colaboradoresLocales);
  }, [profesionalesData, catalogoData, colaboradoresLocales]);
  const colaboradoresFiltrados = useMemo(() => {
    return filterPersonalColaboradores(todosLosColaboradores, selectedSucursalId, searchQuery, servicios);
  }, [todosLosColaboradores, selectedSucursalId, searchQuery, servicios]);
  const { handleColaboradorCreado, handleColaboradorActualizado, handleRetryAll } = usePersonalActions({
    setColaboradoresLocales, refetchProfesionales, refetchCatalogo, refetchSucursales,
  });
  const { handleToggleActivo, handleEliminarColaborador } = usePersonalMutations({
    confirmDialog, updateProfesional, deleteProfesional, setColaboradoresLocales,
  });

  const isLoading = (authLoading || profesionalesLoading || catalogoLoading || sucursalesLoading) &&
    !profesionalesData && !catalogoData;
  const isError = (authError || profesionalesError || catalogoError || sucursalesError) &&
    !profesionalesData && !catalogoData;

  return (
    <>
      {!authLoading && auth && !canReadStaff ? (
        <div
          role="alert"
          className="bg-surface border border-border rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-3"
        >
          <div className="size-12 rounded-full bg-danger/15 text-danger flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-bricolage font-bold text-lg text-text-primary">
            Acceso restringido
          </h2>
          <p className="text-sm text-text-secondary">
            No tienes permiso para consultar el directorio del personal.
          </p>
          <div className="pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--action-bg)] text-[var(--action-fg)] hover:bg-[var(--action-hover)] text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
            >
              Volver al dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
          <PersonalHeader canWriteStaff={canWriteStaff} setIsPermisosModalOpen={setIsPermisosModalOpen} setIsModalOpen={setIsModalOpen} />
          <PersonalControls activeTab={activeTab} setActiveTab={setActiveTab} totalColaboradores={todosLosColaboradores.length} sucursales={sucursales} selectedSucursalId={selectedSucursalId} setSelectedSucursalId={setSelectedSucursalId} searchQuery={searchQuery} setSearchQuery={setSearchQuery} />
          {isLoading && <PersonalLoading />}
          {!isLoading && isError && <PersonalError handleRetryAll={handleRetryAll} />}
          {!isLoading && !isError && colaboradoresFiltrados.length === 0 && <PersonalEmpty searchQuery={searchQuery} setSearchQuery={setSearchQuery} setIsModalOpen={setIsModalOpen} />}
          {!isLoading && !isError && colaboradoresFiltrados.length > 0 && (
            <>
              {activeTab === "directorio" && <PersonalDirectorio colaboradoresFiltrados={colaboradoresFiltrados} sucursales={sucursales} servicios={servicios} citas={citas} canWriteStaff={canWriteStaff} setActiveTab={setActiveTab} setColaboradorAEditar={setColaboradorAEditar} setIsEditModalOpen={setIsEditModalOpen} handleToggleActivo={handleToggleActivo} handleEliminarColaborador={handleEliminarColaborador} />}
              {activeTab === "horarios" && <PersonalHorarios colaboradoresFiltrados={colaboradoresFiltrados} todosLosColaboradores={todosLosColaboradores} sucursales={sucursales} canWrite={canWriteStaff} />}
            </>
          )}
          <PersonalModals isPermisosModalOpen={isPermisosModalOpen} setIsPermisosModalOpen={setIsPermisosModalOpen} isModalOpen={isModalOpen} setIsModalOpen={setIsModalOpen} isEditModalOpen={isEditModalOpen} setIsEditModalOpen={setIsEditModalOpen} colaboradorAEditar={colaboradorAEditar} setColaboradorAEditar={setColaboradorAEditar} sucursales={sucursales} servicios={servicios} handleColaboradorCreado={handleColaboradorCreado} handleColaboradorActualizado={handleColaboradorActualizado} dialogProps={confirmDialog.dialogProps} />
        </div>
      )}
    </>
  );
}
