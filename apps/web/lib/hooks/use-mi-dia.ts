"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAuthMe } from "./use-auth-me";
import { useCitasNegocio, type CitasFiltros } from "./use-negocio-citas";
import { useProfesionales, useServicios, useSucursales } from "./use-negocio-queries";
import { useProfessionalWeeklySchedule } from "./use-negocio-horarios";
import { getBusinessToday } from "@/lib/utils/business-date";
import { buildMiDia, getBusinessMinutes } from "@/lib/utils/mi-dia";

const MINUTO = 60_000;
const subscribeMinuto = (onChange: () => void) => {
  const id = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(id);
};
const getMinuto = () => Math.floor(Date.now() / MINUTO);
// En el servidor no hay "ahora" estable: evita desajustes de hidratación en la cuenta regresiva.
const getMinutoServidor = () => null;

/** Datos de "Mi día" del profesional. El tiempo real de citas ya lo abre DashboardView. */
export function useMiDia(filtros?: CitasFiltros) {
  const { data: auth } = useAuthMe();
  const negocio = auth?.negocio;
  const profesionalId = auth?.access?.profesionalId ?? undefined;
  const citasQuery = useCitasNegocio(filtros);
  const { data: serviciosRes } = useServicios();
  const { data: sucursalesRes } = useSucursales();
  const { data: profesionalesRes } = useProfesionales();
  const horarioQuery = useProfessionalWeeklySchedule(profesionalId);

  const minuto = useSyncExternalStore(subscribeMinuto, getMinuto, getMinutoServidor);
  const zona = negocio?.zona_horaria;
  const ahoraFecha = minuto === null ? new Date() : new Date(minuto * MINUTO);
  const hoy = getBusinessToday(zona, ahoraFecha);
  const ahora = minuto === null ? null : getBusinessMinutes(zona, ahoraFecha);

  const citas = citasQuery.data?.citas;
  const resumen = useMemo(() => buildMiDia(citas ?? [], hoy, ahora), [citas, hoy, ahora]);
  const servicios = serviciosRes?.servicios;
  const sucursales = sucursalesRes?.sucursales;
  const profesionales = profesionalesRes?.profesionales;
  const yo = profesionales?.find((p) => p.id === profesionalId);

  return {
    nombre: yo?.nombre ?? auth?.perfil?.nombres ?? "",
    negocioNombre: negocio?.nombre_comercial ?? "",
    hoy,
    ahora,
    resumen,
    citasLoading: citasQuery.isLoading,
    citasError: citasQuery.isError,
    refetchCitas: citasQuery.refetch,
    horarios: horarioQuery.data?.horarios,
    horarioLoading: horarioQuery.isLoading,
    servicios: servicios ?? [],
    sucursales: sucursales ?? [],
    profesionales: profesionales ?? [],
  };
}
