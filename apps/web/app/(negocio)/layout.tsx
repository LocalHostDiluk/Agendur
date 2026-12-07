import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { NegocioShell } from "@/components/negocio/shell/NegocioShell";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { getCachedNegocioAccess, NegocioAccessError } from "@/lib/auth/negocio-access";
import { getCachedAuthMePayload } from "@/lib/backend/auth/bootstrap";
import { getCachedSucursales } from "@/lib/backend/sucursales/servicio";
import { createServerQueryClient } from "@/lib/query/server-client";
import { SIDEBAR_COLLAPSE_KEY } from "@/lib/utils/shell-navigation";

function getRequestCookiesOrNull() {
  try {
    return cookies();
  } catch (error) {
    if (error instanceof Error && error.message.includes("outside a request scope")) {
      return null;
    }
    throw error;
  }
}

async function NegocioHydratedShell({
  children,
  cookiePromise,
}: {
  children: React.ReactNode;
  cookiePromise: ReturnType<typeof cookies>;
}) {
  const cookieStore = await cookiePromise;
  const initialCollapsed = cookieStore.get(SIDEBAR_COLLAPSE_KEY)?.value === "true";
  const queryClient = createServerQueryClient();

  try {
    const access = await getCachedNegocioAccess();
    const [authResult, sucursalesResult] = await Promise.all([
      getCachedAuthMePayload(),
      getCachedSucursales(access),
    ]);

    if (authResult.ok) {
      queryClient.setQueryData(["auth", "me"], {
        success: true,
        ok: true,
        data: authResult.data,
        ...authResult.data,
      });
    }
    if (!(sucursalesResult instanceof NextResponse)) {
      queryClient.setQueryData(["negocio", "sucursales"], {
        success: true,
        ok: true,
        ...sucursalesResult,
      });
    }
  } catch (error) {
    if (error instanceof NegocioAccessError && error.status === 401) {
      queryClient.clear();
      redirect("/login");
    }
  }

  const dehydratedState = dehydrate(queryClient);
  queryClient.clear();

  return (
    <QueryProvider>
      <HydrationBoundary state={dehydratedState}>
        <NegocioShell initialCollapsed={initialCollapsed}>{children}</NegocioShell>
      </HydrationBoundary>
    </QueryProvider>
  );
}

export default function NegocioLayout({ children }: LayoutProps<"/">) {
  const cookiePromise = getRequestCookiesOrNull();
  if (!cookiePromise) {
    return (
      <QueryProvider>
        <NegocioShell initialCollapsed={false}>{children}</NegocioShell>
      </QueryProvider>
    );
  }
  return (
    <NegocioHydratedShell cookiePromise={cookiePromise}>
      {children}
    </NegocioHydratedShell>
  );
}
