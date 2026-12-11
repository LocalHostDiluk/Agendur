"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";
import type { EstadoConnect } from "@/lib/payments/types";

type Accion = "onboarding" | "panel";

export function usePagosConnect() {
  const [redirigiendo, setRedirigiendo] = useState<Accion | null>(null);
  const estado = useQuery({
    queryKey: ["negocio", "pagos", "connect"],
    queryFn: ({ signal }) => apiFetch<EstadoConnect>("/api/negocio/pagos/connect", { signal }),
    staleTime: 60 * 1000,
  });

  const abrir = async (accion: Accion) => {
    setRedirigiendo(accion);
    try {
      const data = await apiFetch<{ url?: string }>("/api/negocio/pagos/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion }),
      });
      if (!data.url) throw new Error("Stripe no devolvió un enlace.");
      window.location.href = data.url;
    } catch (error: unknown) {
      notify.error(error, "No se pudo abrir Stripe.");
      setRedirigiendo(null);
    }
  };

  return { estado, redirigiendo, abrir };
}
