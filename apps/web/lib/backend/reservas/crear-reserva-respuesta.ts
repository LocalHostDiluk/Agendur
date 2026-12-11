import type { Cita } from "@/lib/types";

export function mapCitaResponse(
  citaRow: Record<string, unknown>,
  input: { clienteNombre: string; clienteApellido: string; clientePhone: string | null; clienteEmail: string | null },
  gestionToken?: string,
): Cita {
  return {
    ...citaRow,
    cliente_nombre: input.clienteNombre,
    cliente_apellido: input.clienteApellido,
    cliente_telefono: input.clientePhone,
    cliente_email: input.clienteEmail,
    hora_fin: citaRow.hora_fin_servicio,
    precio_total: citaRow.precio_servicio_snapshot,
    ...(gestionToken ? { gestion_token: gestionToken } : {}),
  } as Cita;
}
