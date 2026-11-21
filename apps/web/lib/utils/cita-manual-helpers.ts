import type { Sucursal, Servicio, Profesional } from "@/lib/types";
import { getBusinessToday } from "@/lib/utils/business-date";

export const FRANJAS_HORARIAS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30", "19:00", "19:30",
];

export const normalizePhone = (raw: string): string =>
  raw.replace(/[\s\-().]/g, "").trim();

export function getTodayIsoDate(timeZone?: string | null): string {
  return getBusinessToday(timeZone ?? undefined) || new Date().toISOString().split("T")[0];
}

export function getDefaultSucursalId(list: Sucursal[]): string {
  const matriz = list.find((s) => s.activa && s.es_matriz);
  if (matriz) return matriz.id;
  const primeraActiva = list.find((s) => s.activa);
  if (primeraActiva) return primeraActiva.id;
  return list[0]?.id || "";
}

export function getDefaultServicioId(list: Servicio[]): string {
  const primerActivo = list.find((s) => s.activo !== false);
  return primerActivo?.id || list[0]?.id || "";
}

export function formatServicioOption(s: Servicio): string {
  const duracion = s.duracion_minutos ?? s.duracionMinutos ?? 30;
  return `${s.nombre} — ${duracion} min — $${s.precio} MXN`;
}

export function formatProfesionalOption(p: Profesional): string {
  const nombreCompleto = [p.nombre, p.apellido].filter(Boolean).join(" ").trim();
  return p.cargo ? `${nombreCompleto} — ${p.cargo}` : nombreCompleto;
}

export function getEligibleProfesionales(
  profesionales: Profesional[],
  sucursalId: string,
  servicioId: string,
): Profesional[] {
  return profesionales.filter(
    (p) =>
      p.activo !== false &&
      (p.sucursal_id === sucursalId || p.sucursalId === sucursalId) &&
      (!servicioId ||
        !p.serviciosIds ||
        p.serviciosIds.length === 0 ||
        p.serviciosIds.includes(servicioId)),
  );
}

export function resolveProfesionalId(
  profesionales: Profesional[],
  sucursalId: string,
  servicioId: string,
): string {
  return getEligibleProfesionales(profesionales, sucursalId, servicioId)[0]?.id || "";
}

export function resolveSelectedId(selectedId: string, items: Array<{ id: string }>): string {
  return items.some((i) => i.id === selectedId) ? selectedId : (items[0]?.id || "");
}

export function resolveSelectedSlot(selectedSlot: string, slots: string[]): string {
  if (slots.length === 0) return "";
  return slots.includes(selectedSlot) ? selectedSlot : slots[0];
}

export interface ManualCitaDraft {
  sucursalId: string; servicioId: string; profesionalId: string; fecha: string; hora: string;
  clienteNombre: string; clienteApellido: string; clientePhone: string; clienteEmail: string; notasCliente: string;
}

export function buildManualCitaPayload(d: ManualCitaDraft) {
  const cleanPhone = normalizePhone(d.clientePhone);
  if (d.sucursalId && d.servicioId && !d.profesionalId) {
    return { error: ["Sin profesional disponible", "Selecciona un profesional con horario activo para este servicio."] as const };
  }
  if (!d.sucursalId || !d.servicioId || !d.fecha || !d.hora || !d.clienteNombre.trim() || !d.clienteApellido.trim() || !cleanPhone) {
    return { error: ["Campos incompletos", "Por favor completa todos los campos requeridos para agendar."] as const };
  }
  return {
    payload: {
      sucursalId: d.sucursalId, servicioId: d.servicioId, profesionalId: d.profesionalId,
      fecha: d.fecha, hora: d.hora, clienteNombre: d.clienteNombre.trim(), clienteApellido: d.clienteApellido.trim(),
      clientePhone: cleanPhone || null, clienteEmail: d.clienteEmail.trim() || null, notasCliente: d.notasCliente.trim() || null,
    },
  };
}
