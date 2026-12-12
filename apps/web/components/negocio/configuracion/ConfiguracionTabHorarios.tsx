import { CalendarClock } from "lucide-react";
import {
  ANTICIPACIONES_MAXIMAS,
  ANTICIPACIONES_MINIMAS,
} from "@/lib/utils/configuracion-constants";
import { ConfiguracionAnticiposCard, type ConfiguracionAnticiposProps } from "./ConfiguracionAnticiposCard";

export interface ConfiguracionTabHorariosProps extends ConfiguracionAnticiposProps {
  anticipacionMinima: string;
  setAnticipacionMinima: (value: string) => void;
  anticipacionMaxima: string;
  setAnticipacionMaxima: (value: string) => void;
}

export function ConfiguracionTabHorarios({
  anticipacionMinima,
  setAnticipacionMinima,
  anticipacionMaxima,
  setAnticipacionMaxima,
  ...anticipos
}: ConfiguracionTabHorariosProps) {
  const anticipacionFields = [
    { id: "anticipacionMinima", label: "Anticipación Mínima", value: anticipacionMinima, onChange: setAnticipacionMinima, options: ANTICIPACIONES_MINIMAS, hint: "Evita que entren citas sorpresa sin tiempo de preparación." },
    { id: "anticipacionMaxima", label: "Anticipación Máxima", value: anticipacionMaxima, onChange: setAnticipacionMaxima, options: ANTICIPACIONES_MAXIMAS, hint: "Limita el horizonte del calendario para mayor predictibilidad." },
  ];

  return (
    <>
      <ConfiguracionAnticiposCard {...anticipos} />

      <div className="bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-bricolage font-bold text-lg text-text-primary flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-grape" />
              <span>Ventana de Anticipación para Reservas</span>
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Controla con cuánta antelación y hasta qué fecha futura pueden agendar tus clientes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {anticipacionFields.map((field) => (
            <div key={field.id} className="space-y-1.5">
              <label htmlFor={field.id} className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                {field.label}
              </label>
              <select
                id={field.id}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                className="select-native w-full px-3.5 py-2.5 rounded-[var(--radius-sm)] bg-surface border border-border text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape focus:ring-2 focus:ring-grape min-h-[44px]"
              >
                {field.options.map((item) => (<option key={item.value} value={item.value}>{item.label}</option>))}
              </select>
              <p className="text-[11px] text-text-muted">{field.hint}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
