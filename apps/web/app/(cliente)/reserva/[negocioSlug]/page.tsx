import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HydrationBoundary } from "@tanstack/react-query";
import { BookingPortal } from "@/components/cliente/BookingPortal";
import { getCachedCatalogoNegocio } from "@/lib/backend/reservas/catalogo-publico";
import { buildDehydratedState, wrapQueryPayload } from "@/lib/query/ssr-prefetch";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ negocioSlug: string }>;
}): Promise<Metadata> {
  const { negocioSlug } = await params;
  try {
    const catalogo = await getCachedCatalogoNegocio(negocioSlug);
    const nombre = catalogo?.negocio?.nombre_comercial as string | undefined;
    if (!nombre) return { title: "Reserva tu cita | Agendur" };
    const logo = catalogo?.negocio?.logo_url as string | null | undefined;
    return {
      title: `Reserva en ${nombre} | Agendur`,
      description: `Agenda tu cita en línea con ${nombre}. Elige sucursal, día, servicio y horario al instante.`,
      openGraph: {
        title: `Reserva en ${nombre}`,
        description: `Agenda tu cita en línea con ${nombre} sin llamadas.`,
        ...(logo ? { images: [{ url: logo }] } : {}),
      },
    };
  } catch {
    return { title: "Reserva tu cita | Agendur" };
  }
}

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
  let failed = false;
  try {
    catalogo = await getCachedCatalogoNegocio(negocioSlug);
  } catch {
    failed = true;
    catalogo = undefined;
  }

  if (!failed && !catalogo && process.env.NODE_ENV === "production") {
    notFound();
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
