"use client";

import { useState, useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  MESES_CALENDARIO,
  formatYMD,
  computeKeyboardTargetDate,
  monthHasAvailableDays,
} from "@/lib/utils/booking-calendar";
import { getBusinessToday } from "@/lib/utils/business-date";
import { BookingCalendarGrid } from "./BookingCalendarGrid";

export interface BookingCalendarProps {
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  timeZone?: string | null;
  accentColor?: string;
  hasAvailability?: (dateStr: string) => boolean;
  isDateDimmed?: (dateStr: string) => boolean;
  isDateDisabledBySchedule?: (dateStr: string) => boolean;
  maxDias?: number;
}

export function BookingCalendar({
  selectedDate,
  onSelectDate,
  timeZone,
  accentColor = "var(--portal-accent, #6E49A6)",
  hasAvailability,
  isDateDimmed,
  isDateDisabledBySchedule,
  maxDias = 90,
}: BookingCalendarProps) {
  const calendarId = useId();
  const now = new Date();
  const fallbackToday = formatYMD(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = getBusinessToday(timeZone, now) || fallbackToday;
  const [todayYear, todayMonthNum, todayDay] = todayStr.split("-").map(Number);
  const todayMonth = todayMonthNum - 1;

  const maxDate = new Date(Date.UTC(todayYear, todayMonth, todayDay + maxDias, 12, 0, 0));
  const maxYear = maxDate.getUTCFullYear();
  const maxMonth = maxDate.getUTCMonth();
  const maxDateStr = formatYMD(maxYear, maxMonth, maxDate.getUTCDate());

  const [currentYear, setCurrentYear] = useState(selectedDate ? parseInt(selectedDate.slice(0, 4), 10) : todayYear);
  const [currentMonth, setCurrentMonth] = useState(selectedDate ? parseInt(selectedDate.slice(5, 7), 10) - 1 : todayMonth);

  const isAtCurrentMonth = currentYear === todayYear && currentMonth === todayMonth;
  const isAtMaxMonth = currentYear > maxYear || (currentYear === maxYear && currentMonth >= maxMonth);

  function prevMonth() {
    if (isAtCurrentMonth) return;
    if (currentMonth === 0) { setCurrentYear(currentYear - 1); setCurrentMonth(11); }
    else setCurrentMonth(currentMonth - 1);
  }
  function nextMonth() {
    if (isAtMaxMonth) return;
    if (currentMonth === 11) { setCurrentYear(currentYear + 1); setCurrentMonth(0); }
    else setCurrentMonth(currentMonth + 1);
  }

  const totalDaysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const startDayOffset = (new Date(currentYear, currentMonth, 1).getDay() + 6) % 7;
  const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();
  const hasMonthAvailability = monthHasAvailableDays({
    year: currentYear, month: currentMonth, totalDays: totalDaysInMonth, todayStr, maxDateStr, isDateDisabledBySchedule,
  });

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, currentDateStr: string, isDisabled: boolean) {
    if (e.key === "Enter" || e.key === " ") {
      if (!isDisabled) { e.preventDefault(); onSelectDate(currentDateStr); }
      return;
    }
    const targetDate = computeKeyboardTargetDate(e.key, currentDateStr, currentYear, currentMonth, totalDaysInMonth);
    if (!targetDate) return;
    e.preventDefault();
    const targetDateStr = formatYMD(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    if (targetDateStr < todayStr || targetDateStr > maxDateStr) return;
    if (targetDate.getFullYear() !== currentYear || targetDate.getMonth() !== currentMonth) {
      setCurrentYear(targetDate.getFullYear());
      setCurrentMonth(targetDate.getMonth());
    }
    setTimeout(() => document.getElementById(`${calendarId}-${targetDateStr}`)?.focus(), 15);
  }

  const navBtnClass =
    "min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-border text-text-secondary hover:text-text-primary hover:bg-surface-alt transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)]";

  return (
    <div className="w-full select-none space-y-3" role="region" aria-label="Calendario de reservas">
      <div className="flex items-center justify-between px-1">
        <h3 className="font-bricolage text-lg font-bold text-text-primary">
          {MESES_CALENDARIO[currentMonth]} {currentYear}
        </h3>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={prevMonth} disabled={isAtCurrentMonth} aria-label="Mes anterior" className={navBtnClass}>
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={nextMonth} disabled={isAtMaxMonth} aria-label="Mes siguiente" className={navBtnClass}>
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!hasMonthAvailability && (
        <div role="status" className="p-3 rounded-xl bg-surface-alt border border-border text-xs text-text-secondary flex items-center justify-between gap-3">
          <span>Sin horarios disponibles en {MESES_CALENDARIO[currentMonth]}.</span>
          {!isAtMaxMonth && (
            <button type="button" onClick={nextMonth} className="font-semibold text-[var(--portal-accent,#6E49A6)] hover:underline shrink-0 cursor-pointer">
              Ver siguiente mes
            </button>
          )}
        </div>
      )}

      <BookingCalendarGrid
        calendarId={calendarId} currentYear={currentYear} currentMonth={currentMonth}
        todayStr={todayStr} maxDateStr={maxDateStr} selectedDate={selectedDate} accentColor={accentColor}
        startDayOffset={startDayOffset} daysInPrevMonth={daysInPrevMonth} totalDaysInMonth={totalDaysInMonth}
        hasAvailability={hasAvailability} isDateDimmed={isDateDimmed}
        isDateDisabledBySchedule={isDateDisabledBySchedule}
        onSelectDate={onSelectDate} onCellKeyDown={handleKeyDown}
      />
    </div>
  );
}
