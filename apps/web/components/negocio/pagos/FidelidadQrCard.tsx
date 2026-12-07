"use client";

import QRCode from "react-qr-code";
import { Copy, QrCode, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";
import { notify } from "@/lib/utils/toast";

interface Props {
  token: string | null;
  codigo: string | null;
  clienteNombre: string | null;
  negocioSlug: string | null;
  onRegenerarCodigo?: () => void;
  regenerando?: boolean;
}

export function FidelidadQrCard({ token, codigo, clienteNombre, negocioSlug, onRegenerarCodigo, regenerando }: Props) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://agendur.com";
  const url = token && negocioSlug ? `${origin}/reserva/${negocioSlug}?fidelidad=${encodeURIComponent(token)}` : "";

  const copy = async (value: string, label: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    notify.success("Copiado", label);
  };

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <QrCode className="w-4 h-4 text-grape" />
          <h3 className="text-base font-semibold text-text-primary">Tarjeta digital de fidelidad</h3>
        </div>
        <p className="mt-1 text-sm text-text-secondary">
          Comparte el QR o el código. El cliente puede consultar su tarjeta y el dueño puede validar visitas pagadas/completadas.
        </p>
      </div>

      <div className="mx-auto flex aspect-square w-full max-w-[240px] items-center justify-center rounded-xl border border-border bg-white p-4">
        {url ? (
          <QRCode value={url} size={220} style={{ height: "auto", maxWidth: "100%", width: "100%" }} viewBox="0 0 256 256" />
        ) : (
          <div className="text-center text-sm text-text-muted px-4">Selecciona un cliente para generar su QR.</div>
        )}
      </div>

      <div className="space-y-2 text-sm">
        <p className="text-xs text-text-secondary"><span className="font-medium text-text-primary">Cliente:</span> {clienteNombre ?? "Sin seleccionar"}</p>
        <div className="rounded-lg border border-border bg-surface-alt p-3">
          <p className="text-[11px] uppercase tracking-wide text-text-muted">Código de tarjeta</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="font-mono text-base font-semibold text-text-primary break-all">{codigo ?? "—"}</p>
            <Button type="button" variant="secondary" size="sm" onClick={() => void copy(codigo ?? "", "Código copiado.")} disabled={!codigo}>
              <Copy className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <p className="text-xs text-text-secondary">Ciclo: 10 visitas (5=5%, 7=15%, 10=sesión gratis). Al llegar a 10, la siguiente visita reinicia.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Button type="button" variant="secondary" size="sm" className="gap-2" onClick={() => void copy(url, "Enlace de fidelidad copiado.")} disabled={!url}>
          <Copy className="w-4 h-4" />
          Copiar enlace
        </Button>
        <Button type="button" variant="secondary" size="sm" className="gap-2" onClick={onRegenerarCodigo} disabled={!onRegenerarCodigo || regenerando}>
          <RefreshCw className={`w-4 h-4 ${regenerando ? "animate-spin" : ""}`} />
          Regenerar código
        </Button>
      </div>
    </div>
  );
}
