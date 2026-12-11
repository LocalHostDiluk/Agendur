"use client";

import type React from "react";
import {
  MESES_CALENDARIO,
  formatYMD,
  buildCalendarCellAriaLabel,
} from "@/lib/utils/booking-calendar";

export interface BookingCalendarGridProps {
  calendarId: string;
  currentYear: number;
  currentMonth: number;
  todayStr: string;
  maxDateStr: string;
  selectedDate: string;
  accentColor: string;
  startDayOffset: number;
  daysInPrevMonth: number;
  totalDaysInMonth: number;
  hasAvailability?: (dateStr: string) => boolean;
  isDateDimmed?: (dateStr: string) => boolean;
  isDateDisabledBySchedule?: (dateStr: string) => boolean;
  onSelectDate: (dateStr: string) => void;
  onCellKeyDown: (
    e: React.KeyboardEvent<HTMLButtonElement>,
    dateStr: string,
    isDisabled: boolean,
  ) => void;
}

export function BookingCalendarGrid(props: BookingCalendarGridProps) {
  const {
    calendarId, currentYear, currentMonth, todayStr, maxDateStr, selectedDate, accentColor,
    startDayOffset, daysInPrevMonth, totalDaysInMonth, hasAvailability, isDateDimmed,
    isDateDisabledBySchedule, onSelectDate, onCellKeyDown,
  } = props;
  const monthPrefix = formatYMD(currentYear, currentMonth, 1).slice(0, 7);
  const isEnabledDate = (d: string) =>
    d >= todayStr && d <= maxDateStr && !isDateDisabledBySchedule?.(d);
  const firstEnabledDate =
    Array.from({ length: totalDaysInMonth }, (_, i) => formatYMD(currentYear, currentMonth, i + 1)).find(isEnabledDate) ?? "";
  const focusableDate =
    selectedDate.startsWith(monthPrefix) && isEnabledDate(selectedDate)
      ? selectedDate
      : todayStr.startsWith(monthPrefix) && isEnabledDate(todayStr)
        ? todayStr
        : firstEnabledDate;

  return (
    <div
      className="grid grid-cols-7 gap-0 sm:gap-1.5 text-center"
      role="grid"
      aria-label={`Mes de ${MESES_CALENDARIO[currentMonth]} de ${currentYear}`}
    >
      {["L", "M", "M", "J", "V", "S", "D"].map((dia, idx) => (
        <div
          key={`${dia}-${idx}`}
          className="text-xs font-semibold text-text-muted uppercase tracking-wider py-1.5 font-sans"
          role="columnheader"
        >
          {dia}
        </div>
      ))}

      {Array.from({ length: startDayOffset }).map((_, i) => {
        const dayNum = daysInPrevMonth - startDayOffset + i + 1;
        return (
          <div
            key={`prev-${i}`}
            className="h-11 sm:h-14 flex items-center justify-center text-sm text-text-muted/30 pointer-events-none"
            aria-hidden="true"
          >
            {dayNum}
          </div>
        );
      })}

      {Array.from({ length: totalDaysInMonth }).map((_, i) => {
        const day = i + 1;
        const dateStr = formatYMD(currentYear, currentMonth, day);
        const isOutOfRange = dateStr < todayStr || dateStr > maxDateStr;
        const isClosedBranch = !isOutOfRange && Boolean(isDateDisabledBySchedule?.(dateStr));
        const isDisabled = isOutOfRange || isClosedBranch;
        const isToday = dateStr === todayStr;
        const isSelected = dateStr === selectedDate;
        const hasSpots = !isDisabled && (hasAvailability ? hasAvailability(dateStr) : true);
        const isDimmed = isDateDimmed ? isDateDimmed(dateStr) : false;

        const cellAria = buildCalendarCellAriaLabel({
          year: currentYear, month: currentMonth, day,
          isToday, isSelected, isDisabled, isClosedBranch, isDimmed, hasSpots,
        });

        return (
          <div key={dateStr} className="flex justify-center" role="gridcell">
            <button
              type="button"
              id={`${calendarId}-${dateStr}`}
              disabled={isDisabled}
              onClick={() => onSelectDate(dateStr)}
              onKeyDown={(e) => onCellKeyDown(e, dateStr, isDisabled)}
              aria-label={cellAria}
              aria-pressed={isSelected}
              tabIndex={dateStr === focusableDate ? 0 : -1}
              className={`relative min-h-[44px] sm:h-14 w-full max-w-[48px] rounded-lg text-sm font-medium flex flex-col items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)] ${
                isSelected
                  ? "text-white shadow-md font-bold scale-[1.02]"
                  : isToday
                    ? "border border-border font-bold text-text-primary hover:bg-surface-alt"
                    : isDisabled
                      ? "text-text-muted/40 opacity-40 cursor-not-allowed"
                      : isDimmed
                        ? "text-text-muted/60 line-through opacity-40 hover:bg-surface-alt cursor-pointer"
                        : "text-text-primary hover:bg-surface-alt cursor-pointer"
              }`}
              style={{
                backgroundColor: isSelected ? accentColor : undefined,
                borderColor: isToday && !isSelected ? accentColor : undefined,
              }}
            >
              <span>{day}</span>
              {!isSelected && !isDisabled && hasSpots && !isDimmed && (
                <span
                  className="w-1.5 h-1.5 rounded-full absolute bottom-1.5 transition-transform"
                  style={{ backgroundColor: accentColor }}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
