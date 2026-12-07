"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const AuthBentoGrid = dynamic(
  () => import("./AuthBentoGrid").then((mod) => mod.AuthBentoGrid),
  { ssr: false },
);

export function AuthBentoDesktopSlot() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsDesktop(mq.matches);
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  if (!isDesktop) return null;
  return <AuthBentoGrid />;
}
