"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import { useSolicitudBusiness } from "@/lib/hooks/use-solicitud-business";

const LABEL_CLASS = "text-xs font-semibold text-text-secondary uppercase tracking-wider";
const INPUT_CLASS =
  "w-full px-3 py-2 bg-surface border border-border rounded-xl text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-grape/30";

export function ConfiguracionBusinessCotizacion({ onCancel }: { onCancel: () => void }) {
  const [sucursales, setSucursales] = useState(4);
  const [profesionales, setProfesionales] = useState(10);
  const [comentario, setComentario] = useState("");
  const { enviando, enviada, error, enviar } = useSolicitudBusiness();

  if (enviada) {
    return (
      <p role="status" className="text-sm text-text-primary bg-mint-soft border border-border rounded-xl px-4 py-3">
        Recibimos tu solicitud; te contactaremos por correo.
      </p>
    );
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void enviar({ sucursales, profesionales, comentario });
  };
  const num = (set: (n: number) => void) => (e: { target: { value: string } }) => set(Number(e.target.value));

  return (
    <form onSubmit={onSubmit} className="p-4 bg-surface-alt border border-border rounded-xl space-y-4" aria-label="Solicitar cotización Business">
      <p className="text-xs text-text-secondary">Cuéntanos el tamaño de tu operación y te enviaremos una cotización por correo.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="businessSucursales" className={LABEL_CLASS}>Sucursales estimadas</label>
          <input id="businessSucursales" type="number" min={1} max={999} step={1} required value={sucursales} onChange={num(setSucursales)} className={INPUT_CLASS} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="businessProfesionales" className={LABEL_CLASS}>Profesionales estimados</label>
          <input id="businessProfesionales" type="number" min={1} max={999} step={1} required value={profesionales} onChange={num(setProfesionales)} className={INPUT_CLASS} />
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="businessComentario" className={LABEL_CLASS}>Comentario (opcional)</label>
        <textarea id="businessComentario" rows={3} maxLength={1000} value={comentario} onChange={(e) => setComentario(e.target.value)} className={INPUT_CLASS} />
      </div>
      {error && <p role="alert" className="text-xs text-[var(--danger-text)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="primary" size="sm" isLoading={enviando}>Enviar solicitud</Button>
      </div>
    </form>
  );
}
