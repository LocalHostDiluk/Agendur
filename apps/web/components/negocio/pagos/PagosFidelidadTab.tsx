"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import {
  useAsegurarTarjetaFidelidad,
  useFidelidadNegocio,
  useRegenerarCodigoFidelidad,
  useValidarVisitaFidelidad,
} from "@/lib/hooks/use-negocio-fidelidad";
import { FidelidadClienteBar } from "./FidelidadClienteBar";
import { FidelidadQrCard } from "./FidelidadQrCard";
import { notify } from "@/lib/utils/toast";

export function PagosFidelidadTab() {
  const { data: auth } = useAuthMe();
  const { data, isLoading, isError, error, refetch } = useFidelidadNegocio();
  const validar = useValidarVisitaFidelidad();
  const asegurar = useAsegurarTarjetaFidelidad();
  const regenerar = useRegenerarCodigoFidelidad();
  const [selectedToken, setSelectedToken] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [clienteId, setClienteId] = useState("");

  const tarjetas = useMemo(() => data?.tarjetas ?? [], [data?.tarjetas]);
  const clientes = useMemo(() => data?.clientes ?? [], [data?.clientes]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tarjetas;
    return tarjetas.filter((item) => `${item.cliente_nombre} ${item.cliente_apellido ?? ""}`.toLowerCase().includes(q));
  }, [tarjetas, query]);

  const selected = tarjetas.find((item) => item.tarjeta.token === selectedToken) ?? tarjetas[0] ?? null;
  const slug = auth?.negocio?.slug ?? null;

  const onValidar = async (token: string) => {
    try {
      const result = await validar.mutateAsync({ token });
      if (result.alreadyCounted) {
        notify.info("Visita ya registrada", "Esta tarjeta ya tenía un registro para esa cita.");
      } else {
        notify.success("Visita registrada", "Se marcó una visita pagada/completada en la tarjeta.");
      }
    } catch (err) {
      notify.error(err, "No se pudo validar la visita.");
    }
  };

  if (isLoading) return <div className="rounded-2xl border border-border bg-surface p-6 text-sm text-text-secondary">Cargando fidelidad...</div>;
  if (isError) {
    const message = error instanceof Error ? error.message : "No se pudo cargar fidelidad.";
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-2">
        <p className="text-sm text-text-primary font-medium">No se pudo cargar fidelidad.</p>
        <p className="text-sm text-text-secondary break-words">{message}</p>
        <p className="text-xs text-text-muted">Si falta migración, aplica <code>supabase/migrations/20261206120000_fidelity_loyalty_card.sql</code> (y la de código) en el mismo proyecto Supabase del entorno.</p>
        <button type="button" onClick={() => refetch()} className="text-sm text-grape font-medium hover:underline">Reintentar</button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <FidelidadQrCard
        token={selected?.tarjeta.token ?? null}
        codigo={selected?.tarjeta.codigo ?? null}
        clienteNombre={selected ? `${selected.cliente_nombre} ${selected.cliente_apellido ?? ""}`.trim() : null}
        negocioSlug={slug}
        regenerando={regenerar.isPending}
        onRegenerarCodigo={selected ? async () => {
          try {
            await regenerar.mutateAsync({ tarjetaId: selected.tarjeta.id });
            notify.success("Código regenerado", "Comparte el nuevo código con el cliente.");
          } catch (err) {
            notify.error(err, "No se pudo regenerar el código.");
          }
        } : undefined}
      />

      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-text-primary">Clientes frecuentes</h3>
              <p className="text-sm text-text-secondary">Registra visitas pagadas/completadas. Cada 5: 5%, 7: 15%, 10: sesión gratis y reinicio.</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar cliente..."
                className="w-full pl-9 pr-3 py-2 rounded-[var(--radius-sm)] bg-surface-alt border border-border text-sm"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs flex flex-col sm:flex-row gap-3 sm:items-end">
          <label className="flex-1 text-sm">
            <span className="block text-text-secondary mb-1">Crear tarjeta para cliente</span>
            <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-surface-alt border border-border text-sm">
              <option value="">Selecciona un cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre} {c.apellido ?? ""}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!clienteId || asegurar.isPending}
            onClick={async () => {
              try {
                const res = await asegurar.mutateAsync({ clienteId });
                setSelectedToken(res.tarjeta.token);
                notify.success(res.created ? "Tarjeta creada" : "Tarjeta lista", "Ya puedes mostrar el QR o compartir el código.");
              } catch (err) { notify.error(err, "No se pudo crear la tarjeta."); }
            }}
            className="px-4 py-2 rounded-[var(--radius-sm)] bg-grape text-white text-sm font-medium disabled:opacity-50"
          >
            {asegurar.isPending ? "Creando..." : "Crear/abrir tarjeta"}
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-text-secondary">
            Aún no hay tarjetas de fidelidad. Crea una tarjeta para un cliente y comparte su QR o código.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <FidelidadClienteBar
                key={item.tarjeta.id}
                nombre={`${item.cliente_nombre} ${item.cliente_apellido ?? ""}`.trim() || "Cliente"}
                codigo={item.tarjeta.codigo ?? null}
                visitas={item.tarjeta.visitas_ciclo}
                descuento={item.descuento_porcentaje}
                recompensa={item.recompensa_label}
                selected={selected?.tarjeta.id === item.tarjeta.id}
                onSelect={() => setSelectedToken(item.tarjeta.token)}
                onValidar={() => void onValidar(item.tarjeta.token)}
                loading={validar.isPending}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
