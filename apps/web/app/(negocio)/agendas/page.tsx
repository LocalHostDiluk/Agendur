import { NextResponse } from "next/server";
import { HydrationBoundary } from "@tanstack/react-query";
import {
  getRequestCookiesOrNull,
  resolveNegocioSsrContext,
  buildDehydratedState,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import { consultarServicios } from "@/lib/backend/servicios/catalogo";
import { consultarProfesionales } from "@/lib/backend/profesionales/consultar-profesionales";
import { consultarCitasNegocio } from "@/lib/backend/reservas/citas-negocio";
import {
  getTodayString,
  getMondayOfDate,
  getSundayOfDate,
} from "@/lib/utils/agenda-date";
import AgendasView from "./AgendasView";

async function AgendasHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <AgendasView />;

  const today = getTodayString(ctx.me?.negocio?.zona_horaria);
  const monday = getMondayOfDate(today);
  const sunday = getSundayOfDate(today);

  const dehydratedState = await buildDehydratedState(async (queryClient) => {
    const [serviciosRes, profesionalesRes, citasRes] = await Promise.all([
      consultarServicios(ctx.access).catch(() => null),
      consultarProfesionales(ctx.access, null, null).catch(() => null),
      consultarCitasNegocio(ctx.access, {
        sucursalId: null,
        fechaInicio: monday,
        fechaFin: sunday,
        estado: null,
      }).catch(() => null),
    ]);

    if (serviciosRes) {
      queryClient.setQueryData(["negocio", "servicios"], wrapQueryPayload(serviciosRes));
    }
    if (profesionalesRes) {
      queryClient.setQueryData(
        ["negocio", "profesionales", undefined],
        wrapQueryPayload(profesionalesRes),
      );
    }
    if (citasRes && !(citasRes instanceof NextResponse)) {
      queryClient.setQueryData(
        ["negocio", "citas", { fechaInicio: monday, fechaFin: sunday }],
        wrapQueryPayload(citasRes),
      );
    }
  });

  return (
    <HydrationBoundary state={dehydratedState}>
      <AgendasView initialDate={today} />
    </HydrationBoundary>
  );
}

export default function AgendasPage() {
  if (!getRequestCookiesOrNull()) {
    return <AgendasView />;
  }
  return <AgendasHydratedPage />;
}
