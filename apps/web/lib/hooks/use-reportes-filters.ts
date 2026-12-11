"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useAuthMe } from "./use-auth-me";
import { useSucursales } from "./use-negocio-queries";
import { normalizeBranchFilterId, readStoredBranchRaw, subscribeBranchChange } from "./use-shell-branch";
import { getBusinessToday } from "@/lib/utils/business-date";
import { addUtcDays, formatUtcDate, resolveReportDateRange } from "@/lib/utils/reportes-period";
import type { RangoReporte, ReportesQueryParams } from "@/lib/types";

const subscribeShellBranch = (onStoreChange: () => void) =>
  subscribeBranchChange(() => onStoreChange());

const getShellBranchSnapshot = () => normalizeBranchFilterId(readStoredBranchRaw());
const getServerBranchSnapshot = () => "";

export function useReportesFilters(initialSucursalId?: string | null) {
  const { data: auth } = useAuthMe();
  const { data: sucursalesData } = useSucursales();
  const todayIso = getBusinessToday(auth?.negocio?.zona_horaria) ?? formatUtcDate(new Date());

  const [rangoRapido, setRangoRapido] = useState<RangoReporte>("30d");
  const [fechaInicio, setFechaInicio] = useState<string>(() => addUtcDays(todayIso, -29));
  const [fechaFin, setFechaFin] = useState<string>(() => todayIso);
  const [branchOverride, setBranchOverride] = useState<string | null>(null);
  const shellBranch = useSyncExternalStore(subscribeShellBranch, getShellBranchSnapshot, getServerBranchSnapshot);

  const access = auth?.access;
  const isReceptionistLocked = access?.role === "receptionist" && Boolean(access.sucursalId);
  const isProfessionalView = access?.role === "professional";

  useEffect(() => {
    if (isReceptionistLocked) return;
    return subscribeBranchChange((raw) => {
      const next = normalizeBranchFilterId(raw);
      setBranchOverride(next || "todas");
    });
  }, [isReceptionistLocked]);

  const handleRangoChange = (next: RangoReporte) => {
    setRangoRapido(next);
    if (next === "personalizado" && (!fechaInicio || !fechaFin)) {
      setFechaInicio(addUtcDays(todayIso, -29));
      setFechaFin(todayIso);
    }
  };

  const allSucursales = sucursalesData?.sucursales ?? [];
  const allowedIds = access?.sucursalIds ?? (access?.sucursalId ? [access.sucursalId] : null);
  const sucursales = allowedIds?.length ? allSucursales.filter((s) => allowedIds.includes(s.id)) : allSucursales;

  const baseBranch = branchOverride ?? (initialSucursalId || shellBranch || "todas");
  const effectiveBranch = isReceptionistLocked && access?.sucursalId
    ? access.sucursalId
    : sucursales.length > 0 && baseBranch !== "todas" && !sucursales.some((s) => s.id === baseBranch)
      ? "todas"
      : baseBranch;

  const customCheck =
    rangoRapido === "personalizado"
      ? resolveReportDateRange({ rango: "personalizado", fechaInicio, fechaFin }, todayIso)
      : null;
  const rangeError = customCheck && !customCheck.ok ? customCheck.error : null;

  const queryParams: ReportesQueryParams = {
    rango: rangoRapido,
    ...(rangoRapido === "personalizado" ? { fechaInicio, fechaFin } : {}),
    sucursalId: effectiveBranch === "todas" ? null : effectiveBranch,
  };

  return {
    rangoRapido, setRangoRapido: handleRangoChange,
    fechaInicio, setFechaInicio,
    fechaFin, setFechaFin,
    sucursalSeleccionada: effectiveBranch, setSucursalSeleccionada: setBranchOverride,
    sucursales, todayIso, rangeError, queryParams,
    isBranchLocked: isReceptionistLocked, isProfessionalView,
    role: access?.role,
  };
}
