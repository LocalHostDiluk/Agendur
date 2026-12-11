"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import { buildReportQueryString } from "@/lib/utils/reportes-data";
import type { ReporteNegocioData, ReportesQueryParams } from "@/lib/types";

export function useReportesNegocio(params: ReportesQueryParams, enabled = true) {
  const qs = buildReportQueryString(params);
  return useQuery({
    enabled,
    queryKey: ["negocio", "reportes", params],
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) =>
      apiFetch<{ reporte: ReporteNegocioData }>(`/api/negocio/reportes?${qs}`, { signal }),
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export async function downloadReporteCsv(params: ReportesQueryParams): Promise<void> {
  const qs = buildReportQueryString(params);
  const res = await fetch(`/api/negocio/reportes/export?${qs}`, {
    method: "GET",
    credentials: "same-origin",
  });

  if (!res.ok) {
    let message = "No se pudo exportar el reporte en CSV.";
    try {
      const json = (await res.json()) as { error?: string };
      if (json?.error) message = json.error;
    } catch { /* respuesta no JSON */ }
    throw new Error(message);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] || `reporte-agendur-${params.rango}.csv`;

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
