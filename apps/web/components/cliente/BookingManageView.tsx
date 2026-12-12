"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/query/api-client";
import { BookingConfirmation } from "./BookingConfirmation";
import { PortalSkeletons } from "./PortalSkeletons";
import type { Cita, ComprobantePublicoCita } from "@/lib/types";

export interface BookingManageViewProps {
  negocioSlug: string;
  token: string;
  initialData?: ComprobantePublicoCita | null;
}

export function BookingManageView({
  negocioSlug,
  token,
  initialData = null,
}: BookingManageViewProps) {
  const queryClient = useQueryClient();
  const [showCancelInfo, setShowCancelInfo] = useState(false);

  const query = useQuery({
    queryKey: ["cliente", "reserva-token", token],
    queryFn: ({ signal }) =>
      apiFetch<{ data: ComprobantePublicoCita }>(
        `/api/cliente/reservas/${encodeURIComponent(token)}?slug=${encodeURIComponent(negocioSlug)}`,
        { signal },
      ).then((res) => res.data),
    initialData: initialData ?? undefined,
    enabled: Boolean(token),
    // Mientras el pago está pendiente se consulta de nuevo: el webhook de Stripe confirma la cita en segundos.
    refetchInterval: (q) => (q.state.data?.cita.estado_pago === "pendiente" ? 10_000 : false),
    staleTime: 60 * 1000,
  });

  if (query.isPending && !query.data) return <PortalSkeletons />;

  if (query.isError || !query.data) {
    return (
      <div className="min-h-screen bg-[#1D1720] text-[#F3EEDF] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-surface text-text-primary rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-bricolage text-2xl font-bold">No encontramos esta cita</h1>
          <p className="text-sm text-text-secondary">
            El enlace de comprobante es incorrecto o la cita ya no está disponible.
          </p>
          <Link
            href={`/reserva/${negocioSlug}`}
            className="inline-flex min-h-[44px] px-6 py-2.5 rounded-xl bg-grape text-white font-semibold text-sm items-center justify-center"
          >
            Ir al portal de reservas
          </Link>
        </div>
      </div>
    );
  }

  const { cita, negocio, sucursal, servicio, profesionalNombre } = query.data;
  const handleCitaUpdated = (updated: Cita) => {
    queryClient.setQueryData(["cliente", "reserva-token", token], {
      ...query.data,
      cita: updated,
    });
  };

  return (
    <BookingConfirmation
      negocio={negocio}
      sucursalActiva={sucursal}
      servicioActivo={servicio}
      profesionalNombre={profesionalNombre}
      cita={cita}
      horaDisponible={cita.hora_inicio?.slice(0, 5)}
      nombre={cita.cliente_nombre || ""}
      apellido={cita.cliente_apellido || ""}
      gestionToken={token}
      showCancelInfo={showCancelInfo}
      setShowCancelInfo={setShowCancelInfo}
      onCitaUpdated={handleCitaUpdated}
    />
  );
}
