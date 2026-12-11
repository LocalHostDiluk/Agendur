import React from "react";
import { ErrorShell } from "./ErrorShell";
import { BusinessNotFoundVisual } from "./BusinessNotFoundVisual";

/**
 * Vista completa para Negocio No Encontrado (Design-system.md §10.2, §11.2).
 * Cliente final: CERO enlaces a /dashboard, /login o /registro. Sin fondos interactivos.
 */
export function BusinessNotFound() {
  return (
    <ErrorShell
      title="No encontramos este negocio."
      description="El enlace de reservas no existe o el negocio ya no está activo en Agendur. Te recomendamos contactar al negocio directamente para confirmar su enlace."
      code="NEGOCIO NO ENCONTRADO"
      primaryAction={{
        label: "Conocer Agendur",
        href: "/",
      }}
      animation={<BusinessNotFoundVisual />}
      isLogoLink={false}
    />
  );
}
