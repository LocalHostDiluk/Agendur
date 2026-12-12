import { formatDiaLargo, getSaludo } from "@/lib/utils/mi-dia";

interface DashboardMiDiaHeaderProps {
  nombre: string;
  negocioNombre: string;
  hoy: string | null;
  ahora: number | null;
  totalHoy: number;
  porAtender: number;
  completadas: number;
}

export function DashboardMiDiaHeader({ nombre, negocioNombre, hoy, ahora, totalHoy, porAtender, completadas }: DashboardMiDiaHeaderProps) {
  const stats = [
    { label: totalHoy === 1 ? "cita hoy" : "citas hoy", value: totalHoy },
    { label: "por atender", value: porAtender },
    { label: completadas === 1 ? "completada" : "completadas", value: completadas },
  ];
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm text-text-secondary first-letter:uppercase">
          {hoy ? formatDiaLargo(hoy) : "Tu día"}
          {negocioNombre && <span className="text-text-muted"> · {negocioNombre}</span>}
        </p>
        <h1 className="font-bricolage font-bold text-2xl sm:text-3xl text-text-primary text-balance">
          {getSaludo(ahora)}{nombre ? `, ${nombre}` : ""}
        </h1>
      </div>
      <dl className="flex gap-2">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse rounded-xl border border-border bg-surface px-4 py-2.5 min-w-[92px]">
            <dt className="text-[11px] text-text-muted">{s.label}</dt>
            <dd className="font-mono text-2xl font-bold tabular-nums text-text-primary leading-tight">{s.value}</dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
