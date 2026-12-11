"use client";

import { useEffect, useState } from "react";
import { notify } from "@/lib/utils/toast";
import { useUpdateConfiguracion } from "./use-negocio-mutations";
import type { PoliticaReembolso } from "@/lib/types";
import type { ActiveConfigTab, ConfigTab, ConfigType } from "@/lib/utils/configuracion-constants";
import { normalizeConfigTab } from "@/lib/utils/configuracion-helpers";

const VALID_TABS = new Set<string>(["perfil", "politicas", "usuarios", "plantillas", "suscripcion", "plan", "facturacion"]);
function resolveInitialTab(initialTab: ConfigTab): ActiveConfigTab {
  const fallback = normalizeConfigTab(initialTab);
  if (initialTab !== "perfil" || typeof window === "undefined") return fallback;
  const param = new URLSearchParams(window.location?.search ?? "").get("tab");
  return param && VALID_TABS.has(param) ? normalizeConfigTab(param as ConfigTab) : fallback;
}

export function useConfiguracionForm(configuracion: ConfigType, initialTab: ConfigTab = "perfil") {
  const [activeTab, setActiveTab] = useState<ActiveConfigTab>(() => resolveInitialTab(initialTab));
  const updateConfiguracion = useUpdateConfiguracion();
  const [nombreNegocio, setNombreNegocio] = useState(configuracion.nombreNegocio || "");
  const [giroComercial, setGiroComercial] = useState(configuracion.giroComercial || "");
  const [logoUrl, setLogoUrl] = useState(configuracion.logoUrl || "");
  const [pais, setPais] = useState(configuracion.pais || "MX");
  const [zonaHoraria, setZonaHoraria] = useState(configuracion.zonaHoraria || "America/Mexico_City");
  const [monedaPrincipal, setMonedaPrincipal] = useState(configuracion.monedaPrincipal || "MXN");
  const [portalColorAcento, setPortalColorAcento] = useState(configuracion.portalColorAcento || "grape");
  const [cobroAnticipo, setCobroAnticipo] = useState(Boolean(configuracion.anticipoHabilitado));
  const [minutosPago, setMinutosPago] = useState<number>(configuracion.minutosPagoAnticipo ?? 30);
  const [politicaReembolso, setPoliticaReembolso] = useState<PoliticaReembolso>(configuracion.politicaReembolso ?? "24h");
  const [porcentajeAnticipo, setPorcentajeAnticipo] = useState(configuracion.porcentajeAnticipo > 0 ? configuracion.porcentajeAnticipo : 20);
  const [anticipacionMinima, setAnticipacionMinima] = useState(String(configuracion.anticipacionMinimaMinutos ?? 0));
  const [anticipacionMaxima, setAnticipacionMaxima] = useState(String(configuracion.anticipacionMaximaDias ?? 90));
  const [telefonoRequerido, setTelefonoRequerido] = useState(configuracion.telefonoClienteRequerido ?? true);
  const [emailRequerido, setEmailRequerido] = useState(configuracion.emailClienteRequerido ?? true);
  const [notasHabilitadas, setNotasHabilitadas] = useState(configuracion.notasClienteHabilitadas ?? true);
  const [politicaCancelacion, setPoliticaCancelacion] = useState(configuracion.politicaCancelacion || "");

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    const syncTab = () => setActiveTab(resolveInitialTab(initialTab));
    window.addEventListener("popstate", syncTab);
    return () => window.removeEventListener("popstate", syncTab);
  }, [initialTab]);

  const hasContactMethod = telefonoRequerido || emailRequerido;
  const isFormValid = nombreNegocio.trim().length > 0 && hasContactMethod;

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isFormValid) {
      notify.error(!hasContactMethod ? "Debes mantener al menos un medio de contacto (teléfono o correo)." : "El nombre del negocio no puede estar vacío.");
      return;
    }
    try {
      await updateConfiguracion.mutateAsync({
        nombreNegocio: nombreNegocio.trim(), giroComercial: giroComercial.trim(), logoUrl: logoUrl.trim() || null,
        pais, zonaHoraria, monedaPrincipal, porcentajeAnticipo,
        anticipoHabilitado: cobroAnticipo, minutosPagoAnticipo: minutosPago, politicaReembolso,
        telefonoClienteRequerido: telefonoRequerido, emailClienteRequerido: emailRequerido,
        notasClienteHabilitadas: notasHabilitadas, politicaCancelacion: politicaCancelacion.trim() || null,
        anticipacionMinimaMinutos: Number(anticipacionMinima), anticipacionMaximaDias: Number(anticipacionMaxima),
        ...(configuracion.portalColorAcento !== undefined || portalColorAcento !== "grape" ? { portalColorAcento } : {}),
      });
      notify.success("Configuración guardada", "Los cambios han sido aplicados con éxito.");
    } catch (err: unknown) {
      notify.error(err, "No se pudo actualizar la configuración.");
    }
  };

  return {
    activeTab, setActiveTab, nombreNegocio, setNombreNegocio, giroComercial, setGiroComercial, logoUrl, setLogoUrl,
    pais, setPais, zonaHoraria, setZonaHoraria, monedaPrincipal, setMonedaPrincipal,
    portalColorAcento, setPortalColorAcento, cobroAnticipo, setCobroAnticipo,
    porcentajeAnticipo, setPorcentajeAnticipo, minutosPago, setMinutosPago, politicaReembolso, setPoliticaReembolso, anticipacionMinima, setAnticipacionMinima, anticipacionMaxima, setAnticipacionMaxima,
    telefonoRequerido, setTelefonoRequerido, emailRequerido, setEmailRequerido, notasHabilitadas, setNotasHabilitadas,
    politicaCancelacion, setPoliticaCancelacion,
    hasContactMethod, isFormValid, handleSave, isSaving: updateConfiguracion.isPending,
  };
}
