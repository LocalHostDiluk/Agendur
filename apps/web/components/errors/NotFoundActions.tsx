"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { ErrorShell } from "@/components/errors/ErrorShell";

interface NotFoundActionsProps {
  animation: ReactNode;
  background: ReactNode;
}

/**
 * Wrapper cliente para /not-found que consulta sesión activa tras el montaje
 * (REGLA A.7: sin enlace /dashboard en el HTML inicial).
 */
export function NotFoundActions({ animation, background }: NotFoundActionsProps) {
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    fetch("/api/auth/me", {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as
          | { user?: { id?: string } | null }
          | null;
        if (isMounted && data?.user?.id) {
          setHasSession(true);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  return (
    <ErrorShell
      title="Ese turno no existe."
      description="La página que buscas no está aquí. Puede que el enlace esté mal escrito o que la página se haya movido."
      code="ERROR 404"
      primaryAction={{ label: "Volver al inicio", href: "/" }}
      secondaryAction={
        hasSession ? { label: "Ir a mi panel", href: "/dashboard" } : undefined
      }
      animation={animation}
      background={background}
    />
  );
}
