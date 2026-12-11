import { HydrationBoundary } from "@tanstack/react-query";
import { NextResponse } from "next/server";
import { hasCapability } from "@/lib/auth/negocio-access";
import { consultarReportesNegocio } from "@/lib/backend/reportes/consultar-reportes";
import {
  buildDehydratedState,
  getRequestCookiesOrNull,
  hasActiveNegocioSubscription,
  resolveNegocioSsrContext,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import type { ReportesQueryParams } from "@/lib/types";
import { ReportesView } from "./ReportesView";

async function ReportesHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <ReportesView />;

  const initialSucursalId = ctx.access.role === "receptionist" ? ctx.access.sucursalId : null;
  const initialParams: ReportesQueryParams = { rango: "30d", sucursalId: initialSucursalId };

  const canRead =
    hasCapability(ctx.access, "appointments:read") &&
    (await hasActiveNegocioSubscription(ctx.access.negocioId, ctx.me));

  const state = await buildDehydratedState(async (queryClient) => {
    if (!canRead) return;
    const res = await consultarReportesNegocio(ctx.access, initialParams);
    if (!(res instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "reportes", initialParams], wrapQueryPayload(res));
    }
  });

  return (
    <HydrationBoundary state={state}>
      <ReportesView initialSucursalId={initialSucursalId} />
    </HydrationBoundary>
  );
}

export default function ReportesPage() {
  if (!getRequestCookiesOrNull()) {
    return <ReportesView />;
  }
  return <ReportesHydratedPage />;
}
