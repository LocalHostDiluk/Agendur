import React from "react";

/**
 * Fondo sutil estático risográfico con gradientes radiales CSS (REGLA A.6).
 * Sin filtros SVG <feTurbulence> para evitar rasterización costosa.
 */
export function NoiseBackground() {
  return (
    <div
      className="absolute inset-0 pointer-events-none select-none opacity-[0.04]"
      style={{
        backgroundImage:
          "radial-gradient(circle at 25% 25%, rgba(243, 238, 223, 0.9) 1px, transparent 1px), radial-gradient(circle at 75% 75%, rgba(243, 238, 223, 0.6) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
      aria-hidden="true"
    />
  );
}
