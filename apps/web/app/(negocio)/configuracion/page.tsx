import { HydrationBoundary } from "@tanstack/react-query";
import { NextResponse } from "next/server";
import { hasCapability } from "@/lib/auth/negocio-access";
import { getCachedConfiguracion } from "@/lib/backend/configuracion/configuracion";
import { getCachedPersonal } from "@/lib/backend/personal/directorio";
import { getCachedProfesionales } from "@/lib/backend/profesionales/consultar-profesionales";
import { getSubscriptionUsage } from "@/lib/payments";
import {
  buildDehydratedState,
  getRequestCookiesOrNull,
  resolveNegocioSsrContext,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import type { ConfigTab } from "@/lib/utils/configuracion-constants";
import ConfiguracionView from "./ConfiguracionView";

const VALID_TABS: readonly ConfigTab[] = [
  "perfil",
  "politicas",
  "usuarios",
  "plantillas",
  "suscripcion",
  "plan",
  "facturacion",
];

function resolveInitialTab(tabParam?: string): ConfigTab {
  if (tabParam && VALID_TABS.includes(tabParam as ConfigTab)) {
    return tabParam as ConfigTab;
  }
  return "perfil";
}

async function ConfiguracionHydratedPage({ initialTab }: { initialTab: ConfigTab }) {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <ConfiguracionView initialTab={initialTab} />;

  const isUsersTab = initialTab === "usuarios";
  const isBillingTab = initialTab === "suscripcion" || initialTab === "plan" || initialTab === "facturacion";

  const state = await buildDehydratedState(async (queryClient) => {
    const [configRes, personalRes, profRes, billingUsage] = await Promise.all([
      hasCapability(ctx.access, "config:read") ? getCachedConfiguracion(ctx.access) : null,
      isUsersTab && hasCapability(ctx.access, "staff:read") ? getCachedPersonal(ctx.access) : null,
      isUsersTab && hasCapability(ctx.access, "appointments:read") ? getCachedProfesionales(ctx.access) : null,
      isBillingTab && hasCapability(ctx.access, "billing:read")
        ? getSubscriptionUsage(ctx.access.negocioId).catch(() => null)
        : null,
    ]);

    if (configRes && !(configRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "configuracion"], wrapQueryPayload(configRes));
    }
    if (personalRes && !(personalRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "personal"], wrapQueryPayload(personalRes));
    }
    if (profRes && !(profRes instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "profesionales", undefined], wrapQueryPayload(profRes));
    }
    if (billingUsage) {
      const negocio = ctx.me?.negocio;
      queryClient.setQueryData(
        ["negocio", "suscripcion"],
        wrapQueryPayload({
          data: {
            ...(negocio ? { negocio: { id: negocio.id, nombre_comercial: negocio.nombre_comercial, slug: negocio.slug } } : {}),
            ...billingUsage,
          },
        }),
      );
    }
  });

  return (
    <HydrationBoundary state={state}>
      <ConfiguracionView initialTab={initialTab} />
    </HydrationBoundary>
  );
}

export default async function ConfiguracionPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
} = {}) {
  const initialTab = searchParams ? resolveInitialTab((await searchParams).tab) : "perfil";
  if (!getRequestCookiesOrNull()) {
    return <ConfiguracionView initialTab={initialTab} />;
  }
  return <ConfiguracionHydratedPage initialTab={initialTab} />;
}
