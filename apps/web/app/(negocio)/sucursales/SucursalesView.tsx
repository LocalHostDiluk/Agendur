"use client";

import { useState } from "react";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import { useSucursales, useServicios } from "@/lib/hooks/use-negocio-queries";
import { useSucursalesMutations } from "@/lib/hooks/use-sucursales-mutations";
import { PlanPausadosAviso } from "@/components/negocio/PlanPausadosAviso";
import { SucursalesHeader, type SucursalesTab } from "@/components/negocio/sucursales/SucursalesHeader";
import { SucursalesTabs } from "@/components/negocio/sucursales/SucursalesTabs";
import { SucursalesBranchList } from "@/components/negocio/sucursales/SucursalesBranchList";
import { SucursalesServiceCatalog } from "@/components/negocio/sucursales/SucursalesServiceCatalog";
import { SucursalesModals } from "@/components/negocio/sucursales/SucursalesModals";
import type { SucursalWithPersonal } from "@/lib/utils/sucursales-formatters";
import type { Servicio } from "@/lib/types";

export function SucursalesView() {
  const [activeTab, setActiveTab] = useState<SucursalesTab>("sucursales");
  const [modalSucursalOpen, setModalSucursalOpen] = useState(false);
  const [modalServicioOpen, setModalServicioOpen] = useState(false);
  const [sucursalToEdit, setSucursalToEdit] = useState<SucursalWithPersonal | null>(null);
  const [servicioToEdit, setServicioToEdit] = useState<Servicio | null>(null);

  const { data: auth } = useAuthMe();
  const capabilities = auth?.access?.capabilities;
  const hasCapabilities = Array.isArray(capabilities);
  const canWriteBranches = hasCapabilities ? capabilities.includes("branches:write") : true;
  const canWriteServices = hasCapabilities ? capabilities.includes("services:write") : true;

  const { data: sucursalesData, isLoading: loadingSucursales, isError: errorSucursales, refetch: refetchSucursales } = useSucursales();
  const { data: serviciosData, isLoading: loadingServicios, isError: errorServicios, refetch: refetchServicios } = useServicios();

  const {
    updatingBranchId, updatingServiceId, dialogProps,
    handleToggleSucursalActiva, handleToggleServicioActivo, handleDeleteSucursal, handleDeleteServicio,
  } = useSucursalesMutations({ refetchSucursales, refetchServicios });

  const sucursales: SucursalWithPersonal[] = sucursalesData?.sucursales ?? [];
  const servicios: Servicio[] = serviciosData?.servicios ?? [];
  const limiteSucursales = auth?.suscripcion?.limite_sucursales;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <SucursalesHeader
        activeTab={activeTab}
        canWriteBranches={canWriteBranches}
        canWriteServices={canWriteServices}
        limiteSucursales={typeof limiteSucursales === "number" && sucursales.length >= limiteSucursales ? limiteSucursales : undefined}
        onOpenModalSucursal={() => { setSucursalToEdit(null); setModalSucursalOpen(true); }}
        onOpenModalServicio={() => { setServicioToEdit(null); setModalServicioOpen(true); }}
      />
      <PlanPausadosAviso suscripcion={auth?.suscripcion} pausados={sucursales.filter((s) => s.pausada_por_plan && !s.activa).length} />
      <SucursalesTabs
        activeTab={activeTab} onTabChange={setActiveTab}
        sucursalesCount={sucursales.length} servicios={servicios} canWriteServices={canWriteServices}
        loadingSucursales={loadingSucursales} loadingServicios={loadingServicios}
      />
      {activeTab === "sucursales" ? (
        <SucursalesBranchList
          sucursales={sucursales} isLoading={loadingSucursales} isError={errorSucursales}
          negocioSlug={auth?.negocio?.slug} updatingBranchId={updatingBranchId}
          canWriteBranches={canWriteBranches} onRetry={() => refetchSucursales()}
          onCreateFirst={() => { setSucursalToEdit(null); setModalSucursalOpen(true); }}
          onEdit={(suc) => { setSucursalToEdit(suc); setModalSucursalOpen(true); }}
          onToggleActiva={handleToggleSucursalActiva} onDelete={handleDeleteSucursal}
        />
      ) : (
        <SucursalesServiceCatalog
          servicios={servicios} isLoading={loadingServicios} isError={errorServicios}
          updatingServiceId={updatingServiceId} canWriteServices={canWriteServices}
          onRetry={() => refetchServicios()}
          onCreateFirst={() => { setServicioToEdit(null); setModalServicioOpen(true); }}
          onEdit={(serv) => { setServicioToEdit(serv); setModalServicioOpen(true); }}
          onToggleActivo={handleToggleServicioActivo} onDelete={handleDeleteServicio}
        />
      )}
      <SucursalesModals
        modalSucursalOpen={modalSucursalOpen && canWriteBranches}
        onCloseModalSucursal={() => { setModalSucursalOpen(false); setSucursalToEdit(null); }}
        sucursalToEdit={sucursalToEdit}
        isFirstBranch={sucursales.length === 0 && !sucursalToEdit}
        sucursalDefaults={{
          ciudad: auth?.negocio?.ciudad ?? "",
          telefono: auth?.perfil?.telefono ?? "",
          zonaHoraria: auth?.negocio?.zona_horaria ?? "America/Mexico_City",
        }}
        modalServicioOpen={modalServicioOpen && canWriteServices}
        onCloseModalServicio={() => { setModalServicioOpen(false); setServicioToEdit(null); }}
        servicioToEdit={servicioToEdit}
        dialogProps={dialogProps}
      />
    </div>
  );
}
