import { History, RefreshCw } from "lucide-react";
import { Badge, Button, SkeletonBlock, type BadgeVariant } from "@/components/ui";
import type { NotificacionCanal, NotificacionEnvioItem } from "@/lib/types";

export interface ConfiguracionRecordatoriosHistorialProps {
  items: NotificacionEnvioItem[];
  isLoading: boolean;
  isError: boolean;
  onRefresh: () => void;
}

const ESTADO_BADGE: Record<string, { label: string; variant: BadgeVariant }> = {
  enviado: { label: "Enviado", variant: "success" },
  pendiente: { label: "Pendiente", variant: "info" },
  procesando: { label: "Procesando", variant: "warning" },
  fallido: { label: "Fallido", variant: "danger" },
  cancelado: { label: "Cancelado", variant: "neutral" },
  omitido: { label: "Omitido", variant: "neutral" },
};

const CANAL_LABEL: Record<NotificacionCanal, string> = { email: "Email", whatsapp: "WhatsApp", sms: "SMS" };
const EVENTO_LABEL: Record<string, string> = {
  confirmacion: "Confirmación",
  recordatorio_primario: "Recordatorio",
  recordatorio_secundario: "2.º Recordatorio",
  cancelacion: "Cancelación",
  prueba: "Prueba",
};

const DATE_FMT = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function formatFecha(iso: string): string {
  try {
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? iso : DATE_FMT.format(parsed);
  } catch {
    return iso;
  }
}

export function ConfiguracionRecordatoriosHistorial({ items, isLoading, isError, onRefresh }: ConfiguracionRecordatoriosHistorialProps) {
  return (
    <div className="bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h3 className="font-bricolage font-bold text-base text-text-primary flex items-center gap-2">
            <History className="w-4 h-4 text-grape" aria-hidden="true" />
            <span>Historial reciente de envíos</span>
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">Últimas notificaciones programadas, enviadas o de prueba.</p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onRefresh} aria-label="Actualizar historial">
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Actualizar</span>
        </Button>
      </div>

      {isLoading && (
        <div className="space-y-2" data-testid="notificaciones-historial-loading">
          {[1, 2, 3].map((row) => <SkeletonBlock key={row} className="h-12 w-full rounded-xl" />)}
        </div>
      )}

      {!isLoading && isError && (
        <div role="alert" className="p-4 rounded-xl bg-danger-soft border border-danger/20 flex items-center justify-between gap-3 text-xs text-[var(--danger-text)]">
          <span>No se pudo cargar el historial de envíos.</span>
          <Button type="button" variant="secondary" size="sm" onClick={onRefresh}>Reintentar</Button>
        </div>
      )}

      {!isLoading && !isError && items.length === 0 && (
        <p className="py-6 text-center text-xs text-text-muted">Aún no hay envíos registrados. Tus recordatorios y pruebas aparecerán aquí.</p>
      )}

      {!isLoading && !isError && items.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border overflow-hidden">
          {items.map((item) => {
            const badge = ESTADO_BADGE[item.estado] ?? { label: item.estado, variant: "neutral" as const };
            return (
              <li key={item.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-surface hover:bg-surface-alt/40 transition-colors">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Badge variant={badge.variant} size="sm" dot>{badge.label}</Badge>
                  <span className="text-xs font-semibold text-text-primary">{CANAL_LABEL[item.canal] ?? item.canal}</span>
                  <span className="text-xs text-text-secondary">· {EVENTO_LABEL[item.evento] ?? item.evento}</span>
                  <span className="text-xs font-mono text-text-secondary">{item.destinatario}</span>
                </div>
                <div className="flex flex-col sm:items-end gap-0.5">
                  <span className="text-xs font-mono text-text-muted">{formatFecha(item.enviadoAt || item.programadoPara || item.createdAt)}</span>
                  {item.estado === "fallido" && item.ultimoError && (
                    <span className="text-[11px] text-[var(--danger-text)] max-w-xs truncate">{item.ultimoError}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
