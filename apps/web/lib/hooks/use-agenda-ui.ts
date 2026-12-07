"use client";

import { useState, useMemo, useCallback, useEffect, type SetStateAction } from "react";
import type { Cita, EstadoCita } from "@/lib/types";
import { getTodayString, parseYMD, formatYMD, addDaysYMD } from "@/lib/utils/agenda-date";
import { normalizeBranchFilterId, readStoredBranchRaw, subscribeBranchChange } from "./use-shell-branch";

export function useAgendaUi(negocioTz?: string | null, initialDate?: string) {
  const todayStr = useMemo(
    () => (negocioTz ? getTodayString(negocioTz) : (initialDate ?? getTodayString(negocioTz))),
    [negocioTz, initialDate],
  );

  const [selectedDate, setSelectedDateState] = useState<string>(() => initialDate ?? todayStr);
  const [hasManualDate, setHasManualDate] = useState(false);
  const [prevTodayStr, setPrevTodayStr] = useState(todayStr);
  const [viewMode, setViewMode] = useState<"cronograma" | "semanal" | "mensual">("cronograma");
  const [filterSucursal, setFilterSucursal] = useState<string>(() => normalizeBranchFilterId(readStoredBranchRaw()));
  const [filterProfesional, setFilterProfesional] = useState<string>("");
  const [filterEstado, setFilterEstado] = useState<EstadoCita | "">("");

  const [selectedCita, setSelectedCita] = useState<Cita | null>(null);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);

  useEffect(() => subscribeBranchChange((raw) => setFilterSucursal(normalizeBranchFilterId(raw))), []);

  if (todayStr !== prevTodayStr) {
    setPrevTodayStr(todayStr);
    if (!hasManualDate) setSelectedDateState(todayStr);
  }

  const setSelectedDate = useCallback((next: SetStateAction<string>) => {
    setHasManualDate(true);
    setSelectedDateState(next);
  }, []);

  // Navegación temporal adaptativa
  const handlePrev = useCallback(() => {
    setHasManualDate(true);
    if (viewMode === "cronograma") {
      setSelectedDateState((prev) => addDaysYMD(prev, -1));
    } else if (viewMode === "semanal") {
      setSelectedDateState((prev) => addDaysYMD(prev, -7));
    } else {
      setSelectedDateState((prev) => {
        const d = parseYMD(prev);
        d.setMonth(d.getMonth() - 1);
        return formatYMD(d);
      });
    }
  }, [viewMode]);

  const handleNext = useCallback(() => {
    setHasManualDate(true);
    if (viewMode === "cronograma") {
      setSelectedDateState((prev) => addDaysYMD(prev, 1));
    } else if (viewMode === "semanal") {
      setSelectedDateState((prev) => addDaysYMD(prev, 7));
    } else {
      setSelectedDateState((prev) => {
        const d = parseYMD(prev);
        d.setMonth(d.getMonth() + 1);
        return formatYMD(d);
      });
    }
  }, [viewMode]);

  const handleToday = useCallback(() => {
    setHasManualDate(false);
    setSelectedDateState(todayStr);
  }, [todayStr]);

  return { todayStr, selectedDate, setSelectedDate, viewMode, setViewMode, filterSucursal, setFilterSucursal, filterProfesional, setFilterProfesional, filterEstado, setFilterEstado, selectedCita, setSelectedCita, isManualModalOpen, setIsManualModalOpen, handlePrev, handleNext, handleToday };
}
