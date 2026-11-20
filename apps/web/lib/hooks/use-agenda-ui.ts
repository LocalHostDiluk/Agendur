"use client";

import { useState, useMemo, useCallback, type SetStateAction } from "react";
import type { Cita, EstadoCita } from "@/lib/types";
import { getTodayString, parseYMD, formatYMD, addDaysYMD } from "@/lib/utils/agenda-date";

export function useAgendaUi(negocioTz?: string | null) {
  const todayStr = useMemo(() => getTodayString(negocioTz), [negocioTz]);

  const [selectedDate, setSelectedDateState] = useState<string>(() => todayStr);
  const [hasManualDate, setHasManualDate] = useState(false);
  const [prevTodayStr, setPrevTodayStr] = useState(todayStr);
  const [viewMode, setViewMode] = useState<"cronograma" | "semanal" | "mensual">("cronograma");
  const [filterSucursal, setFilterSucursal] = useState<string>("");
  const [filterProfesional, setFilterProfesional] = useState<string>("");
  const [filterEstado, setFilterEstado] = useState<EstadoCita | "">("");

  const [selectedCita, setSelectedCita] = useState<Cita | null>(null);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);

  if (todayStr !== prevTodayStr) {
    setPrevTodayStr(todayStr);
    if (!hasManualDate) setSelectedDateState(todayStr);
  }

  const setSelectedDate = useCallback((next: SetStateAction<string>) => {
    setHasManualDate(true);
    setSelectedDateState(next);
  }, []);

  // Navegación temporal adaptativa
  const handlePrev = () => {
    setHasManualDate(true);
    if (viewMode === "cronograma") {
      setSelectedDateState((prev) => addDaysYMD(prev, -1));
    } else if (viewMode === "semanal") {
      setSelectedDateState((prev) => addDaysYMD(prev, -7));
    } else {
      const d = parseYMD(selectedDate);
      d.setMonth(d.getMonth() - 1);
      setSelectedDateState(formatYMD(d));
    }
  };

  const handleNext = () => {
    setHasManualDate(true);
    if (viewMode === "cronograma") {
      setSelectedDateState((prev) => addDaysYMD(prev, 1));
    } else if (viewMode === "semanal") {
      setSelectedDateState((prev) => addDaysYMD(prev, 7));
    } else {
      const d = parseYMD(selectedDate);
      d.setMonth(d.getMonth() + 1);
      setSelectedDateState(formatYMD(d));
    }
  };

  const handleToday = () => {
    setHasManualDate(false);
    setSelectedDateState(todayStr);
  };

  return { todayStr, selectedDate, setSelectedDate, viewMode, setViewMode, filterSucursal, setFilterSucursal, filterProfesional, setFilterProfesional, filterEstado, setFilterEstado, selectedCita, setSelectedCita, isManualModalOpen, setIsManualModalOpen, handlePrev, handleNext, handleToday };
}
