"use client";

import type { ReactNode } from "react";

export interface BookingTimeSlotGroupProps {
  title: string;
  icon?: ReactNode;
  slots: string[];
  selectedSlot: string;
  occupiedSlots?: Set<string>;
  onSelectSlot: (slot: string) => void;
}

export function BookingTimeSlotGroup({
  title,
  icon,
  slots,
  selectedSlot,
  occupiedSlots,
  onSelectSlot,
}: BookingTimeSlotGroupProps) {
  if (slots.length === 0) return null;

  return (
    <div>
      <span className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5 mb-2 font-sans">
        {icon}
        <span>{title}</span>
      </span>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {slots.map((slot) => {
          const isSelected = slot === selectedSlot;
          const isHeld = !isSelected && Boolean(occupiedSlots?.has(slot));
          return (
            <button
              key={slot}
              type="button"
              aria-pressed={isSelected}
              aria-label={isHeld ? `${slot}, otro visitante está eligiendo este horario` : slot}
              onClick={() => onSelectSlot(slot)}
              className={`min-h-[44px] py-2 px-3 rounded-xl font-mono text-[15px] font-semibold border transition-all cursor-pointer flex flex-col items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,#6E49A6)] ${
                isSelected
                  ? "bg-[var(--portal-accent,#6E49A6)] text-white border-[var(--portal-accent,#6E49A6)] shadow-md"
                  : isHeld
                    ? "bg-surface-alt/70 text-text-secondary border-dashed border-border"
                    : "bg-surface hover:bg-surface-alt text-text-primary border-border"
              }`}
            >
              <span>{slot}</span>
              {isHeld && <span className="text-[10px] font-sans font-normal text-text-muted">En selección</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
