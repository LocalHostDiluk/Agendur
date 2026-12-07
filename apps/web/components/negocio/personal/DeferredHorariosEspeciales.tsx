"use client";

import { useEffect, useRef, useState } from "react";
import type { Profesional, Sucursal } from "@/lib/types";
import { HorariosEspecialesPanel } from "../modales/HorariosEspecialesPanel";

export function DeferredHorariosEspeciales({
  sucursales,
  profesionales,
  canWrite,
}: {
  sucursales: Sucursal[];
  profesionales: Profesional[];
  canWrite: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () => typeof window === "undefined" || typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    if (visible || !hostRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(hostRef.current);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={hostRef} className="min-h-[200px]">
      {visible ? (
        <HorariosEspecialesPanel
          sucursales={sucursales}
          profesionales={profesionales}
          canWrite={canWrite}
        />
      ) : (
        <div className="border-t border-border p-4 sm:p-6">
          <div className="h-5 w-44 rounded bg-surface-alt" />
        </div>
      )}
    </div>
  );
}
