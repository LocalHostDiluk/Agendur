"use client";

import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DashboardBanners } from "@/components/negocio/dashboard/DashboardBanners";
import { DashboardAtajos } from "@/components/negocio/dashboard/DashboardAtajos";
import { DashboardKpis } from "@/components/negocio/dashboard/DashboardKpis";
import { DashboardGraficas } from "@/components/negocio/dashboard/DashboardGraficas";
import { DashboardCitas } from "@/components/negocio/dashboard/DashboardCitas";
import { DashboardMiDia } from "@/components/negocio/dashboard/DashboardMiDia";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import { useProfesionales, useSucursales, useServicios } from "@/lib/hooks/use-negocio-queries";
import { useCitasNegocio, type CitasFiltros } from "@/lib/hooks/use-negocio-citas";
import { useDashboardActions } from "@/lib/hooks/use-dashboard-actions";
import { useCitasRealtime } from "@/lib/hooks/use-citas-realtime";
import { useSelectedBranchId } from "@/lib/hooks/use-shell-branch";
import type { NegocioConfig, RangoCitas, Suscripcion } from "@/lib/types";
import type { SubscriptionUsageStats } from "@/lib/payments/types";
import { getDashboardIncomeMetrics, getDashboardOccupancy, getDashboardAbsences } from "@/lib/utils/dashboard-metrics";
import { getDashboardDailySeries, getDashboardMonthlySeries } from "@/lib/utils/dashboard-series";
import { getDashboardBannerDetails, getDashboardCurrentAppointments, getDashboardPortalSetup } from "@/lib/utils/dashboard-details";
import { getBusinessToday } from "@/lib/utils/business-date";
import { DashboardLoading } from "./loading";

interface DashboardViewProps {
  initialCitasFiltros?: CitasFiltros;
}

export function DashboardView({ initialCitasFiltros }: DashboardViewProps) {
  const [copied, setCopied] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [rangoCitas, setRangoCitas] = useState<RangoCitas>("30d");
  const selectedBranchId = useSelectedBranchId();
  const queryClient = useQueryClient();

  const { data: auth, isLoading: authLoading, isError: authError, refetch: refetchAuth } = useAuthMe();
  const { data: sucursalesResponse, refetch: refetchSucursales } = useSucursales();
  const { data: serviciosResponse } = useServicios();
  const { data: profesionalesResponse } = useProfesionales();
  const { data: citasResponse, isLoading: citasLoading, isError: citasError, refetch: refetchCitas } = useCitasNegocio(initialCitasFiltros);

  const cachedSub = queryClient.getQueryData<{ data?: Partial<SubscriptionUsageStats> & { suscripcion?: Suscripcion } }>(["negocio", "suscripcion"]);
  const cachedConfig = queryClient.getQueryData<{ configuracion?: Partial<NegocioConfig> }>(["negocio", "configuracion"]);

  const sucursalesList = useMemo(() => sucursalesResponse?.sucursales ?? [], [sucursalesResponse?.sucursales]);
  const serviciosList = useMemo(() => serviciosResponse?.servicios ?? [], [serviciosResponse?.servicios]);
  const negocio = auth?.negocio;
  useCitasRealtime(negocio?.id);

  const suscripcion = cachedSub?.data?.suscripcion ?? auth?.suscripcion;
  const activeBranchId = selectedBranchId && (sucursalesList.length === 0 || sucursalesList.some((s) => s.id === selectedBranchId)) ? selectedBranchId : "";
  const citas = useMemo(() => {
    const allCitas = citasResponse?.citas ?? [];
    return activeBranchId ? allCitas.filter((c) => (c.sucursal_id ?? c.sucursalId) === activeBranchId) : allCitas;
  }, [citasResponse?.citas, activeBranchId]);

  const hoy = getBusinessToday(negocio?.zona_horaria);
  const { citasHoy, citasPendientes, ingresosConfirmados } = useMemo(
    () => getDashboardCurrentAppointments(citas, hoy),
    [citas, hoy],
  );
  const negocioSlug = negocio?.slug;
  const bannerDetails = getDashboardBannerDetails({
    auth,
    suscripcion,
    sucursalesList,
    configNombre: cachedConfig?.configuracion?.nombreNegocio,
    sucursalesUsadas: cachedSub?.data?.sucursales_creadas,
    sucursalesLimite: cachedSub?.data?.sucursales_limite,
    estaVencida: cachedSub?.data?.esta_vencida ?? auth?.estaVencida,
  });

  const { ingresosMesActual, tendenciaIngresos } = useMemo(() => getDashboardIncomeMetrics(citas, ingresosConfirmados, hoy), [citas, ingresosConfirmados, hoy]);
  const tasaOcupacion = useMemo(() => getDashboardOccupancy(citas), [citas]);
  const { tasaInasistencias, totalCanceladas, inasistenciasElevadas } = useMemo(() => getDashboardAbsences(citas), [citas]);
  const citasPorDia = useMemo(() => getDashboardDailySeries(citas, rangoCitas, hoy), [citas, rangoCitas, hoy]);
  const ingresosPorMes = useMemo(() => getDashboardMonthlySeries(citas, hoy), [citas, hoy]);
  const totalCitasMostradas = useMemo(() => citasPorDia.reduce((acc, curr) => acc + curr.citas, 0), [citasPorDia]);
  const totalIngresos6Meses = useMemo(() => ingresosPorMes.reduce((acc, curr) => acc + curr.ingresos, 0), [ingresosPorMes]);

  const { handleRetryAll, copyBookingUrl } = useDashboardActions({
    negocioSlug, setCopied, setIsRetrying, refetchAuth, refetchSucursales, refetchCitas,
  });

  if (authLoading) return <DashboardLoading />;
  if (auth?.access?.role === "professional") return <DashboardMiDia initialCitasFiltros={initialCitasFiltros} />;
  const isSyncError = Boolean(authError || !auth);
  const isOnboardingRequired = !isSyncError && auth?.onboardingStatus === "required";
  const portalSetup = getDashboardPortalSetup({
    sucursalesCount: sucursalesList.length,
    servicios: serviciosResponse?.servicios,
    profesionales: profesionalesResponse?.profesionales,
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <DashboardBanners
        {...bannerDetails} isSyncError={isSyncError} isOnboardingRequired={isOnboardingRequired}
        negocioSlug={negocioSlug} copied={copied} copyBookingUrl={copyBookingUrl}
        handleRetryAll={handleRetryAll} isRetrying={isRetrying} portalSetup={portalSetup}
      />
      {(isSyncError || isOnboardingRequired) && <DashboardAtajos sucursalesCount={sucursalesList.length} />}
      <DashboardKpis
        isSyncError={isSyncError} citasError={citasError} citasCount={citas.length}
        citasHoyCount={citasHoy.length} citasPendientesCount={citasPendientes.length}
        ingresosMesActual={ingresosMesActual} tendenciaIngresos={tendenciaIngresos}
        tasaOcupacion={tasaOcupacion} tasaInasistencias={tasaInasistencias}
        totalCanceladas={totalCanceladas} inasistenciasElevadas={inasistenciasElevadas}
      />
      <DashboardGraficas
        rangoCitas={rangoCitas} setRangoCitas={setRangoCitas}
        citasPorDia={citasPorDia} totalCitasMostradas={totalCitasMostradas}
        ingresosPorMes={ingresosPorMes} totalIngresos6Meses={totalIngresos6Meses}
        isSyncError={isSyncError} citasError={citasError}
        handleRetryAll={handleRetryAll} isRetrying={isRetrying}
      />
      <DashboardCitas
        citasLoading={citasLoading} citasError={citasError} citas={citas}
        sucursales={sucursalesList} servicios={serviciosList}
        handleRetryAll={handleRetryAll} isRetrying={isRetrying}
        copyBookingUrl={copyBookingUrl} negocioSlug={negocioSlug} copied={copied}
      />
    </div>
  );
}
