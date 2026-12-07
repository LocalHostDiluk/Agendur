import { NextResponse } from "next/server";
import { HydrationBoundary } from "@tanstack/react-query";
import {
  getRequestCookiesOrNull,
  resolveNegocioSsrContext,
  hasActiveNegocioSubscription,
  buildDehydratedState,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import { consultarServicios } from "@/lib/backend/servicios/catalogo";
import { consultarProfesionales } from "@/lib/backend/profesionales/consultar-profesionales";
import { consultarCitasNegocio } from "@/lib/backend/reservas/citas-negocio";
import { getTodayString } from "@/lib/utils/agenda-date";
import AgendasView from "./AgendasView";

async function AgendasHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <AgendasView />;

  const initialDate = getTodayString(ctx.me?.negocio?.zona_horaria);
  const dehydratedState = await buildDehydratedState(async (queryClient) => {
    const [serviciosRes, profesionalesRes, citasRes] = await Promise.all([
      consultarServicios(ctx.access).catch(() => null),
      consultarProfesionales(ctx.access, null, null).catch(() => null),
      hasActiveNegocioSubscription(ctx.access.negocioId, ctx.me).then((active) =>
        active
          ? consultarCitasNegocio(ctx.access, {
              sucursalId: null,
              fechaInicio: initialDate,
              fechaFin: initialDate,
              estado: null,
            }).catch(() => null)
          : null,
      ),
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
        ["negocio", "citas", { fechaInicio: initialDate, fechaFin: initialDate }],
        wrapQueryPayload(citasRes),
      );
    }
  });

  return (
    <HydrationBoundary state={dehydratedState}>
      <AgendasView initialDate={initialDate} />
    </HydrationBoundary>
  );
}

export default function AgendasPage() {
  if (!getRequestCookiesOrNull()) {
    return <AgendasView />;
  }
  return <AgendasHydratedPage />;
}
