import { createAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";
import type { ClienteBusquedaItem } from "@/lib/types";

const MAX_LIMIT = 20;
const DEFAULT_LIMIT = 8;

function sanitizeOrTerm(raw: string): string {
  return raw.replace(/[%_,()]/g, " ").trim().slice(0, 80);
}

/**
 * Busca clientes del negocio por nombre, apellido, teléfono o correo.
 * Aplica siempre aislamiento por `negocio_id`.
 */
export async function buscarClientesNegocio(
  access: NegocioAccess,
  rawQuery: string | null,
  rawLimit: string | null,
): Promise<ClienteBusquedaItem[]> {
  const parsedLimit = Number.parseInt(rawLimit || "", 10);
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(parsedLimit, MAX_LIMIT)
    : DEFAULT_LIMIT;

  const admin = createAdminClient();
  let query = admin
    .from("clientes")
    .select("id, nombre, apellido, telefono, email, bloqueado")
    .eq("negocio_id", access.negocioId);

  const term = sanitizeOrTerm(rawQuery || "");
  if (term) {
    const digits = term.replace(/\D/g, "");
    const filters = [
      `nombre.ilike.%${term}%`,
      `apellido.ilike.%${term}%`,
      `email_normalizado.ilike.%${term.toLowerCase()}%`,
      `telefono.ilike.%${term}%`,
    ];
    if (digits.length >= 3) {
      filters.push(`telefono_normalizado.ilike.%${digits}%`);
    }
    query = query.or(filters.join(","));
  }

  const { data, error } = await query.order("updated_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as ClienteBusquedaItem[];
}

/**
 * Consulta en lote la cantidad de citas no canceladas por cada cliente dentro del negocio.
 * Usa `.in("estado", ...)` por compatibilidad con el builder estándar y mocks de pruebas.
 */
export async function contarCitasPorCliente(
  negocioId: string,
  rows: Array<Record<string, unknown>>,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const clienteIds = Array.from(
    new Set(rows.map((r) => (typeof r.cliente_id === "string" ? r.cliente_id : "")).filter(Boolean)),
  );
  if (clienteIds.length === 0) return counts;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("citas")
    .select("cliente_id")
    .eq("negocio_id", negocioId)
    .in("cliente_id", clienteIds)
    .in("estado", ["pendiente_pago", "confirmada", "completada", "no_asistio"]);

  if (error || !Array.isArray(data)) return counts;

  for (const row of data as Array<{ cliente_id?: string | null }>) {
    if (row.cliente_id) {
      counts.set(row.cliente_id, (counts.get(row.cliente_id) ?? 0) + 1);
    }
  }
  return counts;
}
