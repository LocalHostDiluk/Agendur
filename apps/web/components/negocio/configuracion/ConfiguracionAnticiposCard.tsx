"use client";

import { ExternalLink, Percent } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { usePagosConnect } from "@/lib/hooks/use-pagos-connect";
import type { PoliticaReembolso } from "@/lib/types";
import { ConfiguracionSwitchToggle } from "./ConfiguracionSwitchToggle";

export interface ConfiguracionAnticiposProps {
  cobroAnticipo: boolean;
  setCobroAnticipo: (value: boolean) => void;
  porcentajeAnticipo: number;
  setPorcentajeAnticipo: (value: number) => void;
  minutosPago: number;
  setMinutosPago: (value: number) => void;
  politicaReembolso: PoliticaReembolso;
  setPoliticaReembolso: (value: PoliticaReembolso) => void;
}

const MINUTOS = [
  { value: 30, label: "30 minutos" },
  { value: 60, label: "1 hora" },
  { value: 120, label: "2 horas" },
];

const POLITICAS: { value: PoliticaReembolso; label: string }[] = [
  { value: "sin_reembolso", label: "Sin reembolso" },
  { value: "24h", label: "Reembolso si cancela con 24 h de anticipación" },
  { value: "48h", label: "Reembolso si cancela con 48 h de anticipación" },
  { value: "72h", label: "Reembolso si cancela con 72 h de anticipación" },
];

const SELECT_CLASS =
  "select-native w-full px-3.5 py-2.5 rounded-[var(--radius-sm)] bg-surface border border-border text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape focus:ring-2 focus:ring-grape min-h-[44px]";
const LABEL_CLASS = "text-xs font-semibold text-text-secondary uppercase tracking-wider";

export function ConfiguracionAnticiposCard(props: ConfiguracionAnticiposProps) {
  const { estado, redirigiendo, abrir } = usePagosConnect();
  const data = estado.data;
  const cobrosListos = Boolean(data?.cobrosHabilitados);

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="border-b border-border pb-3">
        <h2 className="font-bricolage font-bold text-lg text-text-primary flex items-center gap-2">
          <Percent className="w-5 h-5 text-grape" />
          <span>Anticipos</span>
        </h2>
        <p className="text-xs text-text-secondary mt-0.5">
          El cliente paga un anticipo con tarjeta al agendar; si no paga a tiempo, el horario se libera.
          Agendur no cobra comisión: los pagos llegan a tu cuenta de Stripe.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-text-primary">Cuenta de Stripe</span>
          {data && (
            <Badge variant={cobrosListos ? "success" : data.conectado ? "warning" : "neutral"} size="sm">
              {cobrosListos ? "Cobros habilitados" : data.conectado ? "Pendiente de completar" : "Sin conectar"}
            </Badge>
          )}
          {estado.isError && <span className="text-xs text-danger">No se pudo consultar Stripe.</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {data?.conectado && (
            <a
              href="https://dashboard.stripe.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-sm)] border border-border bg-surface text-sm text-text-primary hover:bg-surface-alt min-h-[44px]"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              Abrir panel de Stripe
            </a>
          )}
          {!cobrosListos && (
            <Button
              type="button"
              isLoading={redirigiendo || estado.isLoading}
              disabled={redirigiendo || estado.isLoading || estado.isError}
              onClick={() => abrir()}
            >
              {data?.conectado ? "Continuar configuración" : "Conectar Stripe"}
            </Button>
          )}
        </div>
      </div>

      <ConfiguracionSwitchToggle
        id="cobroAnticipo"
        checked={props.cobroAnticipo}
        onChange={props.setCobroAnticipo}
        disabled={!cobrosListos}
        label="Exigir anticipo para confirmar la cita"
        description={cobrosListos ? "Al activarlo, el cliente paga en línea el anticipo (o el total) al agendar." : "Conecta tu cuenta de Stripe y completa el registro para activarlo."}
      />

      {props.cobroAnticipo && (
        <div className="p-4 bg-surface-alt border border-border rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="porcentajeAnticipo" className={LABEL_CLASS}>Porcentaje de anticipo</label>
            <input
              id="porcentajeAnticipo"
              type="number"
              min={1}
              max={100}
              step={1}
              value={props.porcentajeAnticipo}
              onChange={(e) => props.setPorcentajeAnticipo(Number(e.target.value))}
              className={SELECT_CLASS}
            />
            <p className="text-[11px] text-text-muted">Del total del servicio (1 a 100 %).</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="minutosPagoAnticipo" className={LABEL_CLASS}>Tiempo para pagar</label>
            <select id="minutosPagoAnticipo" value={props.minutosPago} onChange={(e) => props.setMinutosPago(Number(e.target.value))} className={SELECT_CLASS}>
              {MINUTOS.map((m) => (<option key={m.value} value={m.value}>{m.label}</option>))}
            </select>
            <p className="text-[11px] text-text-muted">Pasado este tiempo el horario se libera.</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="politicaReembolso" className={LABEL_CLASS}>Política de reembolso</label>
            <select id="politicaReembolso" value={props.politicaReembolso} onChange={(e) => props.setPoliticaReembolso(e.target.value as PoliticaReembolso)} className={SELECT_CLASS}>
              {POLITICAS.map((p) => (<option key={p.value} value={p.value}>{p.label}</option>))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
