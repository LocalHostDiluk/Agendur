import { adminClient } from "@/lib/supabase/admin";
import {
  calcularFranjasDisponibles,
  getDiaSemana,
  intersectarVentanas,
  resolverExcepciones,
  timeToMinutes,
  type Ventana,
} from "./calculo-disponibilidad";

export interface DisponibilidadParams {
  sucursalId: string;
  servicioId: string;
  fecha: string; // YYYY-MM-DD
  profesionalId?: string;
}

export interface DisponibilidadDetallada {
  horarios: string[];
  disponiblesPorHora: Record<string, string[]>;
}

const EMPTY_DISPONIBILIDAD: DisponibilidadDetallada = {
  horarios: [],
  disponiblesPorHora: {},
};

function extractNegocioId(sucursal: {
  negocio_id?: string | null;
  negocios?: { id?: string } | Array<{ id?: string }> | null;
}): string | undefined {
  if (sucursal.negocio_id) return sucursal.negocio_id;
  if (Array.isArray(sucursal.negocios)) return sucursal.negocios[0]?.id;
  return sucursal.negocios?.id;
}

async function obtenerVentanasSucursal(sucursalId: string, fecha: string, diaSemana: number): Promise<Ventana[]> {
  const [{ data: horarioSucursal, error: horarioError }, { data: excepcionesSucursal, error: excepcionesError }] =
    await Promise.all([
      adminClient
        .from("horarios_sucursal")
        .select("hora_apertura, hora_cierre, es_laborable")
        .eq("sucursal_id", sucursalId)
        .eq("dia_semana", diaSemana)
        .maybeSingle(),
      adminClient
        .from("excepciones_horario_sucursal")
        .select("cerrado, hora_apertura, hora_cierre")
        .eq("sucursal_id", sucursalId)
        .eq("fecha", fecha),
    ]);

  if (horarioError || excepcionesError) throw horarioError || excepcionesError;

  return (
    resolverExcepciones(excepcionesSucursal, "hora_apertura", "hora_cierre") ??
    (horarioSucursal?.es_laborable
      ? [{ inicio: timeToMinutes(horarioSucursal.hora_apertura), fin: timeToMinutes(horarioSucursal.hora_cierre) }]
      : [])
  );
}

async function obtenerProfesionalesElegibles(
  sucursalId: string,
  servicioId: string,
  profesionalId?: string,
): Promise<string[]> {
  if (profesionalId) {
    const { data: prof, error: profError } = await adminClient
      .from("profesionales")
      .select("id, sucursal_id, activo")
      .eq("id", profesionalId)
      .eq("sucursal_id", sucursalId)
      .eq("activo", true)
      .maybeSingle();

    if (profError) throw profError;
    if (!prof) return [];

    const { data: relacion, error: relError } = await adminClient
      .from("profesional_servicios")
      .select("servicio_id")
      .eq("profesional_id", profesionalId)
      .eq("servicio_id", servicioId)
      .maybeSingle();

    if (relError) throw relError;
    return relacion ? [profesionalId] : [];
  }

  const { data: rels, error: relsError } = await adminClient
    .from("profesional_servicios")
    .select("profesional_id, profesionales!inner(id, sucursal_id, activo)")
    .eq("servicio_id", servicioId)
    .eq("profesionales.sucursal_id", sucursalId)
    .eq("profesionales.activo", true);

  if (relsError) throw relsError;
  if (!rels || rels.length === 0) return [];
  return Array.from(new Set(rels.map((r) => r.profesional_id)));
}

async function obtenerFranjasProfesional(
  profId: string,
  fecha: string,
  diaSemana: number,
  ventanasSucursal: Ventana[],
  duracionMin: number,
  bufferMin: number,
): Promise<string[]> {
  const [{ data: horarioProf, error: horarioProfError }, { data: excepcionesProf, error: excepcionesProfError }] =
    await Promise.all([
      adminClient
        .from("horarios_profesional")
        .select("hora_inicio, hora_fin, es_laborable")
        .eq("profesional_id", profId)
        .eq("dia_semana", diaSemana)
        .maybeSingle(),
      adminClient
        .from("excepciones_horario_profesional")
        .select("cerrado, hora_inicio, hora_fin")
        .eq("profesional_id", profId)
        .eq("fecha", fecha),
    ]);

  if (horarioProfError || excepcionesProfError) throw horarioProfError || excepcionesProfError;

  const ventanasProfesional =
    resolverExcepciones(excepcionesProf, "hora_inicio", "hora_fin") ??
    (horarioProf
      ? horarioProf.es_laborable
        ? [{ inicio: timeToMinutes(horarioProf.hora_inicio), fin: timeToMinutes(horarioProf.hora_fin) }]
        : []
      : ventanasSucursal);

  const ventanas = intersectarVentanas(ventanasSucursal, ventanasProfesional);
  if (ventanas.length === 0) return [];

  const { data: citas, error: citasError } = await adminClient
    .from("citas")
    .select("hora_inicio, hora_fin_buffer")
    .eq("profesional_id", profId)
    .eq("fecha", fecha)
    .in("estado", ["pendiente_pago", "confirmada"]);

  if (citasError) throw citasError;

  const citasMin = (citas || []).map((c) => ({
    inicio: timeToMinutes(c.hora_inicio),
    fin: timeToMinutes(c.hora_fin_buffer),
  }));
  return calcularFranjasDisponibles(ventanas, citasMin, duracionMin, bufferMin);
}

/**
 * Calcula disponibilidad a dos niveles (Sucursal + Profesional) y retorna
 * las franjas ordenadas junto con los IDs de profesionales disponibles por hora.
 */
export async function obtenerDisponibilidadDetallada(
  params: DisponibilidadParams,
): Promise<DisponibilidadDetallada> {
  const { sucursalId, servicioId, fecha, profesionalId } = params;
  const diaSemana = getDiaSemana(fecha);

  const { data: sucursal, error: sucError } = await adminClient
    .from("sucursales")
    .select("id, negocio_id, activa, negocios!inner(id)")
    .eq("id", sucursalId)
    .is("negocios.desactivado_at", null)
    .maybeSingle();

  if (sucError) throw sucError;
  if (!sucursal || !sucursal.activa) return EMPTY_DISPONIBILIDAD;

  const ventanasSucursal = await obtenerVentanasSucursal(sucursalId, fecha, diaSemana);
  if (ventanasSucursal.length === 0) return EMPTY_DISPONIBILIDAD;

  const negocioId = extractNegocioId(sucursal);
  let servicioQuery = adminClient
    .from("servicios")
    .select("id, duracion_minutos, buffer_minutos, activo")
    .eq("id", servicioId);
  if (negocioId) servicioQuery = servicioQuery.eq("negocio_id", negocioId);
  const { data: servicio, error: servError } = await servicioQuery.maybeSingle();

  if (servError) throw servError;
  if (!servicio || !servicio.activo) return EMPTY_DISPONIBILIDAD;

  const elegiblesIds = await obtenerProfesionalesElegibles(sucursalId, servicioId, profesionalId);
  if (elegiblesIds.length === 0) return EMPTY_DISPONIBILIDAD;

  const duracionMin = servicio.duracion_minutos || 30;
  const bufferMin = servicio.buffer_minutos ?? 0;
  const porHora = new Map<string, string[]>();

  for (const profId of elegiblesIds) {
    const franjas = await obtenerFranjasProfesional(profId, fecha, diaSemana, ventanasSucursal, duracionMin, bufferMin);
    for (const franja of franjas) {
      const lista = porHora.get(franja) ?? [];
      if (!lista.includes(profId)) lista.push(profId);
      porHora.set(franja, lista);
    }
  }

  const horarios = Array.from(porHora.keys()).sort();
  const disponiblesPorHora: Record<string, string[]> = {};
  for (const hora of horarios) {
    disponiblesPorHora[hora] = porHora.get(hora) ?? [];
  }
  return { horarios, disponiblesPorHora };
}

/** Retorna únicamente el arreglo ordenado de franjas horarias disponibles. */
export async function obtenerDisponibilidad(params: DisponibilidadParams): Promise<string[]> {
  const { horarios } = await obtenerDisponibilidadDetallada(params);
  return horarios;
}
