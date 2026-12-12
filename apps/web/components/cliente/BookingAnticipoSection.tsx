import { CreditCard } from "lucide-react";
import { calcularMontoAnticipo, MONTO_MINIMO_ANTICIPO, POLITICA_REEMBOLSO_TEXTO } from "@/lib/utils/anticipo";
import type { Negocio, Servicio } from "@/lib/types";

export interface BookingAnticipoSectionProps {
  negocio: Negocio;
  servicio?: Servicio;
  pagarTotal: boolean;
  setPagarTotal: (value: boolean) => void;
}

const dinero = (monto: number, moneda: string) => `$${monto.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${moneda}`;

export function BookingAnticipoSection({ negocio, servicio, pagarTotal, setPagarTotal }: BookingAnticipoSectionProps) {
  const precio = Number(servicio?.precio ?? 0);
  if (!negocio.anticipo_habilitado || !servicio || precio < MONTO_MINIMO_ANTICIPO) return null;

  const moneda = negocio.moneda_principal || "MXN";
  const anticipo = calcularMontoAnticipo(precio, negocio.porcentaje_anticipo_default, false);
  const opciones = [
    { total: false, titulo: "Pagar anticipo ahora y el resto en el local", detalle: `Hoy pagas ${dinero(anticipo, moneda)}; el resto (${dinero(precio - anticipo, moneda)}) lo pagas en el local.` },
    { total: true, titulo: "Pagar el total en línea", detalle: `Hoy pagas ${dinero(precio, moneda)} y no debes nada en el local.` },
  ];

  return (
    <fieldset className="rounded-xl border border-border bg-surface-alt p-4 space-y-3">
      <legend className="px-1 text-xs font-semibold text-text-primary flex items-center gap-1.5">
        <CreditCard className="w-4 h-4" aria-hidden="true" />Pago para apartar tu cita
      </legend>
      <p className="text-xs text-text-secondary">
        Al confirmar te llevaremos a un pago seguro con tarjeta. Tienes {negocio.minutos_pago_anticipo ?? 30} minutos para pagar; si no, el horario se libera.
      </p>
      {opciones.map((op) => (
        <label key={String(op.total)} className="flex items-start gap-2.5 text-xs cursor-pointer">
          <input type="radio" name="pago-anticipo" checked={pagarTotal === op.total} onChange={() => setPagarTotal(op.total)} className="mt-0.5 accent-[var(--portal-accent,#6E49A6)]" />
          <span><span className="block font-semibold text-text-primary">{op.titulo}</span><span className="text-text-secondary">{op.detalle}</span></span>
        </label>
      ))}
      <p className="text-[11px] text-text-muted">{POLITICA_REEMBOLSO_TEXTO[negocio.politica_reembolso ?? "24h"]}</p>
    </fieldset>
  );
}
