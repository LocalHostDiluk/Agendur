const DIA_CORTO: Record<number, string> = { 0: "Dom", 1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb" };
/** Orden de la semana laboral mexicana: lunes primero, domingo al final. */
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

export const PRESETS_DIAS: Array<{ label: string; dias: number[] }> = [
  { label: "Lun–Vie", dias: [1, 2, 3, 4, 5] },
  { label: "Lun–Sáb", dias: [1, 2, 3, 4, 5, 6] },
  { label: "Toda la semana", dias: [1, 2, 3, 4, 5, 6, 0] },
];

/** Minutos entre dos horas "HH:MM"; 0 si el rango es inválido. */
export function minutosEntre(inicio: string, fin: string): number {
  const toMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  return Math.max(0, toMin(fin) - toMin(inicio));
}

export function formatHoras(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "Lun–Vie, Dom" agrupando días consecutivos en orden lunes→domingo. */
export function resumirDias(dias: number[]): string {
  const presentes = ORDEN.filter((d) => dias.includes(d));
  if (presentes.length === 0) return "Sin días";
  if (presentes.length === 7) return "Toda la semana";
  const grupos: number[][] = [];
  for (const d of presentes) {
    const ultimo = grupos.at(-1);
    if (ultimo && ORDEN.indexOf(d) === ORDEN.indexOf(ultimo.at(-1) as number) + 1) ultimo.push(d);
    else grupos.push([d]);
  }
  return grupos
    .map((g) => (g.length >= 3 ? `${DIA_CORTO[g[0]]}–${DIA_CORTO[g.at(-1) as number]}` : g.map((d) => DIA_CORTO[d]).join(", ")))
    .join(", ");
}

export function mismosDias(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((d) => b.includes(d));
}
