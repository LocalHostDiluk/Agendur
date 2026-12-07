/**
 * Visual central para Error 404 (REGLA A.3).
 * Texto '404' en Space Mono 120px desktop / 72px mobile en color --flame (#FF5A36).
 * Descalce risográfico de tintas con respuesta táctil CSS opt-in al hover.
 */
export function NotFoundVisual() {
  return (
    <div
      className="group relative flex items-center justify-center select-none cursor-default"
      role="img"
      aria-label="404"
    >
      <span
        aria-hidden="true"
        className="absolute font-[family-name:var(--font-space-mono)] font-bold text-[72px] sm:text-[120px] leading-none tracking-tighter text-[var(--grape,#6E49A6)] select-none pointer-events-none mix-blend-screen opacity-40 translate-x-[2px] translate-y-[1px] motion-safe:transition-[transform,filter] motion-safe:duration-200 motion-safe:group-hover:duration-150 motion-safe:group-hover:translate-x-[4px] motion-safe:group-hover:translate-y-[2px] motion-safe:group-hover:blur-[0.8px]"
      >
        404
      </span>
      <span
        aria-hidden="true"
        className="relative z-10 font-[family-name:var(--font-space-mono)] font-bold text-[72px] sm:text-[120px] leading-none tracking-tighter text-[var(--flame,#FF5A36)] select-none motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:duration-150 motion-safe:group-hover:-translate-x-[1px] motion-safe:group-hover:-translate-y-[1px]"
      >
        404
      </span>
    </div>
  );
}
