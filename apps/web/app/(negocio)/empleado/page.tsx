import { HydrationBoundary } from "@tanstack/react-query";
import { NextResponse } from "next/server";
import { hasCapability } from "@/lib/auth/negocio-access";
import { consultarCitasNegocio } from "@/lib/backend/reservas/citas-negocio";
import {
  buildDehydratedState,
  getRequestCookiesOrNull,
  resolveNegocioSsrContext,
  wrapQueryPayload,
} from "@/lib/query/ssr-prefetch";
import EmpleadoView from "./EmpleadoView";
import type { CitasFiltros } from "@/lib/hooks/use-negocio-citas";

export type { CitasFiltros } from "@/lib/hooks/use-negocio-citas";

function rolSucursalId(access: { sucursalId: string | null; role: string; profesionalId: string | null }): string | undefined {
  if (access.role === "professional") return undefined;
  return access.sucursalId ?? undefined;
}

async function EmpleadoHydratedPage() {
  const ctx = await resolveNegocioSsrContext();
  if (!ctx) return <EmpleadoView canReadAppointments={false} canWriteAppointments={false} rol="receptionist" />;

  const canReadAppointments = hasCapability(ctx.access, "appointments:read");
  const canWriteAppointments = hasCapability(ctx.access, "appointments:write");

  const citasFiltros: CitasFiltros = {
    ...(rolSucursalId(ctx.access) ? { sucursalId: rolSucursalId(ctx.access) } : {}),
  };

  const state = await buildDehydratedState(async (queryClient) => {
    if (canReadAppointments) {
      const citasRes = await consultarCitasNegocio(ctx.access, {
        sucursalId: rolSucursalId(ctx.access) ?? null,
        fechaInicio: null,
        fechaFin: null,
        estado: null,
      });
      if (!(citasRes instanceof NextResponse)) {
        queryClient.setQueryData(["negocio", "citas", citasFiltros], wrapQueryPayload(citasRes));
      }
    }

    const mePayload = {
      user: ctx.me?.user,
      negocio: ctx.me?.negocio,
      suscripcion: ctx.me?.suscripcion,
      estaVencida: ctx.me?.estaVencida,
      access: ctx.access,
    };
    queryClient.setQueryData(["auth", "me"], {
      success: true,
      ok: true,
      ...mePayload,
    });
  });

  return (
    <HydrationBoundary state={state}>
      <EmpleadoView
        initialCitasFiltros={citasFiltros}
        canReadAppointments={canReadAppointments}
        canWriteAppointments={canWriteAppointments}
        rol={ctx.access.role}
        profesionalId={ctx.access.profesionalId ?? undefined}
        userEmail={ctx.me?.user.email ?? undefined}
      />
    </HydrationBoundary>
  );
}

export default function EmpleadoPage() {
  if (!getRequestCookiesOrNull()) {
    return <EmpleadoView canReadAppointments={false} canWriteAppointments={false} rol="receptionist" />;
  }
  return <EmpleadoHydratedPage />;
}
