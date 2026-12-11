"use client";

import { Badge } from "./Badge";
import { StatusSwitch } from "./StatusSwitch";

interface StatusCellProps {
  isActivo: boolean;
  activeText: string;
  inactiveText: string;
  /** Sin permiso de escritura solo se muestra la insignia. */
  canWrite: boolean;
  onToggle?: () => void;
  switchLabel: string;
  hint?: string;
  disabled?: boolean;
  isBusy?: boolean;
}

/** Estado de un elemento: interruptor (si se puede editar) + insignia legible. */
export function StatusCell({
  isActivo, activeText, inactiveText, canWrite, onToggle, switchLabel, hint, disabled, isBusy,
}: StatusCellProps) {
  return (
    <div className="inline-flex items-center gap-2">
      {canWrite && onToggle && (
        <StatusSwitch checked={isActivo} onToggle={onToggle} label={switchLabel} hint={hint} disabled={disabled} isBusy={isBusy} />
      )}
      <Badge variant={isActivo ? "success" : "neutral"} size="sm" dot>
        {isActivo ? activeText : inactiveText}
      </Badge>
    </div>
  );
}
