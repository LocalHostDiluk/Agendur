"use client";

import { useEffect, useState } from "react";
import { notify } from "@/lib/utils/toast";
import { useUpdateConfiguracion } from "./use-negocio-mutations";
import type { ActiveConfigTab, ConfigTab, ConfigType } from "@/lib/utils/configuracion-constants";
import { DEFAULT_PLANTILLA_SMS, DEFAULT_PLANTILLA_WHATSAPP, normalizeConfigTab } from "@/lib/utils/configuracion-helpers";

type CanalPlantilla = "whatsapp" | "sms";
type TipoPlantilla = "recordatorio" | "confirmacion" | "cancelacion";
type PlantillasPorTipo = Record<TipoPlantilla, Record<CanalPlantilla, string>>;

const VALID_TABS = new Set<string>(["perfil", "politicas", "usuarios", "plantillas", "suscripcion", "plan", "facturacion"]);
function resolveInitialTab(initialTab: ConfigTab): ActiveConfigTab {
  const fallback = normalizeConfigTab(initialTab);
  if (initialTab !== "perfil" || typeof window === "undefined") return fallback;
  const param = new URLSearchParams(window.location?.search ?? "").get("tab");
  return param && VALID_TABS.has(param) ? normalizeConfigTab(param as ConfigTab) : fallback;
}

const INITIAL_PLANTILLAS: PlantillasPorTipo = {
  recordatorio: { whatsapp: DEFAULT_PLANTILLA_WHATSAPP, sms: DEFAULT_PLANTILLA_SMS },
  confirmacion: { whatsapp: "Hola {cliente}, tu cita de {servicio} quedó confirmada para el {fecha} a las {hora} en {sucursal}. Gestiona tu turno aquí: {enlace_gestion}. ¡Te esperamos en {negocio}!", sms: "Confirmación Agendur: Hola {cliente}, tu cita de {servicio} es el {fecha} {hora} en {sucursal}. Cambios: {enlace_gestion}" },
  cancelacion: { whatsapp: "Hola {cliente}, tu cita de {servicio} del {fecha} a las {hora} en {sucursal} fue cancelada o reagendada. Consulta opciones aquí: {enlace_gestion}.", sms: "Aviso Agendur: Hola {cliente}, tu cita de {servicio} del {fecha} {hora} en {sucursal} fue actualizada. Info: {enlace_gestion}" },
};

export function useConfiguracionForm(configuracion: ConfigType, initialTab: ConfigTab = "perfil") {
  const [activeTab, setActiveTab] = useState<ActiveConfigTab>(() => resolveInitialTab(initialTab));
  const updateConfiguracion = useUpdateConfiguracion();
  const [nombreNegocio, setNombreNegocio] = useState(configuracion.nombreNegocio || "");
  const [giroComercial, setGiroComercial] = useState(configuracion.giroComercial || "");
  const [logoUrl, setLogoUrl] = useState(configuracion.logoUrl || "");
  const [pais, setPais] = useState(configuracion.pais || "MX");
  const [zonaHoraria, setZonaHoraria] = useState(configuracion.zonaHoraria || "America/Mexico_City");
  const [monedaPrincipal, setMonedaPrincipal] = useState(configuracion.monedaPrincipal || "MXN");
  const [cobroAnticipo, setCobroAnticipo] = useState(Boolean(configuracion.cobroAnticipoObligatorio || configuracion.porcentajeAnticipo > 0));
  const [porcentajeAnticipo, setPorcentajeAnticipo] = useState(configuracion.porcentajeAnticipo > 0 ? configuracion.porcentajeAnticipo : 20);
  const [anticipacionMinima, setAnticipacionMinima] = useState("2h");
  const [anticipacionMaxima, setAnticipacionMaxima] = useState("30d");
  const [telefonoRequerido, setTelefonoRequerido] = useState(configuracion.telefonoClienteRequerido ?? true);
  const [emailRequerido, setEmailRequerido] = useState(configuracion.emailClienteRequerido ?? true);
  const [notasHabilitadas, setNotasHabilitadas] = useState(configuracion.notasClienteHabilitadas ?? true);
  const [politicaCancelacion, setPoliticaCancelacion] = useState(configuracion.politicaCancelacion || "");
  const [canalPlantilla, setCanalPlantilla] = useState<CanalPlantilla>("whatsapp");
  const [tipoPlantilla, setTipoPlantilla] = useState<TipoPlantilla>("recordatorio");
  const [plantillasPorTipo, setPlantillasPorTipo] = useState<PlantillasPorTipo>(INITIAL_PLANTILLAS);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    const syncTab = () => setActiveTab(resolveInitialTab(initialTab));
    window.addEventListener("popstate", syncTab);
    return () => window.removeEventListener("popstate", syncTab);
  }, [initialTab]);

  const plantillaWhatsApp = plantillasPorTipo[tipoPlantilla].whatsapp;
  const plantillaSMS = plantillasPorTipo[tipoPlantilla].sms;
  const hasContactMethod = telefonoRequerido || emailRequerido;
  const isFormValid = nombreNegocio.trim().length > 0 && hasContactMethod;

  const updatePlantilla = (canal: CanalPlantilla, next: string | ((prev: string) => string)) =>
    setPlantillasPorTipo((prev) => ({
      ...prev,
      [tipoPlantilla]: { ...prev[tipoPlantilla], [canal]: typeof next === "function" ? next(prev[tipoPlantilla][canal]) : next },
    }));
  const setPlantillaWhatsApp = (value: string) => updatePlantilla("whatsapp", value);
  const setPlantillaSMS = (value: string) => updatePlantilla("sms", value);
  const insertVariable = (varName: string) => updatePlantilla(canalPlantilla, (prev) => `${prev} ${varName}`);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isFormValid) {
      notify.error(!hasContactMethod ? "Debes mantener al menos un medio de contacto (teléfono o correo)." : "El nombre del negocio no puede estar vacío.");
      return;
    }
    try {
      await updateConfiguracion.mutateAsync({
        nombreNegocio: nombreNegocio.trim(), giroComercial: giroComercial.trim(), logoUrl: logoUrl.trim() || null,
        pais, zonaHoraria, monedaPrincipal, porcentajeAnticipo: cobroAnticipo ? porcentajeAnticipo : 0,
        telefonoClienteRequerido: telefonoRequerido, emailClienteRequerido: emailRequerido,
        notasClienteHabilitadas: notasHabilitadas, politicaCancelacion: politicaCancelacion.trim() || null,
      });
      notify.success("Configuración guardada", "Los cambios han sido aplicados con éxito.");
    } catch (err: unknown) {
      notify.error(err, "No se pudo actualizar la configuración.");
    }
  };

  return {
    activeTab, setActiveTab, nombreNegocio, setNombreNegocio, giroComercial, setGiroComercial, logoUrl, setLogoUrl,
    pais, setPais, zonaHoraria, setZonaHoraria, monedaPrincipal, setMonedaPrincipal, cobroAnticipo, setCobroAnticipo,
    porcentajeAnticipo, setPorcentajeAnticipo, anticipacionMinima, setAnticipacionMinima, anticipacionMaxima, setAnticipacionMaxima,
    telefonoRequerido, setTelefonoRequerido, emailRequerido, setEmailRequerido, notasHabilitadas, setNotasHabilitadas,
    politicaCancelacion, setPoliticaCancelacion, canalPlantilla, setCanalPlantilla, tipoPlantilla, setTipoPlantilla,
    plantillasPorTipo, plantillaWhatsApp, setPlantillaWhatsApp, plantillaSMS, setPlantillaSMS,
    hasContactMethod, isFormValid, insertVariable, handleSave, isSaving: updateConfiguracion.isPending,
  };
}
