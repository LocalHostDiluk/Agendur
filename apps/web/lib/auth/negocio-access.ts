import { cache } from "react";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cargarPermisosRevocados } from "./permisos-rol";

export type NegocioRole =
  | "owner"
  | "manager"
  | "receptionist"
  | "professional";

export type NegocioCapability =
  | "appointments:read"
  | "appointments:write"
  | "branches:read"
  | "branches:write"
  | "services:read"
  | "services:write"
  | "staff:read"
  | "staff:write"
  | "config:read"
  | "config:write"
  | "billing:read"
  | "billing:write";

export const ROLE_CAPABILITIES: Record<
  NegocioRole,
  readonly NegocioCapability[]
> = {
  owner: [
    "appointments:read",
    "appointments:write",
    "branches:read",
    "branches:write",
    "services:read",
    "services:write",
    "staff:read",
    "staff:write",
    "config:read",
    "config:write",
    "billing:read",
    "billing:write",
  ],
  manager: [
    "appointments:read",
    "appointments:write",
    "branches:read",
    "branches:write",
    "services:read",
    "services:write",
    "staff:read",
    "staff:write",
  ],
  receptionist: [
    "appointments:read",
    "appointments:write",
    "branches:read",
    "services:read",
    "staff:read",
    "staff:write",
  ],
  professional: [
    "appointments:read",
    "appointments:write",
    "branches:read",
    "services:read",
  ],
};

export interface NegocioAccess {
  user: { id: string; email?: string };
  negocioId: string;
  role: NegocioRole;
  sucursalId: string | null;
  profesionalId: string | null;
  profesionalIds?: string[];
  sucursalIds?: string[];
  availableBusinesses?: { id: string; nombre: string; role: NegocioRole }[];
  /** Permisos que el dueño retiró a este rol (negocios.permisos_revocados). */
  revokedCapabilities?: string[];
}

export class NegocioAccessError extends Error {
  constructor(
    public readonly status: 401 | 403 | 503,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function hasCapability(
  access: Pick<NegocioAccess, "role" | "revokedCapabilities">,
  capability: NegocioCapability,
): boolean {
  return ROLE_CAPABILITIES[access.role].includes(capability) && !access.revokedCapabilities?.includes(capability);
}

function mapCollaboratorRole(value: unknown): NegocioRole | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "manager" || normalized === "gerente") return "manager";
  if (
    normalized === "receptionist" ||
    normalized === "recepcionista"
  ) {
    return "receptionist";
  }
  return null;
}

type EmbeddedNegocio = { id: string; nombre_comercial: string; desactivado_at: string | null };
type EmbeddedSucursal = { id: string; negocio_id: string; negocio?: EmbeddedNegocio | EmbeddedNegocio[] | null };
type CollaboratorRow = { negocio_id: string; sucursal_id: string | null; rol: unknown; negocio?: EmbeddedNegocio | EmbeddedNegocio[] | null };
type ProfessionalRow = { id: string; sucursal_id: string; sucursal?: EmbeddedSucursal | EmbeddedSucursal[] | null };

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

async function resolveAccessLookups(
  admin: ReturnType<typeof createAdminClient>,
  collabRows: CollaboratorRow[],
  profRows: ProfessionalRow[],
) {
  const active = new Map<string, string>();
  const branchById = new Map<string, { id: string; negocio_id: string }>();
  const missingBranchIds = new Set<string>();
  const missingBusinessIds = new Set<string>();

  for (const c of collabRows) {
    const embNegocio = unwrapSingle(c.negocio);
    if (embNegocio === undefined) missingBusinessIds.add(c.negocio_id);
    else if (embNegocio && embNegocio.desactivado_at === null) active.set(embNegocio.id, embNegocio.nombre_comercial);
  }
  for (const p of profRows) {
    const embSucursal = unwrapSingle(p.sucursal);
    if (embSucursal === undefined) {
      missingBranchIds.add(p.sucursal_id);
      continue;
    }
    if (!embSucursal) continue;
    branchById.set(embSucursal.id, { id: embSucursal.id, negocio_id: embSucursal.negocio_id });
    const embNegocio = unwrapSingle(embSucursal.negocio);
    if (embNegocio === undefined) missingBusinessIds.add(embSucursal.negocio_id);
    else if (embNegocio && embNegocio.desactivado_at === null) active.set(embNegocio.id, embNegocio.nombre_comercial);
  }

  if (missingBranchIds.size > 0) {
    const branches = await admin.from("sucursales").select("id, negocio_id").in("id", [...missingBranchIds]);
    if (branches.error) throw new NegocioAccessError(503, "ACCESS_LOOKUP_FAILED", "No se pudo consultar las sucursales.");
    for (const s of branches.data ?? []) {
      branchById.set(s.id, s);
      missingBusinessIds.add(s.negocio_id);
    }
  }
  if (missingBusinessIds.size > 0) {
    const businesses = await admin.from("negocios").select("id, nombre_comercial").in("id", [...missingBusinessIds]).is("desactivado_at", null);
    if (businesses.error) throw new NegocioAccessError(503, "ACCESS_LOOKUP_FAILED", "No se pudo consultar los negocios.");
    for (const n of businesses.data ?? []) active.set(n.id, n.nombre_comercial);
  }
  return { active, branchById };
}

export async function listNegocioAccess(user: NegocioAccess["user"]): Promise<(NegocioAccess & { nombre: string })[]> {
  const admin = createAdminClient();
  const [owned, collaborators, professionals] = await Promise.all([
    admin.from("negocios").select("id, nombre_comercial")
      .eq("owner_id", user.id).is("desactivado_at", null)
      .order("created_at", { ascending: true }).order("id", { ascending: true }),
    admin.from("colaboradores").select("negocio_id, sucursal_id, rol, negocio:negocios(id, nombre_comercial, desactivado_at)")
      .eq("usuario_id", user.id).eq("activo", true).order("created_at", { ascending: true }),
    admin.from("profesionales").select("id, sucursal_id, sucursal:sucursales(id, negocio_id, negocio:negocios(id, nombre_comercial, desactivado_at))")
      .eq("usuario_id", user.id).eq("activo", true).order("created_at", { ascending: true }).order("id", { ascending: true }),
  ]);
  if (owned.error || collaborators.error || professionals.error) {
    throw new NegocioAccessError(503, "ACCESS_LOOKUP_FAILED", "No se pudo resolver el acceso al negocio.");
  }
  const collabRows = (collaborators.data ?? []) as CollaboratorRow[];
  const profRows = (professionals.data ?? []) as ProfessionalRow[];
  const { active, branchById } = await resolveAccessLookups(admin, collabRows, profRows);

  const accesses = new Map<string, NegocioAccess & { nombre: string }>();
  for (const n of owned.data ?? []) {
    accesses.set(n.id, { user, negocioId: n.id, nombre: n.nombre_comercial, role: "owner", sucursalId: null, profesionalId: null });
  }
  for (const c of collabRows) {
    const role = mapCollaboratorRole(c.rol);
    if (!active.has(c.negocio_id) || !role || (role === "receptionist" && !c.sucursal_id)) continue;
    if (!accesses.has(c.negocio_id)) accesses.set(c.negocio_id, {
      user, negocioId: c.negocio_id, nombre: active.get(c.negocio_id)!, role, sucursalId: c.sucursal_id, profesionalId: null,
    });
  }
  for (const p of profRows) {
    const branch = branchById.get(p.sucursal_id);
    if (!branch || !active.has(branch.negocio_id)) continue;
    const existing = accesses.get(branch.negocio_id);
    if (existing) {
      if (existing.role === "professional") {
        existing.profesionalIds!.push(p.id);
        if (!existing.sucursalIds!.includes(p.sucursal_id)) existing.sucursalIds!.push(p.sucursal_id);
      }
      continue;
    }
    accesses.set(branch.negocio_id, {
      user, negocioId: branch.negocio_id, nombre: active.get(branch.negocio_id)!, role: "professional",
      sucursalId: p.sucursal_id, profesionalId: p.id, sucursalIds: [p.sucursal_id], profesionalIds: [p.id],
    });
  }
  return [...accesses.values()];
}

export async function resolveNegocioAccess(): Promise<NegocioAccess> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new NegocioAccessError(401, "AUTH_REQUIRED", "No autorizado. Sesión requerida.");
  const accesses = await listNegocioAccess(user);
  let selected: string | undefined;
  try { selected = (await cookies()).get("agendur_business")?.value; } catch { /* Test without request context. */ }
  const access = (selected ? accesses.find(a => a.negocioId === selected) : undefined) ?? accesses[0];
  if (!access) throw new NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "Esta cuenta no tiene acceso activo al negocio.");
  const revokedCapabilities = access.role === "owner" ? [] : await cargarPermisosRevocados(access.negocioId, access.role).catch(() => {
    throw new NegocioAccessError(503, "ACCESS_LOOKUP_FAILED", "No se pudieron consultar los permisos del rol.");
  });
  return {
    ...access,
    revokedCapabilities,
    availableBusinesses: accesses.map(({ negocioId, nombre, role }) => ({
      id: negocioId,
      nombre,
      role,
    })),
  };
}

export const getCachedNegocioAccess = cache(resolveNegocioAccess);

export async function requireNegocioAccess(capability: NegocioCapability): Promise<NegocioAccess> {
  const access = await resolveNegocioAccess();
  if (!hasCapability(access, capability)) {
    throw new NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "No tienes permiso para realizar esta operación.");
  }
  return access;
}
