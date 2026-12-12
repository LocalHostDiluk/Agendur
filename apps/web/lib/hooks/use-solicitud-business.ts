import { useState } from "react";
import { apiFetch } from "@/lib/query/api-client";

export interface SolicitudBusinessForm {
  sucursales: number;
  profesionales: number;
  comentario: string;
}

/** Envía la solicitud de cotización Business. */
export function useSolicitudBusiness() {
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (form: SolicitudBusinessForm) => {
    setEnviando(true);
    setError(null);
    try {
      await apiFetch("/api/negocio/suscripcion/business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setEnviada(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo enviar la solicitud.");
    } finally {
      setEnviando(false);
    }
  };

  return { enviando, enviada, error, enviar };
}
