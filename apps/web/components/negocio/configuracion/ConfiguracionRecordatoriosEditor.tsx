"use client";

import { useState } from "react";
import { Info, Mail, RotateCcw, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { PLANTILLA_VARIABLES } from "@/lib/utils/configuracion-helpers";
import type { NotificacionCanal, NotificacionEvento, PlantillaEventoConfig } from "@/lib/types";

export interface ConfiguracionRecordatoriosEditorProps {
  canal: NotificacionCanal;
  onChangeCanal: (canal: NotificacionCanal) => void;
  evento: NotificacionEvento;
  onChangeEvento: (evento: NotificacionEvento) => void;
  plantilla: PlantillaEventoConfig;
  bodyText: string;
  onChangeBody: (value: string) => void;
  onChangeField: <K extends keyof PlantillaEventoConfig>(field: K, value: string) => void;
  onInsertVariable: (varName: string) => void;
  onResetTemplate: () => void;
  onSendTest: (destino: string) => Promise<boolean> | boolean;
  isSendingTest: boolean;
  defaultEmail?: string;
}

const CANALES = [
  { id: "email" as const, label: "Email", Icon: Mail },
  { id: "whatsapp" as const, label: "WhatsApp", Icon: Send },
  { id: "sms" as const, label: "SMS", Icon: Smartphone },
];

const MOMENTOS = [
  { id: "recordatorio" as const, label: "Recordatorio" },
  { id: "confirmacion" as const, label: "Confirmación" },
  { id: "cancelacion" as const, label: "Cancelación" },
];

function getSmsSegments(text: string): number {
  if (!text.length) return 0;
  const hasUnicode = /[^\u0000-\u007F]/.test(text);
  const perSeg = hasUnicode ? (text.length > 70 ? 67 : 70) : (text.length > 160 ? 153 : 160);
  return Math.ceil(text.length / perSeg);
}

const INPUT_CLS = "w-full px-3.5 py-2.5 rounded-[var(--radius-sm)] bg-surface border border-border text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape min-h-[44px]";
const FOCUS_CLS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";

export function ConfiguracionRecordatoriosEditor({
  canal, onChangeCanal, evento, onChangeEvento, plantilla, bodyText,
  onChangeBody, onChangeField, onInsertVariable, onResetTemplate, onSendTest, isSendingTest, defaultEmail,
}: ConfiguracionRecordatoriosEditorProps) {
  const [destino, setDestino] = useState("");
  const smsSegments = canal === "sms" ? getSmsSegments(bodyText) : 0;

  return (
    <div className="lg:col-span-7 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 p-1 bg-surface-alt border border-border rounded-xl self-start">
          {CANALES.map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-pressed={canal === id} onClick={() => onChangeCanal(id)} className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors", FOCUS_CLS, canal === id ? "bg-grape text-white shadow-xs" : "text-text-secondary hover:text-text-primary")}>
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {MOMENTOS.map((m) => (
            <button key={m.id} type="button" aria-pressed={evento === m.id} onClick={() => onChangeEvento(m.id)} className={cn("px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-semibold transition-colors", FOCUS_CLS, evento === m.id ? "bg-grape text-white shadow-xs" : "bg-surface-alt border border-border text-text-secondary hover:text-text-primary")}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {canal === "email" && (
        <div className="space-y-1.5">
          <label htmlFor="emailAsunto" className="text-xs font-semibold text-text-secondary">Asunto del correo</label>
          <input id="emailAsunto" type="text" maxLength={180} value={plantilla.emailAsunto} onChange={(e) => onChangeField("emailAsunto", e.target.value)} className={INPUT_CLS} />
        </div>
      )}

      {canal === "whatsapp" && (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <label htmlFor="whatsappTemplateName" className="text-xs font-semibold text-text-secondary">
              Nombre de plantilla aprobada en Meta <span className="font-normal text-text-muted">(opcional)</span>
            </label>
            <input id="whatsappTemplateName" type="text" maxLength={120} value={plantilla.whatsappTemplateName} onChange={(e) => onChangeField("whatsappTemplateName", e.target.value)} placeholder="ej. recordatorio_cita_agendur" className={INPUT_CLS} />
          </div>
          <p className="text-xs text-text-secondary bg-surface-alt border border-border rounded-lg px-3 py-2 flex items-start gap-2">
            <Info className="w-4 h-4 text-grape shrink-0 mt-0.5" aria-hidden="true" />
            <span>Fuera de la ventana de 24h desde el último mensaje del cliente, WhatsApp exige enviar una plantilla aprobada en Meta.</span>
          </p>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="templateText" className="text-xs font-semibold text-text-secondary">Contenido del mensaje</label>
          <span className="font-mono text-xs text-text-secondary">
            {bodyText.length} caracteres{canal === "sms" ? ` · ${smsSegments} ${smsSegments === 1 ? "segmento SMS" : "segmentos SMS"}` : ""}
          </span>
        </div>
        <textarea id="templateText" rows={5} value={bodyText} onChange={(e) => onChangeBody(e.target.value)} className={cn("w-full p-3.5 rounded-[var(--radius-sm)] bg-surface border border-border text-sm text-text-primary font-sans leading-relaxed resize-y", FOCUS_CLS)} />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-text-secondary">Haz clic para insertar variables dinámicas:</p>
        <div className="flex items-center gap-1.5 flex-wrap">
          {PLANTILLA_VARIABLES.map((v) => (
            <button key={v.key} type="button" onClick={() => onInsertVariable(v.key)} className={cn("px-2.5 py-1 rounded-[var(--radius-sm)] bg-surface-alt border border-border text-xs font-mono font-medium text-grape hover:border-grape/50 hover:bg-grape-soft transition-colors", FOCUS_CLS)}>
              {v.key}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={onResetTemplate} className="self-start">
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Restaurar plantilla predeterminada</span>
        </Button>

        <div className="flex items-center gap-2">
          <label htmlFor="testDestino" className="sr-only">Destino de prueba</label>
          <input id="testDestino" type={canal === "email" ? "email" : "tel"} value={destino} onChange={(e) => setDestino(e.target.value)} placeholder={canal === "email" ? (defaultEmail || "prueba@negocio.com") : "+52 55 1234 5678"} className={cn("h-9 w-48 sm:w-52 px-3 rounded-[var(--radius-sm)] bg-surface border border-border text-xs text-text-primary", FOCUS_CLS)} />
          <Button type="button" variant="secondary" size="sm" isLoading={isSendingTest} onClick={() => void onSendTest(destino)}>
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Enviar prueba</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
