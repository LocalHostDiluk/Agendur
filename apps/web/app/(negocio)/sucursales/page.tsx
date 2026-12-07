import { HydrationBoundary } from "@tanstack/react-query";
import { NextResponse } from "next/server";
import { hasCapability } from "@/lib/auth/negocio-access";
import { getCachedServicios } from "@/lib/backend/servicios/catalogo";
import {
  buildDehydratedState,
  getRequestCookiesOrNull,
  resolveNegocioSsrContext,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import { SucursalesView } from "./SucursalesView";

async function SucursalesHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <SucursalesView />;

  const state = await buildDehydratedState(async (queryClient) => {
    if (!hasCapability(ctx.access, "services:read")) return;
    const serviciosRes = await getCachedServicios(ctx.access);
    if (!(serviciosRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "servicios"], wrapQueryPayload(serviciosRes));
    }
  });

  return (
    <HydrationBoundary state={state}>
      <SucursalesView />
    </HydrationBoundary>
  );
}

export default function SucursalesPage() {
  if (!getRequestCookiesOrNull()) {
    return <SucursalesView />;
  }
  return <SucursalesHydratedPage />;
}
