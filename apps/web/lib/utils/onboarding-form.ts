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
