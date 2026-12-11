import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HydrationBoundary } from "@tanstack/react-query";
import { BookingManageView } from "@/components/cliente/BookingManageView";
import { consultarReservaPorToken } from "@/lib/backend/reservas/gestion-publica";
import { buildDehydratedState } from "@/lib/query/ssr-prefetch";

export const metadata: Metadata = {
  title: "Tu cita | Agendur",
  robots: { index: false, follow: false },
};

export default async function ReservaCitaTokenPage({
  params,
}: {
  params: Promise<{ negocioSlug: string; token: string }>;
}) {
  const { negocioSlug, token } = await params;

  let comprobante: Awaited<ReturnType<typeof consultarReservaPorToken>> = null;
  let failed = false;
  try {
    comprobante = await consultarReservaPorToken(token, negocioSlug);
  } catch {
    failed = true;
    comprobante = null;
  }

  if (!failed && !comprobante && process.env.NODE_ENV === "production") {
    notFound();
  }

  if (!comprobante) {
    return (
      <main>
        <BookingManageView negocioSlug={negocioSlug} token={token} />
      </main>
    );
  }

  const state = await buildDehydratedState(async (queryClient) => {
    queryClient.setQueryData(["cliente", "reserva-token", token], comprobante);
  });

  return (
    <main>
      <HydrationBoundary state={state}>
        <BookingManageView negocioSlug={negocioSlug} token={token} initialData={comprobante} />
      </HydrationBoundary>
    </main>
  );
}
