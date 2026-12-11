"use client";

import { useState } from "react";
import { notify } from "@/lib/utils/toast";
import { DEFAULT_NOTIFICACIONES_CONFIG } from "@/lib/utils/notificaciones-plantillas";
import type { NotificacionCanal, NotificacionEvento, NotificacionesConfig, PlantillaEventoConfig } from "@/lib/types";
import { useEnviarPruebaNotificacion, useNotificacionesConfig, useNotificacionesHistorial, useUpdateNotificacionesConfig } from "./use-notificaciones-queries";

const BODY_FIELD: Record<NotificacionCanal, "emailCuerpo" | "whatsapp" | "sms"> = { email: "emailCuerpo", whatsapp: "whatsapp", sms: "sms" };
const CANALES_RESET: Record<NotificacionCanal, (d: PlantillaEventoConfig) => Partial<PlantillaEventoConfig>> = {
  email: (d) => ({ emailAsunto: d.emailAsunto, emailCuerpo: d.emailCuerpo }),
  whatsapp: (d) => ({ whatsapp: d.whatsapp, whatsappTemplateName: d.whatsappTemplateName }),
  sms: (d) => ({ sms: d.sms }),
};

function mergeConfig(remote?: Partial<NotificacionesConfig>): NotificacionesConfig {
  if (!remote) return DEFAULT_NOTIFICACIONES_CONFIG;
  const ev = (k: NotificacionEvento): PlantillaEventoConfig => ({ ...DEFAULT_NOTIFICACIONES_CONFIG.plantillas[k], ...(remote.plantillas?.[k] ?? {}) });
  return {
    ...DEFAULT_NOTIFICACIONES_CONFIG,
    ...remote,
    plantillas: { recordatorio: ev("recordatorio"), confirmacion: ev("confirmacion"), cancelacion: ev("cancelacion") },
  };
}

export function useNotificacionesForm(enabled = true) {
  const configQuery = useNotificacionesConfig(enabled);
  const historialQuery = useNotificacionesHistorial(enabled);
  const updateMutation = useUpdateNotificacionesConfig();
  const pruebaMutation = useEnviarPruebaNotificacion();

  const [canalActivo, setCanalActivo] = useState<NotificacionCanal>("email");
  const [eventoActivo, setEventoActivo] = useState<NotificacionEvento>("recordatorio");
  const [draft, setDraft] = useState<NotificacionesConfig | null>(null);

  const baseConfig = mergeConfig(configQuery.data);
  const config = draft ?? baseConfig;
  const plantillaActual = config.plantillas[eventoActivo];
  const bodyActual = plantillaActual[BODY_FIELD[canalActivo]];

  const updateConfig = (fn: (prev: NotificacionesConfig) => NotificacionesConfig) => setDraft((prev) => fn(prev ?? baseConfig));
  const setConfigField = <K extends keyof NotificacionesConfig>(key: K, value: NotificacionesConfig[K]) =>
    updateConfig((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "recordatorioHorasAntes" && typeof value === "number" && next.segundoRecordatorioHorasAntes !== null && next.segundoRecordatorioHorasAntes >= value) {
        next.segundoRecordatorioHorasAntes = null;
      }
      return next;
    });

  const updatePlantilla = (fn: (cur: PlantillaEventoConfig) => PlantillaEventoConfig) =>
    updateConfig((prev) => ({ ...prev, plantillas: { ...prev.plantillas, [eventoActivo]: fn(prev.plantillas[eventoActivo]) } }));
  const updatePlantillaField = <K extends keyof PlantillaEventoConfig>(field: K, value: string) =>
    updatePlantilla((cur) => ({ ...cur, [field]: value }));
  const setBodyActual = (value: string) => updatePlantillaField(BODY_FIELD[canalActivo], value);

  const insertVariable = (varName: string) => {
    const field = BODY_FIELD[canalActivo];
    updatePlantilla((cur) => ({ ...cur, [field]: cur[field] ? (/\s$/.test(cur[field]) ? `${cur[field]}${varName}` : `${cur[field]} ${varName}`) : varName }));
  };

  const resetCurrentTemplate = () => updatePlantilla((cur) => ({ ...cur, ...CANALES_RESET[canalActivo](DEFAULT_NOTIFICACIONES_CONFIG.plantillas[eventoActivo]) }));

  const handleSave = async () => {
    try {
      const { proveedoresEstado: prov, ...payload } = config;
      void prov;
      await updateMutation.mutateAsync(payload);
      notify.success("Notificaciones guardadas", "La configuración de recordatorios y plantillas fue actualizada.");
    } catch (err: unknown) {
      notify.error(err, "No se pudo guardar la configuración de notificaciones.");
    }
  };

  const handleSendTest = async (destino: string): Promise<boolean> => {
    const clean = destino.trim();
    if (!clean) {
      notify.warning("Destino requerido", canalActivo === "email" ? "Ingresa un correo electrónico de prueba." : "Ingresa un teléfono de prueba.");
      return false;
    }
    try {
      await pruebaMutation.mutateAsync({ canal: canalActivo, evento: eventoActivo, destino: clean });
      notify.success("Prueba enviada", `Envío de prueba registrado por ${canalActivo.toUpperCase()} a ${clean}.`);
      return true;
    } catch (err: unknown) {
      notify.error(err, "No se pudo enviar la notificación de prueba.");
      return false;
    }
  };

  return {
    config, proveedoresEstado: config.proveedoresEstado ?? { email: false, whatsapp: false, sms: false },
    canalActivo, setCanalActivo, eventoActivo, setEventoActivo, plantillaActual, bodyActual,
    setConfigField, updatePlantillaField, setBodyActual, insertVariable, resetCurrentTemplate, handleSave, handleSendTest,
    isLoading: configQuery.isLoading && !configQuery.data, isError: configQuery.isError && !configQuery.data, refetch: configQuery.refetch,
    isSaving: updateMutation.isPending, isSendingTest: pruebaMutation.isPending, historial: historialQuery.data ?? [],
    isLoadingHistorial: historialQuery.isLoading && !historialQuery.data, isErrorHistorial: historialQuery.isError && !historialQuery.data, refetchHistorial: historialQuery.refetch,
  };
}
