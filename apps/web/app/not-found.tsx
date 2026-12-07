import { NotFoundVisual } from "@/components/errors/NotFoundVisual";
import { DotGridBackground } from "@/components/errors/DotGridBackground";
import { NotFoundActions } from "@/components/errors/NotFoundActions";

/**
 * Página 404 — Página no encontrada (REGLA A.3).
 * Muestra visual '404' en Space Mono color --flame con fondo DotGrid.
 */
export default function NotFound() {
  return (
    <NotFoundActions
      animation={<NotFoundVisual />}
      background={<DotGridBackground />}
    />
  );
}
