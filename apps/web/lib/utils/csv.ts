const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** Celda CSV segura: neutraliza fórmulas (CSV injection) y escapa comillas/separadores. */
export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((cells) => cells.map(escapeCsvCell).join(",")).join("\r\n");
}

/** Descarga en el navegador un CSV con BOM para que Excel respete los acentos. */
export function descargarCsv(nombreArchivo: string, rows: unknown[][]): void {
  const blob = new Blob(["﻿", toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  URL.revokeObjectURL(url);
}
