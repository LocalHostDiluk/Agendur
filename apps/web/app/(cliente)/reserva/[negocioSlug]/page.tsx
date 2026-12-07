import { HydrationBoundary } from "@tanstack/react-query";
import { BookingPortal } from "@/components/cliente/BookingPortal";
import { getCachedCatalogoNegocio } from "@/lib/backend/reservas/catalogo-publico";
import { buildDehydratedState, wrapQueryPayload } from "@/lib/query/ssr-prefetch";

export default async function ReservaNegocioPage({
  params,
  searchParams,
}: {
  params: Promise<{ negocioSlug: string }>;
  searchParams: Promise<{ fidelidad?: string }>;
}) {
  const { negocioSlug } = await params;
  const { fidelidad } = await searchParams;

  let catalogo: Awaited<ReturnType<typeof getCachedCatalogoNegocio>> | undefined;
  try {
    catalogo = await getCachedCatalogoNegocio(negocioSlug);
  } catch {
    catalogo = undefined;
  }

  if (!catalogo) {
    return (
      <main>
        <BookingPortal negocioSlug={negocioSlug} fidelidadToken={fidelidad ?? null} />
      </main>
    );
  }

  const state = await buildDehydratedState(async (queryClient) => {
    queryClient.setQueryData(
      ["cliente", "catalogo", negocioSlug],
      wrapQueryPayload({ data: catalogo }),
    );
  });

  return (
    <main>
      <HydrationBoundary state={state}>
        <BookingPortal negocioSlug={negocioSlug} fidelidadToken={fidelidad ?? null} />
      </HydrationBoundary>
    </main>
  );
}
