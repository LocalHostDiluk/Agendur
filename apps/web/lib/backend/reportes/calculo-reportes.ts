import { getDiaSemana, intersectarVentanas, resolverExcepciones, timeToMinutes } from "../reservas/calculo-disponibilidad";
import { PALETA_ROTATIVA } from "@/lib/utils/reportes-data";
import { buildReportBuckets, listIsoDatesInRange, type ResolvedReportPeriod } from "@/lib/utils/reportes-period";
import type {
  EstadoCita, ReporteInasistenciaPunto, ReporteKpiResumen, ReporteNegocioData,
  ReporteOcupacionSucursal, ReporteRendimientoProfesional, ReporteServicioPopular,
} from "@/lib/types";

export interface ReporteCitaRow {
  id: string; sucursal_id: string; servicio_id: string; profesional_id: string; fecha: string;
  hora_inicio: string; hora_fin_servicio: string | null; estado: EstadoCita;
  duracion_minutos_snapshot: number | null; buffer_minutos_snapshot: number | null; precio_servicio_snapshot: number | null;
}
export interface ReporteSucursalRow { id: string; nombre: string; activa?: boolean | null }
export interface ReporteServicioRow { id: string; nombre: string }
export interface ReporteProfesionalRow { id: string; sucursal_id: string; nombre: string; apellido: string | null; activo?: boolean | null }
export interface HorarioSucursalRow { sucursal_id: string; dia_semana: number; hora_apertura: string; hora_cierre: string; es_laborable: boolean }
export interface HorarioProfRow { profesional_id: string; dia_semana: number; hora_inicio: string; hora_fin: string; es_laborable: boolean }
export interface ExcepcionSucRow { sucursal_id: string; fecha: string; cerrado: boolean; hora_apertura: string | null; hora_cierre: string | null }
export interface ExcepcionProfRow { profesional_id: string; fecha: string; cerrado: boolean; hora_inicio: string | null; hora_fin: string | null }

export interface ConstruirReporteInput {
  period: ResolvedReportPeriod; alcance: ReporteNegocioData["alcance"]; moneda: string; negocioNombre: string;
  sucursales: ReporteSucursalRow[]; servicios: ReporteServicioRow[]; profesionales: ReporteProfesionalRow[]; citas: ReporteCitaRow[];
  horariosSucursal: HorarioSucursalRow[]; excepcionesSucursal: ExcepcionSucRow[];
  horariosProfesional: HorarioProfRow[]; excepcionesProfesional: ExcepcionProfRow[]; generadoEn?: string;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const isActiveCita = (estado: EstadoCita) => estado === "confirmada" || estado === "completada";

function getCitaMinutos(c: ReporteCitaRow): number {
  const duracion =
    c.duracion_minutos_snapshot ??
    (c.hora_fin_servicio ? Math.max(0, timeToMinutes(c.hora_fin_servicio) - timeToMinutes(c.hora_inicio)) : 30);
  return Math.max(0, duracion) + Math.max(0, c.buffer_minutos_snapshot ?? 0);
}

function sumVentanas(ventanas: Array<{ inicio: number; fin: number }>): number {
  return ventanas.reduce((sum, v) => sum + Math.max(0, v.fin - v.inicio), 0);
}

function calcularCapacidadPeriodo(dates: string[], input: ConstruirReporteInput) {
  const horSuc = new Map<string, HorarioSucursalRow>();
  for (const h of input.horariosSucursal) horSuc.set(`${h.sucursal_id}:${h.dia_semana}`, h);
  const excSuc = new Map<string, ExcepcionSucRow[]>();
  for (const e of input.excepcionesSucursal) {
    const key = `${e.sucursal_id}:${e.fecha}`;
    excSuc.set(key, [...(excSuc.get(key) ?? []), e]);
  }
  const horProf = new Map<string, HorarioProfRow>();
  for (const h of input.horariosProfesional) horProf.set(`${h.profesional_id}:${h.dia_semana}`, h);
  const excProf = new Map<string, ExcepcionProfRow[]>();
  for (const e of input.excepcionesProfesional) {
    const key = `${e.profesional_id}:${e.fecha}`;
    excProf.set(key, [...(excProf.get(key) ?? []), e]);
  }

  const porSucursal = new Map<string, number>();
  const porProfesional = new Map<string, number>();
  const activos = input.profesionales.filter((p) => p.activo !== false);
  for (const fecha of dates) {
    const dia = getDiaSemana(fecha);
    for (const prof of activos) {
      const hs = horSuc.get(`${prof.sucursal_id}:${dia}`);
      const es = excSuc.get(`${prof.sucursal_id}:${fecha}`) ?? null;
      const winSuc = resolverExcepciones(es as Array<Record<string, unknown>> | null, "hora_apertura", "hora_cierre") ??
        (hs?.es_laborable ? [{ inicio: timeToMinutes(hs.hora_apertura), fin: timeToMinutes(hs.hora_cierre) }] : []);
      if (winSuc.length === 0) continue;

      const hp = horProf.get(`${prof.id}:${dia}`);
      const ep = excProf.get(`${prof.id}:${fecha}`) ?? null;
      const winProf = resolverExcepciones(ep as Array<Record<string, unknown>> | null, "hora_inicio", "hora_fin") ??
        (hp ? (hp.es_laborable ? [{ inicio: timeToMinutes(hp.hora_inicio), fin: timeToMinutes(hp.hora_fin) }] : []) : winSuc);
      const mins = sumVentanas(intersectarVentanas(winSuc, winProf));
      if (mins <= 0) continue;
      porSucursal.set(prof.sucursal_id, (porSucursal.get(prof.sucursal_id) ?? 0) + mins);
      porProfesional.set(prof.id, (porProfesional.get(prof.id) ?? 0) + mins);
    }
  }
  return { porSucursal, porProfesional, total: Array.from(porSucursal.values()).reduce((a, b) => a + b, 0) };
}

function summarizeBase(citas: ReporteCitaRow[], capacidadTotal: number) {
  let completadas = 0; let confirmadas = 0; let noAsistio = 0; let canceladas = 0;
  let ingresos = 0; let ingresosCompletados = 0; let minutosOcupados = 0;
  for (const c of citas) {
    const precio = Number(c.precio_servicio_snapshot ?? 0);
    if (c.estado === "completada") { completadas++; ingresos += precio; ingresosCompletados += precio; minutosOcupados += getCitaMinutos(c); }
    else if (c.estado === "confirmada") { confirmadas++; ingresos += precio; minutosOcupados += getCitaMinutos(c); }
    else if (c.estado === "no_asistio") noAsistio++;
    else if (c.estado === "cancelada") canceladas++;
  }
  const activas = completadas + confirmadas;
  const total = citas.length;
  const ocupacion = capacidadTotal > 0 ? Math.min(100, r1((minutosOcupados / capacidadTotal) * 100)) : total > 0 ? r1((activas / total) * 100) : 0;
  const ticket = activas > 0 ? r2(ingresos / activas) : 0;
  const inasistencia = total > 0 ? r1(((noAsistio + canceladas) / total) * 100) : 0;
  return { completadas, confirmadas, noAsistio, canceladas, activas, total, ingresos: r2(ingresos), ingresosCompletados: r2(ingresosCompletados), ocupacion, ticket, inasistencia };
}

function buildKpis(curr: ReturnType<typeof summarizeBase>, prev: ReturnType<typeof summarizeBase>, capCurr: number, capPrev: number): ReporteKpiResumen {
  const hasPrevOcc = capPrev > 0 || prev.total > 0;
  const ingresosDeltaPct = prev.ingresos === 0 && curr.ingresos === 0 ? null : prev.ingresos === 0 ? 100 : r1(((curr.ingresos - prev.ingresos) / prev.ingresos) * 100);
  return {
    ocupacionPromedio: curr.ocupacion,
    ocupacionDeltaPp: hasPrevOcc && (capCurr > 0 || curr.total > 0) ? r1(curr.ocupacion - prev.ocupacion) : null,
    modoOcupacion: capCurr > 0 ? "capacidad" : "citas_activas",
    citasCompletadas: curr.completadas,
    citasConfirmadas: curr.confirmadas,
    citasTotales: curr.total,
    citasCompletadasDelta: curr.completadas === 0 && prev.completadas === 0 ? null : curr.completadas - prev.completadas,
    ingresosPeriodo: curr.ingresos,
    ingresosCompletados: curr.ingresosCompletados,
    ingresosDeltaPct,
    ticketPromedio: curr.ticket,
    ticketDelta: prev.activas > 0 && curr.activas > 0 ? r2(curr.ticket - prev.ticket) : null,
    tasaInasistencias: curr.inasistencia,
    tasaInasistenciasDeltaPp: prev.total > 0 && curr.total > 0 ? r1(curr.inasistencia - prev.inasistencia) : null,
    totalNoAsistio: curr.noAsistio,
    totalCanceladas: curr.canceladas,
  };
}

function buildServiciosPopulares(citas: ReporteCitaRow[], servicios: ReporteServicioRow[]): ReporteServicioPopular[] {
  const names = new Map(servicios.map((s) => [s.id, s.nombre]));
  const grouped = new Map<string, { citas: number; ingresos: number }>();
  let totalActivas = 0;
  for (const c of citas) {
    if (!isActiveCita(c.estado)) continue;
    totalActivas++;
    const cur = grouped.get(c.servicio_id) ?? { citas: 0, ingresos: 0 };
    cur.citas += 1;
    cur.ingresos += Number(c.precio_servicio_snapshot ?? 0);
    grouped.set(c.servicio_id, cur);
  }
  if (totalActivas === 0) return [];
  const sorted = Array.from(grouped.entries()).sort((a, b) => b[1].citas - a[1].citas || b[1].ingresos - a[1].ingresos);
  const items: Array<{ servicioId: string | null; name: string; citas: number; ingresos: number }> = sorted.slice(0, 5).map(([id, v]) => ({
    servicioId: id, name: names.get(id) ?? "Servicio", citas: v.citas, ingresos: r2(v.ingresos),
  }));
  if (sorted.length > 5) {
    const rest = sorted.slice(5).reduce((acc, [, v]) => ({ citas: acc.citas + v.citas, ingresos: acc.ingresos + v.ingresos }), { citas: 0, ingresos: 0 });
    items.push({ servicioId: null, name: "Otros", citas: rest.citas, ingresos: r2(rest.ingresos) });
  }
  return items.map((item, idx) => ({
    ...item,
    porcentaje: Math.round((item.citas / totalActivas) * 100),
    color: PALETA_ROTATIVA[idx % PALETA_ROTATIVA.length],
  }));
}

export function construirReporteNegocio(input: ConstruirReporteInput): ReporteNegocioData {
  const { period, sucursales, profesionales, citas } = input;
  const currCitas = citas.filter((c) => c.fecha >= period.fechaInicio && c.fecha <= period.fechaFin);
  const prevCitas = citas.filter((c) => c.fecha >= period.prevFechaInicio && c.fecha <= period.prevFechaFin);
  const capCurr = calcularCapacidadPeriodo(listIsoDatesInRange(period.fechaInicio, period.fechaFin), input);
  const capPrev = calcularCapacidadPeriodo(listIsoDatesInRange(period.prevFechaInicio, period.prevFechaFin), input);
  const currSummary = summarizeBase(currCitas, capCurr.total);
  const prevSummary = summarizeBase(prevCitas, capPrev.total);

  const sucNameMap = new Map(sucursales.map((s) => [s.id, s.nombre]));
  const ocupacionPorSucursal: ReporteOcupacionSucursal[] = sucursales
    .map((s) => {
      const list = currCitas.filter((c) => c.sucursal_id === s.id);
      const activas = list.filter((c) => isActiveCita(c.estado));
      const minOcup = activas.reduce((acc, c) => acc + getCitaMinutos(c), 0);
      const capMin = capCurr.porSucursal.get(s.id) ?? 0;
      const ocupacion = capMin > 0 ? Math.min(100, r1((minOcup / capMin) * 100)) : list.length > 0 ? r1((activas.length / list.length) * 100) : 0;
      return {
        sucursalId: s.id, sucursal: s.nombre, ocupacion, citas: list.length,
        citasCompletadas: list.filter((c) => c.estado === "completada").length,
        ingresos: r2(activas.reduce((acc, c) => acc + Number(c.precio_servicio_snapshot ?? 0), 0)),
        minutosOcupados: minOcup, capacidadMinutos: capMin, color: PALETA_ROTATIVA[0], activa: s.activa,
      };
    })
    .filter((s) => s.activa !== false || s.citas > 0)
    .sort((a, b) => b.ocupacion - a.ocupacion || b.citas - a.citas)
    .map((item, idx) => ({
      sucursalId: item.sucursalId, sucursal: item.sucursal, ocupacion: item.ocupacion, citas: item.citas,
      citasCompletadas: item.citasCompletadas, ingresos: item.ingresos, minutosOcupados: item.minutosOcupados,
      capacidadMinutos: item.capacidadMinutos, color: PALETA_ROTATIVA[idx % PALETA_ROTATIVA.length],
    }));

  const { granularidad, buckets } = buildReportBuckets(period.fechaInicio, period.fechaFin);
  const inasistenciasSerie: ReporteInasistenciaPunto[] = buckets.map((b) => {
    const inBucket = currCitas.filter((c) => c.fecha >= b.start && c.fecha <= b.end);
    const canceladas = inBucket.filter((c) => c.estado === "cancelada").length;
    const noAsistio = inBucket.filter((c) => c.estado === "no_asistio").length;
    const inasistencias = canceladas + noAsistio;
    return {
      key: b.key, fecha: b.label, totalCitas: inBucket.length, inasistencias, canceladas, noAsistio,
      tasa: inBucket.length > 0 ? r1((inasistencias / inBucket.length) * 100) : 0,
    };
  });

  const rendimientoProfesionales: ReporteRendimientoProfesional[] = profesionales
    .filter((p) => p.activo !== false || currCitas.some((c) => c.profesional_id === p.id))
    .map((p) => {
      const list = currCitas.filter((c) => c.profesional_id === p.id);
      const activas = list.filter((c) => isActiveCita(c.estado));
      const minOcup = activas.reduce((acc, c) => acc + getCitaMinutos(c), 0);
      const capMin = capCurr.porProfesional.get(p.id) ?? 0;
      const ingresos = r2(activas.reduce((acc, c) => acc + Number(c.precio_servicio_snapshot ?? 0), 0));
      return {
        profesionalId: p.id,
        nombre: [p.nombre, p.apellido].filter(Boolean).join(" ").trim(),
        sucursalNombre: sucNameMap.get(p.sucursal_id) ?? "Sede",
        totalCitas: list.length,
        completadas: list.filter((c) => c.estado === "completada").length,
        noAsistio: list.filter((c) => c.estado === "no_asistio").length,
        canceladas: list.filter((c) => c.estado === "cancelada").length,
        ocupacion: capMin > 0 ? Math.min(100, r1((minOcup / capMin) * 100)) : list.length > 0 ? r1((activas.length / list.length) * 100) : 0,
        ingresos,
        ticketPromedio: activas.length > 0 ? r2(ingresos / activas.length) : 0,
      };
    })
    .sort((a, b) => b.ingresos - a.ingresos || b.totalCitas - a.totalCitas);

  return {
    periodo: { ...period, granularidad },
    alcance: input.alcance,
    moneda: input.moneda,
    negocioNombre: input.negocioNombre,
    kpis: buildKpis(currSummary, prevSummary, capCurr.total, capPrev.total),
    ocupacionPorSucursal,
    serviciosPopulares: buildServiciosPopulares(currCitas, input.servicios),
    inasistenciasSerie,
    rendimientoProfesionales,
    generadoEn: input.generadoEn ?? new Date().toISOString(),
  };
}
