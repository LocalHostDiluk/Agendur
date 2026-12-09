import type { Cita, Profesional, Servicio, Sucursal, UnifiedColaborador } from "@/lib/types";

export function mergePersonalColaboradores(
  profesionalesData?: { profesionales?: Profesional[] },
  catalogoData?: { data?: { profesionales?: Profesional[] } },
  colaboradoresLocales: UnifiedColaborador[] = [],
  colaboradoresData: UnifiedColaborador[] = [],
): UnifiedColaborador[] {
  const source = profesionalesData?.profesionales ?? catalogoData?.data?.profesionales ?? [];
  const map = new Map<string, UnifiedColaborador>();

  for (const p of source) {
    map.set(p.id, {
      ...p,
      kind: "professional",
      serviciosIds: p.serviciosIds || [],
      rol: p.cargo || "Especialista",
      ...(Array.isArray(p.horarios) ? { horarios: p.horarios } : {}),
    });
  }
  for (const colab of [...colaboradoresData, ...colaboradoresLocales]) {
    map.set(colab.id, colab);
  }

  return Array.from(map.values());
}

export function filterPersonalColaboradores(
  todosLosColaboradores: UnifiedColaborador[],
  selectedSucursalId: string,
  searchQuery: string,
  servicios: Servicio[],
): UnifiedColaborador[] {
  const q = searchQuery.toLowerCase().trim();
  const servicioNameById = q
    ? new Map(servicios.map((s) => [s.id, s.nombre.toLowerCase()]))
    : null;

  return todosLosColaboradores.filter((colab) => {
    if (selectedSucursalId !== "todas" && colab.sucursal_id !== selectedSucursalId) {
      return false;
    }
    if (!q) return true;

    const nombreCompleto = `${colab.nombre} ${colab.apellido ?? ""}`.toLowerCase();
    if (nombreCompleto.includes(q) || (colab.rol ?? "").toLowerCase().includes(q)) {
      return true;
    }
    return (colab.serviciosIds || []).some((sId) => servicioNameById?.get(sId)?.includes(q));
  });
}

export function buildPersonalDirectorioIndex(
  sucursales: Sucursal[],
  servicios: Servicio[],
  citas: Cita[],
) {
  const sucursalMap = new Map(sucursales.map((s) => [s.id, s]));
  const servicioMap = new Map(servicios.map((s) => [s.id, s]));
  const citasByProf = new Map<string, Cita[]>();

  for (const cita of citas) {
    if (!cita.profesional_id || cita.estado === "cancelada") continue;
    const list = citasByProf.get(cita.profesional_id);
    if (list) list.push(cita);
    else citasByProf.set(cita.profesional_id, [cita]);
  }

  return {
    getColabDetails(colab: UnifiedColaborador) {
      const sucursal = colab.sucursal_id ? sucursalMap.get(colab.sucursal_id) : undefined;
      const serviciosDelColab: Servicio[] = [];
      for (const sId of colab.serviciosIds || []) {
        const serv = servicioMap.get(sId);
        if (serv) serviciosDelColab.push(serv);
      }
      return {
        sucursal,
        serviciosDelColab,
        citasAsignadas: citasByProf.get(colab.id) ?? [],
        esActivo: colab.activo !== false,
      };
    },
  };
}

export function getPersonalColaboradorDetails(
  colab: UnifiedColaborador,
  sucursales: Sucursal[],
  servicios: Servicio[],
  citas: Cita[],
) {
  const sucursal = sucursales.find((s) => s.id === colab.sucursal_id);
  const serviciosDelColab = servicios.filter((s) => (colab.serviciosIds || []).includes(s.id));
  const citasAsignadas = citas.filter((c) => c.profesional_id === colab.id && c.estado !== "cancelada");
  const esActivo = colab.activo !== false;
  return { sucursal, serviciosDelColab, citasAsignadas, esActivo };
}
