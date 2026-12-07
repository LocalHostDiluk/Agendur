"use client";

import QRCode from "react-qr-code";
import { Copy, QrCode } from "lucide-react";
import { Button } from "@/components/ui";
import { notify } from "@/lib/utils/toast";

interface Props {
  token: string | null;
  clienteNombre: string | null;
  negocioSlug: string | null;
}

export function FidelidadQrCard({ token, clienteNombre, negocioSlug }: Props) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://agendur.com";
  const url = token && negocioSlug ? `${origin}/reserva/${negocioSlug}?fidelidad=${encodeURIComponent(token)}` : "";

  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    notify.success("Enlace copiado", "Comparte el enlace de fidelidad con el cliente.");
  };

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <QrCode className="w-4 h-4 text-grape" />
          <h3 className="text-base font-semibold text-text-primary">Tarjeta digital de fidelidad</h3>
        </div>
        <p className="mt-1 text-sm text-text-secondary">
          Escanea el QR del cliente para identificar su tarjeta. El contador suma visitas completadas hasta 10.
        </p>
      </div>

      <div className="mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center rounded-xl border border-border bg-white p-4">
        {url ? (
          <QRCode value={url} size={220} style={{ height: "auto", maxWidth: "100%", width: "100%" }} viewBox="0 0 256 256" />
        ) : (
          <div className="text-center text-sm text-text-muted px-4">Selecciona un cliente para generar su QR.</div>
        )}
      </div>

      <div className="space-y-1 text-xs text-text-secondary">
        <p><span className="font-medium text-text-primary">Cliente:</span> {clienteNombre ?? "Sin seleccionar"}</p>
        <p><span className="font-medium text-text-primary">Ciclo:</span> 10 visitas máximo (5=5%, 7=15%, 10=sesión gratis).</p>
      </div>

      <Button type="button" variant="secondary" size="sm" className="w-full gap-2" onClick={copy} disabled={!url}>
        <Copy className="w-4 h-4" />
        Copiar enlace de fidelidad
      </Button>
    </div>
  );
}
