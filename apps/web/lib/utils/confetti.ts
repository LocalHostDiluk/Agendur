function shouldSkipConfetti() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function triggerRegisterConfetti() {
  if (shouldSkipConfetti()) return;

  void import("canvas-confetti").then(({ default: confetti }) => {
    const end = Date.now() + 2000;
    const colors = ["#6E49A6", "#FF7A57", "#5CC498"];

    const frame = () => {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors,
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors,
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };

    frame();
  });
}

/**
 * Dispara confetti festivo para la confirmación de reserva (2 segundos) respetando prefers-reduced-motion.
 */
export function triggerBookingConfetti() {
  if (shouldSkipConfetti()) return;

  void import("canvas-confetti").then(({ default: confetti }) => {
    const end = Date.now() + 2000;
    const colors = ["#6E49A6", "#FF5A36", "#46B88A"];

    const frame = () => {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 60,
        origin: { x: 0.1, y: 0.7 },
        colors,
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 60,
        origin: { x: 0.9, y: 0.7 },
        colors,
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };

    frame();
  });
}
