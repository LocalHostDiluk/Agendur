import { HydrationBoundary } from "@tanstack/react-query";
import { BookingPortal } from "@/components/cliente/BookingPortal";
import { getCachedCatalogoNegocio } from "@/lib/backend/reservas/catalogo-publico";
import { buildDehydratedState, wrapQueryPayload } from "@/lib/query/ssr-prefetch";

export default async function ReservaNegocioPage({
  params,
}: {
  params: Promise<{ negocioSlug: string }>;
}) {
  const { negocioSlug } = await params;

  let catalogo: Awaited<ReturnType<typeof getCachedCatalogoNegocio>> | undefined;
  try {
    catalogo = await getCachedCatalogoNegocio(negocioSlug);
  } catch {
    catalogo = undefined;
  }

  if (!catalogo) {
    return (
      <main>
        <BookingPortal negocioSlug={negocioSlug} />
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
        <BookingPortal negocioSlug={negocioSlug} />
      </HydrationBoundary>
    </main>
  );
}
