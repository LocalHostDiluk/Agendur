export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[]
  | { [key: string]: unknown };

function collect(value: ClassValue, out: string[]) {
  if (!value || value === true) return;
  if (typeof value === "string" || typeof value === "number") out.push(String(value));
  else if (Array.isArray(value)) value.forEach((item) => collect(item, out));
  else for (const [key, enabled] of Object.entries(value)) if (enabled) out.push(key);
}

/** Une nombres de clase CSS filtrando valores falsy, arrays y diccionarios booleanos. */
export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];
  inputs.forEach((item) => collect(item, out));
  return out.join(" ");
}
