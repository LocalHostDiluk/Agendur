"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const LazyToaster = dynamic(
  () => import("./SileoToaster").then((m) => m.SileoToaster),
  { ssr: false },
);

export function SileoToasterLazy() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) return;
    let active = true;
    const mount = () => {
      if (active) setMounted(true);
    };
    if ((window as Window & { __agendurToasterRequested?: boolean }).__agendurToasterRequested) {
      queueMicrotask(mount);
      return () => {
        active = false;
      };
    }
    window.addEventListener("agendur:mount-toaster", mount, { once: true });
    return () => {
      active = false;
      window.removeEventListener("agendur:mount-toaster", mount);
    };
  }, [mounted]);

  return mounted ? <LazyToaster /> : null;
}
