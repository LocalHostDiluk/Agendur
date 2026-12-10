"use client";

import { useState } from "react";
import { Gift } from "lucide-react";
import { useClienteFidelidad } from "@/lib/hooks/use-cliente-fidelidad";
import { FidelidadClienteBar } from "@/components/negocio/pagos/FidelidadClienteBar";

export function BookingFidelidadSection({ slug, initialToken }: { slug: string; initialToken: string | null }) {
  const [value, setValue] = useState(initialToken ?? "");
  const [active, setActive] = useState(initialToken ?? "");
  const { data, isLoading, isError, error } = useClienteFidelidad(slug, active || null);
  const fidelidad = data?.fidelidad;

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Gift className="w-4 h-4 text-grape" />
        <h3 className="text-base font-semibold text-text-primary">Tarjeta de fidelidad</h3>
      </div>
      <p className="text-sm text-text-secondary">
        Consulta tus visitas acumuladas y descuentos. Puedes usar el código que te dio el negocio o abrir el enlace/QR de tu tarjeta.
      </p>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Código o token de fidelidad (ej. AG-XXXXXXXX)"
          className="flex-1 px-3 py-2 rounded-[var(--radius-sm)] bg-surface-alt border border-border text-sm"
        />
        <button type="button" onClick={() => setActive(value.trim())} className="px-4 py-2 rounded-[var(--radius-sm)] bg-grape text-white text-sm font-medium">
          Consultar
        </button>
      </div>

      {isLoading && active ? <p className="text-sm text-text-secondary">Consultando tarjeta...</p> : null}
      {isError && active ? (
        <p className="text-sm text-danger">{error instanceof Error ? error.message : "No se encontró una tarjeta con ese código."}</p>
      ) : null}
      {fidelidad ? (
        <div className="space-y-3">
          <p className="text-sm text-text-primary">
            Hola <span className="font-medium">{fidelidad.cliente_nombre || "cliente"}</span>, este es tu progreso en {fidelidad.negocio.nombre}.
          </p>
          {fidelidad.codigo ? (
            <p className="text-xs text-text-secondary">Tu código: <span className="font-mono font-medium text-text-primary">{fidelidad.codigo}</span></p>
          ) : null}
          <FidelidadClienteBar
            nombre="Tu tarjeta"
            codigo={fidelidad.codigo ?? null}
            visitas={fidelidad.visitas_ciclo}
            descuento={fidelidad.descuento_porcentaje}
            recompensa={fidelidad.recompensa_label}
          />
          <p className="text-xs text-text-muted">
            Se marca una visita cuando el negocio valida una atención pagada/completada. 5 visitas = 5%, 7 = 15%, 10 = sesión gratis.
          </p>
        </div>
      ) : null}
    </section>
  );
}
