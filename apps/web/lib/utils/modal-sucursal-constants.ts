import type { Sucursal } from "@/lib/types";

export const ZONAS_HORARIAS = [
  { value: "America/Mexico_City", label: "Ciudad de México (GMT-6)" },
  { value: "America/Monterrey", label: "Monterrey (GMT-6)" },
  { value: "America/Tijuana", label: "Tijuana (GMT-8)" },
  { value: "America/Cancun", label: "Cancún (GMT-5)" },
  { value: "America/Chihuahua", label: "Chihuahua (GMT-6)" },
  { value: "America/Hermosillo", label: "Hermosillo (GMT-7)" },
  { value: "America/Bogota", label: "Bogotá (GMT-5)" },
  { value: "America/Lima", label: "Lima (GMT-5)" },
  { value: "America/Santiago", label: "Santiago (GMT-4)" },
  { value: "America/Buenos_Aires", label: "Buenos Aires (GMT-3)" },
  { value: "America/Madrid", label: "Madrid (CET)" },
];

export interface SucursalModalFieldsState {
  nombre: string;
  direccion: string;
  ciudad: string;
  estadoProvincia: string;
  codigoPostal: string;
  telefono: string;
  zonaHoraria: string;
}

export interface SucursalModalDefaults {
  ciudad?: string;
  telefono?: string;
  zonaHoraria?: string;
}

export function buildSucursalFormDefaults(
  sucursal?: Sucursal | null,
  defaults?: SucursalModalDefaults,
): SucursalModalFieldsState {
  if (sucursal) {
    return {
      nombre: sucursal.nombre,
      direccion: sucursal.direccion,
      ciudad: sucursal.ciudad,
      estadoProvincia: sucursal.estado_provincia ?? "",
      codigoPostal: sucursal.codigo_postal ?? "",
      telefono: sucursal.telefono,
      zonaHoraria: sucursal.zona_horaria || "America/Mexico_City",
    };
  }
  return {
    nombre: "",
    direccion: "",
    ciudad: defaults?.ciudad ?? "",
    estadoProvincia: "",
    codigoPostal: "",
    telefono: defaults?.telefono ?? "",
    zonaHoraria: defaults?.zonaHoraria || "America/Mexico_City",
  };
}

export function validateSucursalModalForm(
  fields: SucursalModalFieldsState,
  options: { isEditing: boolean; isFirstBranch: boolean; diasApertura: number[]; horaApertura: string; horaCierre: string },
): { title: string; description: string } | null {
  if (!fields.nombre.trim() || !fields.direccion.trim() || !fields.ciudad.trim() || !fields.telefono.trim()) {
    return { title: "Campos incompletos", description: "Por favor completa todos los campos requeridos." };
  }
  if (!options.isEditing && options.isFirstBranch && (!fields.estadoProvincia.trim() || !fields.codigoPostal.trim())) {
    return { title: "Ubicación requerida", description: "Tu primera sucursal requiere estado o provincia y código postal." };
  }
  if (options.isEditing && options.diasApertura.length === 0) {
    return { title: "Horario requerido", description: "Selecciona al menos un día de apertura." };
  }
  if (options.isEditing && options.horaApertura >= options.horaCierre) {
    return { title: "Horario inválido", description: "La hora de cierre debe ser posterior a la apertura." };
  }
  return null;
}

export function buildSucursalSubmitPayloads(
  fields: SucursalModalFieldsState,
  options: { sucursalId?: string; isFirstBranch: boolean },
) {
  const base = {
    nombre: fields.nombre.trim(), direccion: fields.direccion.trim(),
    ciudad: fields.ciudad.trim(), telefono: fields.telefono.trim(), zona_horaria: fields.zonaHoraria,
  };
  const estado = fields.estadoProvincia.trim();
  const cp = fields.codigoPostal.trim();
  return {
    patch: { id: options.sucursalId, ...base, estado_provincia: estado, codigo_postal: cp },
    create: {
      ...base,
      ...(options.isFirstBranch ? { primeraSucursal: true } : {}),
      estado_provincia: estado || undefined,
      codigo_postal: cp || undefined,
      activa: true,
    },
  };
}
