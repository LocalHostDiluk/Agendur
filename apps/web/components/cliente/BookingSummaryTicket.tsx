import { formatDateShort } from "@/lib/utils/booking-date";
import type { Sucursal, Servicio, Profesional } from "@/lib/types";

export interface BookingSummaryTicketProps {
  sucursalActiva?: Sucursal;
  fecha: string;
  servicioActivo?: Servicio;
  horaDisponible?: string;
  profesionalActivo?: Profesional;
  activeStepKey: string;
  moneda: string;
}

export function BookingSummaryTicket({
  sucursalActiva,
  fecha,
  servicioActivo,
  horaDisponible,
  profesionalActivo,
  activeStepKey,
  moneda,
}: BookingSummaryTicketProps) {
  return (
    <div className="ticket-on-ink print-ticket bg-[#FFFFFF] text-[#211A26] rounded-2xl p-6 shadow-2xl relative my-6">
      <div className="text-center pb-2">
        <span className="font-mono text-[11px] font-bold text-[#736A5A] tracking-[0.1em] uppercase">
          TU RESERVA
        </span>
      </div>

      <div className="perforacion my-3" />

      <div className="space-y-3.5 py-1">
        <div>
          <div className="text-[12px] font-sans text-[#736A5A]">Sucursal</div>
          {sucursalActiva ? (
            <span key={sucursalActiva.id} className="portal-fade-in text-[15px] font-sans font-semibold text-[#211A26] block">
              {sucursalActiva.nombre}
            </span>
          ) : (
            <div className="border-b border-dashed border-[#E7E1D3] h-5 w-full my-0.5" />
          )}
        </div>

        <div>
          <div className="text-[12px] font-sans text-[#736A5A]">Fecha</div>
          {fecha ? (
            <span key={fecha} className="portal-fade-in font-mono text-[15px] font-semibold text-[#211A26] block">
              {formatDateShort(fecha)}
            </span>
          ) : (
            <div className="border-b border-dashed border-[#E7E1D3] h-5 w-full my-0.5" />
          )}
        </div>

        <div>
          <div className="text-[12px] font-sans text-[#736A5A]">Servicio</div>
          {servicioActivo ? (
            <span key={servicioActivo.id} className="portal-fade-in text-[15px] font-sans font-semibold text-[#211A26] block">
              {servicioActivo.nombre}
            </span>
          ) : (
            <div className="border-b border-dashed border-[#E7E1D3] h-5 w-full my-0.5" />
          )}
        </div>

        <div>
          <div className="text-[12px] font-sans text-[#736A5A]">Hora</div>
          {horaDisponible ? (
            <span key={horaDisponible} className="portal-fade-in font-mono text-[15px] font-semibold text-[var(--portal-accent,#6E49A6)] block">
              {horaDisponible} hrs
            </span>
          ) : (
            <div className="border-b border-dashed border-[#E7E1D3] h-5 w-full my-0.5" />
          )}
        </div>

        <div>
          <div className="text-[12px] font-sans text-[#736A5A]">Profesional</div>
          {profesionalActivo ? (
            <span key={profesionalActivo.id} className="portal-fade-in text-[15px] font-sans font-semibold text-[#211A26] block">
              {profesionalActivo.nombre} {profesionalActivo.apellido}
            </span>
          ) : horaDisponible || activeStepKey === "hora" || activeStepKey === "datos" ? (
            <span key="cualquiera" className="portal-fade-in text-[15px] font-sans font-semibold text-[#211A26] block">
              Cualquier profesional disponible
            </span>
          ) : (
            <div className="border-b border-dashed border-[#E7E1D3] h-5 w-full my-0.5" />
          )}
        </div>
      </div>

      <div className="perforacion my-3" />

      <div className="pt-1 flex items-baseline justify-between text-xs">
        <span className="text-[#6B6355] font-sans">
          {servicioActivo ? `${servicioActivo.duracion_minutos} min` : "Total"}
        </span>
        <span className="font-mono text-base font-bold text-[#211A26]">
          {servicioActivo ? `$${servicioActivo.precio} ${moneda}` : "—"}
        </span>
      </div>
    </div>
  );
}
