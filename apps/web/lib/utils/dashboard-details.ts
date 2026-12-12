import { graciaPagoHasta } from "@/lib/utils/gracia-pago";
import type { AuthMeResponse, Cita, Profesional, Servicio, Sucursal, Suscripcion } from "@/lib/types";

interface DashboardBannerDetailsOptions {
  auth: AuthMeResponse | undefined;
  suscripcion: Suscripcion | null | undefined;
  sucursalesList: Sucursal[];
  configNombre?: string;
  sucursalesUsadas?: number;
  sucursalesLimite?: number;
  estaVencida?: boolean;
}

export interface DashboardPortalSetup {
  isCatalogLoaded: boolean;
  hasBranch: boolean;
  activeServicesCount: number;
  activeProfessionalsCount: number;
  hasAssignedProfessional: boolean;
  isPending: boolean;
  completedSteps: number;
}

function isSuscripcionExpiredFallback(suscripcion: Suscripcion | null | undefined): boolean {
  if (!suscripcion) return false;
  if (suscripcion.estado === "canceled" || suscripcion.estado === "paused") {
    return true;
  }
  const now = Date.now();
  if (suscripcion.estado === "past_due") return graciaPagoHasta(suscripcion.current_period_end).getTime() < now;
  if (suscripcion.estado === "trialing" && suscripcion.trial_ends_at && new Date(suscripcion.trial_ends_at).getTime() < now) {
    return true;
  }
  return Boolean(suscripcion.current_period_end && new Date(suscripcion.current_period_end).getTime() < now);
}

export function getDashboardPortalSetup({
  sucursalesCount,
  servicios,
  profesionales,
}: {
  sucursalesCount: number;
  servicios: Servicio[] | undefined;
  profesionales: Array<Profesional & { serviciosIds?: string[] }> | undefined;
}): DashboardPortalSetup {
  const isCatalogLoaded = servicios !== undefined && profesionales !== undefined;
  const hasBranch = sucursalesCount > 0;
  const activeServicesCount = (servicios ?? []).filter((s) => s.activo !== false).length;
  const activeProfessionals = (profesionales ?? []).filter((p) => p.activo !== false);
  const activeProfessionalsCount = activeProfessionals.length;
  const hasAssignedProfessional = activeProfessionals.some((p) => (p.serviciosIds?.length ?? 0) > 0);
  const isPending = isCatalogLoaded && hasBranch && (activeServicesCount === 0 || !hasAssignedProfessional);
  const completedSteps = (hasBranch ? 1 : 0) + (activeServicesCount > 0 ? 1 : 0) + (hasAssignedProfessional ? 1 : 0);

  return {
    isCatalogLoaded, hasBranch, activeServicesCount,
    activeProfessionalsCount, hasAssignedProfessional, isPending, completedSteps,
  };
}

export function getDashboardBannerDetails({
  auth, suscripcion, sucursalesList, configNombre, sucursalesUsadas, sucursalesLimite, estaVencida,
}: DashboardBannerDetailsOptions) {
  const negocio = auth?.negocio;
  const resolvedEstaVencida =
    typeof estaVencida === "boolean" ? estaVencida : isSuscripcionExpiredFallback(suscripcion);
  return {
    nombreNegocioRescatado: negocio?.nombre_comercial ?? configNombre ??
      (sucursalesList[0]?.nombre ? sucursalesList[0].nombre : null),
    nombreUsuario: auth?.perfil?.nombres ?? auth?.user?.email ?? "bienvenido",
    nombreNegocio: negocio?.nombre_comercial,
    suscripcion,
    estaVencida: resolvedEstaVencida,
    planNombre: suscripcion?.plan_nombre ?? "Estándar",
    sucursalesCount: sucursalesList.length,
    sucursalesUsadas: sucursalesUsadas ?? auth?.sucursalesCount ??
      (sucursalesList.length > 0 ? sucursalesList.length : 0),
    sucursalesLimite: sucursalesLimite ?? suscripcion?.limite_sucursales ??
      (sucursalesList.length > 0 ? Math.max(sucursalesList.length, 2) : 2),
  };
}

export function getDashboardCurrentAppointments(citas: Cita[], hoy: string | null) {
  const citasHoy = hoy ? citas.filter((cita) => cita.fecha === hoy) : [];
  const citasPendientes = citasHoy.filter((cita) => cita.estado === "pendiente_pago");
  const ingresosConfirmados = citas
    .filter((cita) => cita.estado === "confirmada" || cita.estado === "completada")
    .reduce((total, cita) => total + (cita.precio_total ?? 0), 0);
  return { citasHoy, citasPendientes, ingresosConfirmados };
}
