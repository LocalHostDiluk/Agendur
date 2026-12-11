import { HydrationBoundary } from "@tanstack/react-query";
import { NextResponse } from "next/server";
import { hasCapability } from "@/lib/auth/negocio-access";
import { getCachedProfesionales } from "@/lib/backend/profesionales/consultar-profesionales";
import { consultarCitasNegocio } from "@/lib/backend/reservas/citas-negocio";
import { getCachedServicios } from "@/lib/backend/servicios/catalogo";
import {
  buildDehydratedState,
  getRequestCookiesOrNull,
  hasActiveNegocioSubscription,
  resolveNegocioSsrContext,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import { getBusinessToday } from "@/lib/utils/business-date";
import { getDashboardCitasWindow } from "@/lib/utils/dashboard-series";
import { DashboardView } from "./DashboardView";

async function DashboardHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <DashboardView />;

  const hoy = getBusinessToday(ctx.me?.negocio?.zona_horaria);
  const citasFiltros = getDashboardCitasWindow(hoy);
  const canReadAppointments =
    hasCapability(ctx.access, "appointments:read") &&
    (await hasActiveNegocioSubscription(ctx.access.negocioId, ctx.me));

  const state = await buildDehydratedState(async (queryClient) => {
    const [serviciosRes, profesionalesRes, citasRes] = await Promise.all([
      hasCapability(ctx.access, "services:read") ? getCachedServicios(ctx.access) : null,
      hasCapability(ctx.access, "appointments:read") ? getCachedProfesionales(ctx.access) : null,
      canReadAppointments
        ? consultarCitasNegocio(ctx.access, {
            sucursalId: null,
            fechaInicio: citasFiltros.fechaInicio,
            fechaFin: citasFiltros.fechaFin,
            estado: null,
          })
        : null,
    ]);

    if (serviciosRes && !(serviciosRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "servicios"], wrapQueryPayload(serviciosRes));
    }
    if (profesionalesRes && !(profesionalesRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "profesionales", undefined], wrapQueryPayload(profesionalesRes));
    }
    if (citasRes && !(citasRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "citas", citasFiltros], wrapQueryPayload(citasRes));
    }
  });

  return (
    <HydrationBoundary state={state}>
      <DashboardView initialCitasFiltros={citasFiltros} />
    </HydrationBoundary>
  );
}

export default function DashboardPage() {
  if (!getRequestCookiesOrNull()) {
    return <DashboardView />;
  }
  return <DashboardHydratedPage />;
}
