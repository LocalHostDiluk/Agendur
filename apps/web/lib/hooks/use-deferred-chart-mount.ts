"use client";

import { startTransition, useEffect, useRef, useState } from "react";

/**
 * Defers heavy client-side chart mounting until the container enters the viewport
 * plus a short stagger delay, avoiding main-thread blocking during initial hydration.
 */
export function useDeferredChartMount(staggerMs = 0) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldMount, setShouldMount] = useState(false);

  useEffect(() => {
    if (shouldMount) return;

    let cancelled = false;
    let timerId: number | undefined;
    let observer: IntersectionObserver | undefined;

    const scheduleMount = () => {
      if (cancelled || timerId !== undefined) return;
      timerId = window.setTimeout(() => {
        if (!cancelled) {
          startTransition(() => {
            setShouldMount(true);
          });
        }
      }, 120 + staggerMs);
    };

    const el = containerRef.current;
    if (typeof IntersectionObserver === "undefined" || !el) {
      scheduleMount();
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            scheduleMount();
          }
        },
        { rootMargin: "0px", threshold: 0.01 },
      );
      observer.observe(el);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [shouldMount, staggerMs]);

  return { containerRef, shouldMount };
}
