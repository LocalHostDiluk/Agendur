export interface OnboardingFormInputValues {
  nombresValue: string;
  apellidosValue: string;
  telefonoPerfilValue: string;
  nombreNegocioValue: string;
  giroComercialValue: string;
  paisValue: string;
  zonaHoraria: string;
  nombreSucursal: string;
  direccion: string;
  ciudad: string;
  estadoProvincia: string;
  codigoPostal: string;
  telefonoSucursal: string;
}

export function normalizePhoneInput(value: string): string {
  return value.trim().replace(/[\s\-().]/g, "");
}

export function buildOnboardingPayloads(values: OnboardingFormInputValues) {
  const zonaHoraria = values.zonaHoraria.trim();
  return {
    profile: {
      nombres: values.nombresValue.trim(),
      apellidos: values.apellidosValue.trim(),
      telefono: normalizePhoneInput(values.telefonoPerfilValue),
    },
    configuracion: {
      nombreNegocio: values.nombreNegocioValue.trim(),
      giroComercial: values.giroComercialValue.trim(),
      pais: values.paisValue.trim().toUpperCase(),
      zonaHoraria,
    },
    sucursal: {
      primeraSucursal: true as const,
      nombre: values.nombreSucursal.trim(),
      direccion: values.direccion.trim(),
      ciudad: values.ciudad.trim(),
      estado_provincia: values.estadoProvincia.trim(),
      codigo_postal: values.codigoPostal.trim(),
      telefono: normalizePhoneInput(values.telefonoSucursal),
      zona_horaria: zonaHoraria,
    },
  };
}

/** Países soportados en el alta; la zona sugerida debe existir en ZONAS_HORARIAS. */
export const PAISES_ONBOARDING = [
  { iso: "MX", nombre: "México", zona: "America/Mexico_City" },
  { iso: "US", nombre: "Estados Unidos", zona: null },
  { iso: "CO", nombre: "Colombia", zona: "America/Bogota" },
  { iso: "AR", nombre: "Argentina", zona: "America/Buenos_Aires" },
  { iso: "CL", nombre: "Chile", zona: "America/Santiago" },
  { iso: "ES", nombre: "España", zona: "Europe/Madrid" },
  { iso: "PE", nombre: "Perú", zona: "America/Lima" },
] as const;

/** Patrones HTML alineados con el backend (E.164 tras quitar espacios, guiones, puntos y paréntesis). */
export const ONBOARDING_PATTERNS = {
  telefonoPerfil: "\\+[1-9][0-9 \\(\\)\\-.]{1,24}",
  telefonoSucursal: "\\+[1-9][0-9 \\(\\)\\-.]{7,24}",
  codigoPostal: "[A-Za-z0-9 \\-]{3,10}",
} as const;

export function zonaSugeridaPorPais(iso: string): string | null {
  return PAISES_ONBOARDING.find((p) => p.iso === iso)?.zona ?? null;
}
