"use client";

import { useMemo } from "react";
import { AlertCircle, MessageSquare, RefreshCw, Save } from "lucide-react";
import { Button, SkeletonBlock, SkeletonText } from "@/components/ui";
import { useNotificacionesForm } from "@/lib/hooks/use-notificaciones-form";
import { renderTemplatePreview } from "@/lib/utils/configuracion-helpers";
import type { NotificacionEvento } from "@/lib/types";
import { ConfiguracionRecordatoriosCanales } from "./ConfiguracionRecordatoriosCanales";
import { ConfiguracionRecordatoriosEditor } from "./ConfiguracionRecordatoriosEditor";
import { ConfiguracionRecordatoriosHistorial } from "./ConfiguracionRecordatoriosHistorial";
import { ConfiguracionTicketPreview } from "./ConfiguracionTicketPreview";

export interface ConfiguracionTabRecordatoriosProps {
  sucursalNombre: string;
  nombreNegocio: string;
  slug?: string;
  accountEmail?: string;
}

const MOMENTO_LABELS: Record<NotificacionEvento, string> = {
  recordatorio: "Recordatorio previo",
  confirmacion: "Confirmación inmediata",
  cancelacion: "Cancelación o reagendamiento",
};

export function ConfiguracionTabRecordatorios({
  sucursalNombre,
  nombreNegocio,
  slug,
  accountEmail,
}: ConfiguracionTabRecordatoriosProps) {
  const notif = useNotificacionesForm();

  const previewRenderedText = useMemo(
    () => renderTemplatePreview(notif.bodyActual, sucursalNombre, nombreNegocio, slug),
    [notif.bodyActual, sucursalNombre, nombreNegocio, slug],
  );
  const previewAsunto = useMemo(
    () => renderTemplatePreview(notif.plantillaActual.emailAsunto, sucursalNombre, nombreNegocio, slug),
    [notif.plantillaActual.emailAsunto, sucursalNombre, nombreNegocio, slug],
  );

  const momentoLabel =
    notif.eventoActivo === "recordatorio"
      ? `Recordatorio · ${notif.config.recordatorioHorasAntes}h antes`
      : MOMENTO_LABELS[notif.eventoActivo];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="border-b border-border pb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <MessageSquare className="w-5 h-5 text-grape" aria-hidden="true" />
            <h2 className="font-bricolage font-bold text-lg text-text-primary">Plantillas de Notificaciones</h2>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Configura canales automáticos, anticipación y mensajes por correo, WhatsApp o SMS para reducir ausencias.
          </p>
        </div>

        {notif.isLoading ? (
          <div className="space-y-4" data-testid="notificaciones-loading">
            <SkeletonBlock className="h-16 w-full rounded-xl" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {[1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-28 w-full rounded-xl" />)}
            </div>
            <SkeletonText className="w-1/2 h-4" />
            <SkeletonBlock className="h-44 w-full rounded-xl" />
          </div>
        ) : notif.isError ? (
          <div role="alert" className="p-5 rounded-xl bg-danger-soft border border-danger/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-[var(--danger-text)]">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>No se pudo cargar la configuración de notificaciones.</span>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => void notif.refetch()}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reintentar</span>
            </Button>
          </div>
        ) : (
          <>
            <ConfiguracionRecordatoriosCanales
              config={notif.config}
              proveedoresEstado={notif.proveedoresEstado}
              onUpdateConfig={notif.setConfigField}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-2 border-t border-border">
              <ConfiguracionRecordatoriosEditor
                canal={notif.canalActivo}
                onChangeCanal={notif.setCanalActivo}
                evento={notif.eventoActivo}
                onChangeEvento={notif.setEventoActivo}
                plantilla={notif.plantillaActual}
                bodyText={notif.bodyActual}
                onChangeBody={notif.setBodyActual}
                onChangeField={notif.updatePlantillaField}
                onInsertVariable={notif.insertVariable}
                onResetTemplate={notif.resetCurrentTemplate}
                onSendTest={notif.handleSendTest}
                isSendingTest={notif.isSendingTest}
                defaultEmail={accountEmail}
              />

              <ConfiguracionTicketPreview
                nombreNegocio={nombreNegocio}
                canalPlantilla={notif.canalActivo}
                previewRenderedText={previewRenderedText}
                asuntoEmail={previewAsunto}
                momentoLabel={momentoLabel}
              />
            </div>

            <div className="flex items-center justify-end pt-4 border-t border-border">
              <Button type="button" variant="primary" isLoading={notif.isSaving} onClick={() => void notif.handleSave()}>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Guardar cambios</span>
              </Button>
            </div>
          </>
        )}
      </div>

      {!notif.isLoading && !notif.isError && (
        <ConfiguracionRecordatoriosHistorial
          items={notif.historial}
          isLoading={notif.isLoadingHistorial}
          isError={notif.isErrorHistorial}
          onRefresh={() => void notif.refetchHistorial()}
        />
      )}
    </div>
  );
}
