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
import PersonalView from "./PersonalView";

export type { UnifiedColaborador } from "@/lib/types";

async function PersonalHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <PersonalView />;

  const hoy = getBusinessToday(ctx.me?.negocio?.zona_horaria) ?? undefined;
  const citasFiltros = hoy ? { fechaInicio: hoy } : undefined;
  const canReadAppointments =
    hasCapability(ctx.access, "appointments:read") &&
    (await hasActiveNegocioSubscription(ctx.access.negocioId, ctx.me));

  const state = await buildDehydratedState(async (queryClient) => {
    const [profesionalesRes, serviciosRes, citasRes] = await Promise.all([
      hasCapability(ctx.access, "appointments:read") ? getCachedProfesionales(ctx.access) : null,
      hasCapability(ctx.access, "services:read") ? getCachedServicios(ctx.access) : null,
      canReadAppointments
        ? consultarCitasNegocio(ctx.access, {
            sucursalId: null,
            fechaInicio: hoy ?? null,
            fechaFin: null,
            estado: null,
          })
        : null,
    ]);

    if (profesionalesRes && !(profesionalesRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "profesionales", undefined], wrapQueryPayload(profesionalesRes));
    }
    if (serviciosRes && !(serviciosRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "servicios"], wrapQueryPayload(serviciosRes));
    }
    if (citasRes && !(citasRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "citas", citasFiltros], wrapQueryPayload(citasRes));
    }
  });

  return (
    <HydrationBoundary state={state}>
      <PersonalView initialCitasFiltros={citasFiltros} />
    </HydrationBoundary>
  );
}

export default function PersonalPage() {
  if (!getRequestCookiesOrNull()) {
    return <PersonalView />;
  }
  return <PersonalHydratedPage />;
}
