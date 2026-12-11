"use client";

import { Bell, Clock, Mail, MessageCircle, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { ANTICIPACIONES_RECORDATORIO } from "@/lib/utils/notificaciones-plantillas";
import type { NotificacionesConfig, NotificacionesProveedoresEstado } from "@/lib/types";
import { ConfiguracionSwitchToggle } from "./ConfiguracionSwitchToggle";

export interface ConfiguracionRecordatoriosCanalesProps {
  config: NotificacionesConfig;
  proveedoresEstado: NotificacionesProveedoresEstado;
  onUpdateConfig: <K extends keyof NotificacionesConfig>(key: K, value: NotificacionesConfig[K]) => void;
}

const CANALES = [
  { key: "canalEmailActivo" as const, prov: "email" as const, label: "Email", desc: "Confirmaciones y recordatorios por correo.", Icon: Mail },
  { key: "canalWhatsappActivo" as const, prov: "whatsapp" as const, label: "WhatsApp", desc: "Mensajes directos vía plantilla aprobada.", Icon: MessageCircle },
  { key: "canalSmsActivo" as const, prov: "sms" as const, label: "SMS", desc: "Mensajes de texto cortos de alta entrega.", Icon: Smartphone },
];

const EVENTOS = [
  { key: "enviarConfirmacion" as const, id: "notif-ev-confirmacion", label: "Confirmación inmediata", desc: "Al agendar una cita nueva desde el portal o recepción." },
  { key: "enviarRecordatorio" as const, id: "notif-ev-recordatorio", label: "Recordatorio previo", desc: "Antes de la cita según las horas de anticipación." },
  { key: "enviarCancelacion" as const, id: "notif-ev-cancelacion", label: "Cancelación / reagendamiento", desc: "Al cancelar o mover la fecha/hora de una cita." },
];

const FIELD_CLS = "w-full px-3.5 py-2.5 rounded-[var(--radius-sm)] bg-surface border border-border text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape min-h-[44px]";

export function ConfiguracionRecordatoriosCanales({ config, proveedoresEstado, onUpdateConfig }: ConfiguracionRecordatoriosCanalesProps) {
  const secondOptions = ANTICIPACIONES_RECORDATORIO.filter((item) => item.value < config.recordatorioHorasAntes);

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-surface-alt border border-border px-4 py-1">
        <ConfiguracionSwitchToggle
          id="notif-activo"
          checked={config.activo}
          onChange={(value) => onUpdateConfig("activo", value)}
          label="Activar notificaciones automáticas"
          description="Habilita el envío automático de confirmaciones, recordatorios y avisos de cambio."
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {CANALES.map(({ key, prov, label, desc, Icon }) => {
          const enabled = config[key];
          const connected = Boolean(proveedoresEstado[prov]);
          return (
            <div key={key} className={cn("p-4 rounded-xl border transition-colors space-y-3", enabled ? "bg-surface border-grape/40" : "bg-surface-alt/50 border-border")}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-grape-soft text-grape flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="font-semibold text-sm text-text-primary">{label}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Activar canal ${label}`}
                  onClick={() => onUpdateConfig(key, !enabled)}
                  className={cn("relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape", enabled ? "bg-grape" : "bg-border")}
                >
                  <span aria-hidden="true" className={cn("pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform", enabled ? "translate-x-5" : "translate-x-0")} />
                </button>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">{desc}</p>
              <Badge variant={connected ? "success" : "warning"} size="sm" dot>
                {connected ? "Conectado" : "Requiere configurar proveedor"}
              </Badge>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
        <div className="p-4 rounded-xl bg-surface-alt/60 border border-border space-y-3.5">
          <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
            <Clock className="w-4 h-4 text-grape" aria-hidden="true" />
            <span>Anticipación de recordatorios</span>
          </h3>
          <div className="space-y-1.5">
            <label htmlFor="recordatorioHorasAntes" className="text-xs font-medium text-text-secondary">Recordatorio principal</label>
            <select id="recordatorioHorasAntes" value={config.recordatorioHorasAntes} onChange={(e) => onUpdateConfig("recordatorioHorasAntes", Number(e.target.value))} className={cn("select-native", FIELD_CLS)}>
              {ANTICIPACIONES_RECORDATORIO.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="segundoRecordatorioHorasAntes" className="text-xs font-medium text-text-secondary">Segundo recordatorio (opcional)</label>
            <select
              id="segundoRecordatorioHorasAntes"
              disabled={secondOptions.length === 0}
              value={config.segundoRecordatorioHorasAntes ?? ""}
              onChange={(e) => onUpdateConfig("segundoRecordatorioHorasAntes", e.target.value ? Number(e.target.value) : null)}
              className={cn("select-native", FIELD_CLS, secondOptions.length === 0 && "opacity-60 cursor-not-allowed")}
            >
              <option value="">Sin segundo recordatorio</option>
              {secondOptions.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-alt/60 border border-border space-y-1">
          <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2 pb-1">
            <Bell className="w-4 h-4 text-grape" aria-hidden="true" />
            <span>Eventos activos</span>
          </h3>
          <div className="divide-y divide-border">
            {EVENTOS.map((ev) => (
              <ConfiguracionSwitchToggle key={ev.key} id={ev.id} checked={config[ev.key]} onChange={(val) => onUpdateConfig(ev.key, val)} label={ev.label} description={ev.desc} />
            ))}
          </div>
        </div>
      </div>

      {config.canalEmailActivo && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-surface-alt/60 border border-border">
          <div className="space-y-1.5">
            <label htmlFor="remitenteNombre" className="text-xs font-medium text-text-secondary">Nombre del remitente (opcional)</label>
            <input id="remitenteNombre" type="text" maxLength={120} value={config.remitenteNombre ?? ""} onChange={(e) => onUpdateConfig("remitenteNombre", e.target.value || null)} placeholder="Ej. Barbería & Spa Vintage" className={FIELD_CLS} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="replyToEmail" className="text-xs font-medium text-text-secondary">Correo de respuesta Reply-To (opcional)</label>
            <input id="replyToEmail" type="email" maxLength={160} autoComplete="email" autoCorrect="off" autoCapitalize="none" spellCheck={false} value={config.replyToEmail ?? ""} onChange={(e) => onUpdateConfig("replyToEmail", e.target.value || null)} placeholder="citas@tunegocio.com" className={FIELD_CLS} />
          </div>
        </div>
      )}
    </div>
  );
}
