"use client";

import { useMemo } from "react";
import type { Cita, Profesional, Servicio, Sucursal } from "@/lib/types";
import { parseYMD, addDaysYMD } from "@/lib/utils/agenda-date";
import { getMonthDaysGrid } from "@/lib/utils/agenda-month-grid";

const EMPTY_SUCURSALES: Sucursal[] = [];
const EMPTY_SERVICIOS: Servicio[] = [];
const EMPTY_PROFESIONALES: Profesional[] = [];

interface AgendaDerivedInput {
  citasData: { citas: Cita[] } | undefined;
  filterProfesional: string;
  mondayYMD: string;
  todayStr: string;
  selectedDate: string;
  sucursales?: Sucursal[];
  servicios?: Servicio[];
  profesionales?: Profesional[];
}

export function useAgendaDerived({
  citasData, filterProfesional, mondayYMD, todayStr, selectedDate,
  sucursales = EMPTY_SUCURSALES, servicios = EMPTY_SERVICIOS, profesionales = EMPTY_PROFESIONALES,
}: AgendaDerivedInput) {
  // Ordenar citas cronológicamente por hora_inicio y filtrar por profesional si aplica
  const citas = useMemo(() => {
    const list = citasData?.citas ?? [];
    let filtered = list;
    if (filterProfesional) {
      filtered = filtered.filter((c) => c.profesional_id === filterProfesional);
    }
    return filtered.toSorted((a, b) => {
      const hA = a.hora_inicio ?? a.hora ?? "00:00";
      const hB = b.hora_inicio ?? b.hora ?? "00:00";
      return hA.localeCompare(hB);
    });
  }, [citasData?.citas, filterProfesional]);

  // 7 días de la semana para la vista semanal
  const weekDays = useMemo(() => {
    return [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const dayYMD = addDaysYMD(mondayYMD, i);
      const d = parseYMD(dayYMD);
      return {
        ymd: dayYMD,
        dayName: ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"][i],
        dayNumber: d.getDate(),
        isToday: dayYMD === todayStr,
        isSelected: dayYMD === selectedDate,
      };
    });
  }, [mondayYMD, todayStr, selectedDate]);

  // Días para la cuadrícula mensual
  const monthDays = useMemo(
    () => getMonthDaysGrid(selectedDate, todayStr),
    [selectedDate, todayStr],
  );

  // Resumen de citas agrupadas por fecha y lookups O(1) por entidad
  const citasByDay = useMemo(() => Object.groupBy(citas, (c) => c.fecha), [citas]);
  const sucursalById = useMemo(() => new Map(sucursales.map((s) => [s.id, s])), [sucursales]);
  const servicioById = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);
  const profesionalById = useMemo(() => new Map(profesionales.map((p) => [p.id, p])), [profesionales]);

  return { citas, weekDays, monthDays, citasByDay, sucursalById, servicioById, profesionalById };
}
