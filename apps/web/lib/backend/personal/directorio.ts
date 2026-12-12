import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { NegocioAccess } from "@/lib/auth/negocio-access";

const AUTH_LOOKUP_CONCURRENCY = 5;

export const USER_NOT_ELIGIBLE_MESSAGE =
  "No fue posible vincular la cuenta indicada. Verifica que el colaborador ya tenga una cuenta activa en Agendur.";

export function cleanText(value: unknown, max: number): string {
  return typeof value === "string" && value.trim().length <= max
    ? value.trim()
    : "";
}

export function cleanEmail(value: unknown): string {
  const email = cleanText(value, 254).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

export async function findAuthUserByEmail(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
): Promise<User | null> {
  if (typeof (admin as { rpc?: unknown }).rpc === "function") {
    const { data, error } = await admin.rpc("lookup_auth_user_by_email", { p_email: email });
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data;
      return row ? ({ id: row.id, email: row.email } as User) : null;
    }
    if (error.code !== "PGRST202") throw error;
  }

  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) throw error;
  return (
    data.users.find((user) => user.email?.trim().toLowerCase() === email) ?? null
  );
}

export async function findEligibleAuthUserByEmail(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
): Promise<User | null> {
  const authUser = await findAuthUserByEmail(admin, email);
  if (!authUser) return null;

  const { data: profile, error } = await admin
    .from("perfiles_usuario")
    .select("usuario_id")
    .eq("usuario_id", authUser.id)
    .maybeSingle();

  if (error) throw error;
  return profile ? authUser : null;
}

export async function allowedBranchIds(
  admin: ReturnType<typeof createAdminClient>,
  access: NegocioAccess,
): Promise<string[]> {
  let query = admin
    .from("sucursales")
    .select("id")
    .eq("negocio_id", access.negocioId);
  if (access.sucursalId) query = query.eq("id", access.sucursalId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((branch) => branch.id);
}

export async function branchBelongsToBusiness(
  admin: ReturnType<typeof createAdminClient>,
  negocioId: string,
  sucursalId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("sucursales")
    .select("id")
    .eq("id", sucursalId)
    .eq("negocio_id", negocioId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function fetchCollaboratorEmails(
  admin: ReturnType<typeof createAdminClient>,
  userIds: string[],
  fallbackEmails: Map<string, string>,
): Promise<Map<string, string>> {
  const emails = new Map<string, string>(fallbackEmails);
  const uniqueIds = [...new Set(userIds)].filter((id) => !emails.has(id));
  if (uniqueIds.length === 0) return emails;

  if (typeof (admin as { rpc?: unknown }).rpc === "function") {
    const { data, error } = await admin.rpc("lookup_auth_users_by_ids", { p_ids: uniqueIds });
    if (!error && Array.isArray(data)) {
      for (const row of data) {
        if (row?.id && row?.email) emails.set(row.id, row.email);
      }
      return emails;
    }
    if (error && error.code !== "PGRST202") return emails;
  }

  for (let i = 0; i < uniqueIds.length; i += AUTH_LOOKUP_CONCURRENCY) {
    const batch = uniqueIds.slice(i, i + AUTH_LOOKUP_CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map((id) => admin.auth.admin.getUserById(id)),
    );
    results.forEach((result, idx) => {
      if (result.status !== "fulfilled") return;
      const { data, error } = result.value;
      if (!error && data?.user?.email) {
        emails.set(batch[idx], data.user.email);
      }
    });
  }
  return emails;
}

export async function consultarPersonal(access: NegocioAccess) {
  const admin = createAdminClient();
  let collaboratorsQuery = admin
    .from("colaboradores")
    .select("id, usuario_id, rol, sucursal_id, activo")
    .eq("negocio_id", access.negocioId);
  if (access.sucursalId) collaboratorsQuery = collaboratorsQuery.eq("sucursal_id", access.sucursalId);

  const [branchIds, collaboratorsRes] = await Promise.all([
    allowedBranchIds(admin, access),
    collaboratorsQuery.order("created_at", { ascending: true }),
  ]);
  if (collaboratorsRes.error) throw collaboratorsRes.error;
  const collaborators = collaboratorsRes.data ?? [];
  const collaboratorUserIds = collaborators.map((item) => item.usuario_id);

  const [professionalsRes, profilesRes, emailByUser] = await Promise.all([
    branchIds.length
      ? admin
          .from("profesionales")
          .select("id, usuario_id, sucursal_id, nombre, apellido, cargo, email, telefono, activo, pausado_por_plan")
          .in("sucursal_id", branchIds)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    collaboratorUserIds.length
      ? admin
          .from("perfiles_usuario")
          .select("usuario_id, nombres, apellidos, telefono")
          .in("usuario_id", collaboratorUserIds)
      : Promise.resolve({ data: [], error: null }),
    fetchCollaboratorEmails(admin, collaboratorUserIds, new Map()),
  ]);
  if (professionalsRes.error) throw professionalsRes.error;
  if (profilesRes.error) throw profilesRes.error;

  const professionals = professionalsRes.data ?? [];
  for (const prof of professionals) {
    if (prof.usuario_id && prof.email && !emailByUser.has(prof.usuario_id)) {
      emailByUser.set(prof.usuario_id, prof.email);
    }
  }
  const profileByUser = new Map((profilesRes.data ?? []).map((p) => [p.usuario_id, p]));

  const professionalIds = professionals.map((item) => item.id);
  const [schedules, assignmentsResult] = professionalIds.length
    ? await Promise.all([
        admin.from("horarios_profesional").select("profesional_id, dia_semana, hora_inicio, hora_fin").in("profesional_id", professionalIds),
        admin.from("profesional_servicios").select("profesional_id, servicio_id").in("profesional_id", professionalIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];

  if (schedules.error) throw schedules.error;
  if (assignmentsResult.error) throw assignmentsResult.error;

  const serviceIdsByProfessional = new Map<string, string[]>();
  for (const assignment of assignmentsResult.data ?? []) {
    const ids = serviceIdsByProfessional.get(assignment.profesional_id) ?? [];
    ids.push(assignment.servicio_id);
    serviceIdsByProfessional.set(assignment.profesional_id, ids);
  }
  const schedulesByProfessional = new Map<
    string,
    Array<{ profesional_id: string; dia_semana: number; hora_inicio: string; hora_fin: string }>
  >();
  for (const horario of schedules.data ?? []) {
    const list = schedulesByProfessional.get(horario.profesional_id) ?? [];
    list.push(horario);
    schedulesByProfessional.set(horario.profesional_id, list);
  }

  const personal = [
    ...collaborators.map((item) => {
      const profile = profileByUser.get(item.usuario_id);
      return {
        id: item.id, kind: "collaborator" as const, usuarioId: item.usuario_id,
        nombre: profile?.nombres ?? "", apellido: profile?.apellidos ?? "",
        email: emailByUser.get(item.usuario_id) ?? "", telefono: profile?.telefono ?? null,
        rol: item.rol as "manager" | "receptionist", sucursalId: item.sucursal_id,
        activo: item.activo, servicioIds: [],
      };
    }),
    ...professionals.map((item) => ({
      id: item.id, kind: "professional" as const, usuarioId: item.usuario_id,
      nombre: item.nombre, apellido: item.apellido, email: item.email ?? "",
      telefono: item.telefono, rol: (item.cargo ?? "professional"), sucursalId: item.sucursal_id,
      activo: item.activo, pausadoPorPlan: item.pausado_por_plan, servicioIds: serviceIdsByProfessional.get(item.id) ?? [],
      horarios: schedulesByProfessional.get(item.id) ?? [],
    })),
  ];

  return { personal };
}

export const getCachedPersonal = cache(consultarPersonal);
