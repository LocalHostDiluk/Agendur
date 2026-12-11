"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthMe } from "./use-auth-me";
import { useConfiguracion, useSucursales } from "./use-negocio-queries";
import { apiFetch, ApiClientError } from "@/lib/query/api-client";
import { buildOnboardingPayloads } from "@/lib/utils/onboarding-form";
import { notify } from "@/lib/utils/toast";

export function useOnboardingForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: auth, isLoading: authLoading, error: authError, refetch: refetchAuth } = useAuthMe();
  const canReadConfig = auth?.access?.capabilities ? auth.access.capabilities.includes("config:read") : true;
  const isOwner = auth?.access?.role ? auth.access.role === "owner" : true;
  const { data: config, isLoading: configLoading, error: configError, refetch: refetchConfig } = useConfiguracion(canReadConfig);
  const { data: sucursales, isLoading: branchesLoading, error: branchesError, refetch: refetchBranches } = useSucursales();
  const [nombres, setNombres] = useState<string>();
  const [apellidos, setApellidos] = useState<string>();
  const [telefonoPerfil, setTelefonoPerfil] = useState<string>();
  const [nombreNegocio, setNombreNegocio] = useState<string>();
  const [giroComercial, setGiroComercial] = useState<string>();
  const [pais, setPais] = useState<string>();
  const [zonaHoraria, setZonaHoraria] = useState<string>();
  const [nombreSucursal, setNombreSucursal] = useState("");
  const [direccion, setDireccion] = useState("");
  const [ciudad, setCiudad] = useState<string>();
  const [estadoProvincia, setEstadoProvincia] = useState("");
  const [codigoPostal, setCodigoPostal] = useState("");
  const [telefonoSucursal, setTelefonoSucursal] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (authError instanceof ApiClientError && authError.status === 401) router.replace("/login");
  }, [authError, router]);

  const nombresValue = nombres ?? auth?.perfil?.nombres ?? "";
  const apellidosValue = apellidos ?? auth?.perfil?.apellidos ?? "";
  const telefonoPerfilValue = telefonoPerfil ?? auth?.perfil?.telefono ?? "";
  const nombreNegocioValue = nombreNegocio ?? config?.configuracion?.nombreNegocio ?? auth?.negocio?.nombre_comercial ?? "";
  const giroComercialValue = giroComercial ?? config?.configuracion?.giroComercial ?? auth?.negocio?.giro_comercial ?? "";
  const paisValue = pais ?? config?.configuracion?.pais ?? auth?.negocio?.pais ?? "MX";
  const zonaHorariaValue = zonaHoraria ?? config?.configuracion?.zonaHoraria ?? auth?.negocio?.zona_horaria ?? "America/Mexico_City";
  const ciudadValue = ciudad ?? auth?.negocio?.ciudad ?? "";
  const telefonoSucursalValue = telefonoSucursal ?? auth?.perfil?.telefono ?? "";

  const retry = () => {
    void refetchAuth();
    if (canReadConfig) void refetchConfig();
    void refetchBranches();
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !auth?.negocio || !sucursales || sucursales.sucursales.length > 0 || !isOwner) return;
    setFormError("");
    setSaving(true);
    try {
      const payloads = buildOnboardingPayloads({
        nombresValue, apellidosValue, telefonoPerfilValue,
        nombreNegocioValue, giroComercialValue, paisValue, zonaHoraria: zonaHorariaValue,
        nombreSucursal, direccion, ciudad: ciudadValue, estadoProvincia, codigoPostal, telefonoSucursal: telefonoSucursalValue,
      });
      await Promise.all([
        apiFetch("/api/auth/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payloads.profile) }),
        apiFetch("/api/negocio/configuracion", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payloads.configuracion) }),
      ]);
      await apiFetch("/api/negocio/sucursales", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payloads.sucursal) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auth", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["negocio", "sucursales"] }),
        queryClient.invalidateQueries({ queryKey: ["negocio", "configuracion"] }),
        queryClient.invalidateQueries({ queryKey: ["negocio", "suscripcion"] }),
      ]);
      notify.success("Negocio listo", "Tu primera sucursal ya está registrada.");
      router.replace("/dashboard");
      if (typeof router.refresh === "function") router.refresh();
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "FIRST_BRANCH_EXISTS") {
        await queryClient.invalidateQueries({ queryKey: ["negocio", "sucursales"] });
      }
      setFormError(error instanceof Error ? error.message : "No se pudo completar el negocio.");
    } finally {
      setSaving(false);
    }
  };

  return {
    auth, sucursales, saving, formError, save, isOwner, retry,
    isLoading: authLoading || (canReadConfig && configLoading) || branchesLoading,
    hasError: Boolean(authError || (canReadConfig && configError) || branchesError),
    values: { nombresValue, apellidosValue, telefonoPerfilValue, nombreNegocioValue, giroComercialValue, paisValue, zonaHoraria: zonaHorariaValue, nombreSucursal, direccion, ciudad: ciudadValue, estadoProvincia, codigoPostal, telefonoSucursal: telefonoSucursalValue },
    setters: { setNombres, setApellidos, setTelefonoPerfil, setNombreNegocio, setGiroComercial, setPais, setZonaHoraria, setNombreSucursal, setDireccion, setCiudad, setEstadoProvincia, setCodigoPostal, setTelefonoSucursal },
  };
}
