import { HydrationBoundary } from "@tanstack/react-query";
import { NextResponse } from "next/server";
import { hasCapability } from "@/lib/auth/negocio-access";
import { getCachedConfiguracion } from "@/lib/backend/configuracion/configuracion";
import {
  buildDehydratedState,
  getRequestCookiesOrNull,
  resolveNegocioSsrContext,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import { OnboardingView } from "./OnboardingView";

async function OnboardingHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <OnboardingView />;

  const state = await buildDehydratedState(async (queryClient) => {
    if (!hasCapability(ctx.access, "config:read")) return;
    const configRes = await getCachedConfiguracion(ctx.access);
    if (!(configRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "configuracion"], wrapQueryPayload(configRes));
    }
  });

  return (
    <HydrationBoundary state={state}>
      <OnboardingView />
    </HydrationBoundary>
  );
}

export default function OnboardingPage() {
  if (!getRequestCookiesOrNull()) {
    return <OnboardingView />;
  }
  return <OnboardingHydratedPage />;
}
