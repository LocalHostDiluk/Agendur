"use client";

import {
  ModalNuevaCitaManualContent,
  type ModalNuevaCitaManualProps,
} from "./ModalNuevaCitaManualContent";

export type { ModalNuevaCitaManualProps };

export function ModalNuevaCitaManual(props: ModalNuevaCitaManualProps) {
  if (!props.isOpen) return null;
  return <ModalNuevaCitaManualContent {...props} />;
}
