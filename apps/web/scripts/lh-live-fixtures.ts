import assert from "node:assert/strict";
import { closeSync, openSync, unlinkSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

export interface LiveFixturesHandle {
  populatedCookie: string;
  onboardingCookie: string;
  publicSlug: string;
  cleanup: () => Promise<void>;
}

const TABLES_CLEANUP_ORDER = ["citas", "clientes", "colaboradores", "profesionales", "servicios", "sucursales", "suscripciones", "negocios"] as const;

async function loginAndGetCookie(appOrigin: string, email: string, password: string): Promise<string> {
  const res = await fetch(`${appOrigin}/api/auth/login`, {
    method: "POST",
    headers: { Origin: appOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Live login failed for ${email}: HTTP ${res.status}`);
  const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]).filter(Boolean);
  assert.ok(cookies.length > 0, `No Set-Cookie returned for ${email}`);
  return cookies.join("; ");
}

function buildAppointmentRows(
  negocioId: string,
  sucursales: { id: string }[],
  servicios: { id: string }[],
  profesionales: { id: string; sucursal_id: string }[],
  clientes: { id: string }[],
) {
  const now = new Date();
  const isoDay = (offset: number) => new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const pastStatuses = ["completada", "completada", "cancelada", "no_asistio", "confirmada"] as const;
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < 120; i++) {
    const prof = profesionales[i % profesionales.length];
    const slotSlot = Math.floor(i / profesionales.length);
    const dayOffset = slotSlot < 4 ? 0 : slotSlot < 10 ? slotSlot - 3 : -(slotSlot - 8) * 5;
    const hour = 9 + (slotSlot % 4) * 2;
    const hora_inicio = `${String(hour).padStart(2, "0")}:00`;
    rows.push({
      negocio_id: negocioId,
      sucursal_id: prof.sucursal_id,
      profesional_id: prof.id,
      servicio_id: servicios[i % servicios.length].id,
      cliente_id: clientes[i % clientes.length].id,
      fecha: isoDay(dayOffset),
      hora_inicio,
      estado: dayOffset >= 0 ? "confirmada" : pastStatuses[i % pastStatuses.length],
    });
  }
  assert.ok(sucursales.length > 0);
  return rows;
}

export async function setupLiveFixtures(appOrigin: string): Promise<LiveFixturesHandle> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/rest\/v1\/?$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.ok(url && serviceKey, "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for live mode");
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const tag = `lh-bench-${Date.now()}`;
  const password = `${crypto.randomUUID()}Aa1!`;
  const lockPath = "/tmp/agendur-lh-live.lock";
  const lockFd = openSync(lockPath, "wx", 0o600);
  const userIds: string[] = [];
  const businessIds: string[] = [];
  let branchIds: string[] = [];
  let profIds: string[] = [];

  const cleanup = async () => {
    try {
      const errors: string[] = [];
      for (const table of TABLES_CLEANUP_ORDER) {
        if (table === "profesionales") {
          if (branchIds.length) {
            const { error } = await admin.from("profesionales").delete().in("sucursal_id", branchIds);
            if (error) errors.push(`${table}: ${error.message}`);
          }
          continue;
        }
        if (businessIds.length) {
          const { error } = await admin.from(table).delete().in(table === "negocios" ? "id" : "negocio_id", businessIds);
          if (error) errors.push(`${table}: ${error.message}`);
        }
      }
      for (const uid of userIds) {
        const { error } = await admin.auth.admin.deleteUser(uid);
        if (error && error.status !== 404) errors.push(`auth.user ${uid}: ${error.message}`);
      }
      if (businessIds.length) {
        for (const table of ["citas", "clientes", "sucursales", "servicios", "suscripciones"]) {
          const { count, error } = await admin.from(table).select("id", { count: "exact", head: true }).in("negocio_id", businessIds);
          if (error || count !== 0) errors.push(`Remaining ${table}: ${error?.message ?? count}`);
        }
      }
      if (profIds.length) {
        const { count, error } = await admin.from("profesionales").select("id", { count: "exact", head: true }).in("id", profIds);
        if (error || count !== 0) errors.push(`Remaining profesionales: ${error?.message ?? count}`);
      }
      const tagged = await admin.from("negocios").select("id", { count: "exact", head: true }).like("slug", `${tag}%`);
      if (tagged.error || tagged.count !== 0) errors.push(`Remaining tag: ${tagged.error?.message ?? tagged.count}`);
      assert.equal(errors.length, 0, errors.join("\n"));
      process.stdout.write(`Verified zero fixtures remaining for ${tag}\n`);
    } finally {
      closeSync(lockFd);
      unlinkSync(lockPath);
    }
  };

  try {
    const [popAuth, onbAuth] = await Promise.all([
      admin.auth.admin.createUser({ email: `${tag}-owner@example.com`, password, email_confirm: true }),
      admin.auth.admin.createUser({ email: `${tag}-onb@example.com`, password, email_confirm: true }),
    ]);
    assert.ifError(popAuth.error);
    assert.ifError(onbAuth.error);
    const popUser = popAuth.data.user!;
    const onbUser = onbAuth.data.user!;
    userIds.push(popUser.id, onbUser.id);

    const { data: bizRows, error: bizErr } = await admin.from("negocios").insert([
      { owner_id: popUser.id, nombre_comercial: "Barbería Demo LH", slug: tag, giro_comercial: "Barbería", ciudad: "CDMX", sucursales_estimadas: "2–3", zona_horaria: "America/Mexico_City", telefono_cliente_requerido: true, email_cliente_requerido: true },
      { owner_id: onbUser.id, nombre_comercial: "Negocio Onboarding LH", slug: `${tag}-onb`, giro_comercial: "Barbería", ciudad: "CDMX", sucursales_estimadas: "1", zona_horaria: "America/Mexico_City", telefono_cliente_requerido: true, email_cliente_requerido: true },
    ]).select("id, owner_id");
    assert.ifError(bizErr);
    const popBizId = bizRows!.find((b) => b.owner_id === popUser.id)!.id;
    const onbBizId = bizRows!.find((b) => b.owner_id === onbUser.id)!.id;
    businessIds.push(popBizId, onbBizId);

    const futureIso = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const [perfRes, consRes, subRes, servicesRes, clientsRes] = await Promise.all([
      admin.from("perfiles_usuario").insert([{ usuario_id: popUser.id, nombres: "Laura", apellidos: "Gómez", telefono: "+525512345678" }, { usuario_id: onbUser.id, nombres: "Diego", apellidos: "Pérez", telefono: "+525512345679" }]),
      admin.from("consentimientos_usuario").insert([{ usuario_id: popUser.id, documento: "terminos_servicio", version: "fixture-v1" }, { usuario_id: popUser.id, documento: "aviso_privacidad", version: "fixture-v1" }, { usuario_id: onbUser.id, documento: "terminos_servicio", version: "fixture-v1" }, { usuario_id: onbUser.id, documento: "aviso_privacidad", version: "fixture-v1" }]),
      admin.from("suscripciones").insert([{ negocio_id: popBizId, plan_nombre: "pro", estado: "active", intervalo: "mensual", limite_sucursales: 10, limite_profesionales: 20, trial_ends_at: null, current_period_end: futureIso }, { negocio_id: onbBizId, plan_nombre: "starter", estado: "trialing", intervalo: "mensual", limite_sucursales: 1, limite_profesionales: 3, trial_ends_at: futureIso, current_period_end: futureIso }]),
      admin.from("servicios").insert([0, 1, 2, 3, 4].map((i) => ({ negocio_id: popBizId, nombre: `Servicio ${i + 1}`, duracion_minutos: 30, buffer_minutos: 10, precio: 250 + i * 50, activo: true }))).select("id"),
      admin.from("clientes").insert([0, 1, 2, 3, 4, 5].map((i) => ({ negocio_id: popBizId, nombre: `Cliente ${i + 1}`, apellido: "Demo", email: `${tag}-c${i}@example.com`, telefono: `+52551111220${i}` }))).select("id"),
    ]);
    assert.ifError(perfRes.error);
    assert.ifError(consRes.error);
    assert.ifError(subRes.error);
    assert.ifError(servicesRes.error);
    assert.ifError(clientsRes.error);

    const branchesRes = await admin.from("sucursales").insert([0, 1].map((i) => ({ negocio_id: popBizId, nombre: i === 0 ? "Sucursal Centro" : "Sucursal Norte", es_matriz: i === 0, activa: true, direccion: "Av. Reforma 100", ciudad: "CDMX", estado_provincia: "CDMX", codigo_postal: "06600", telefono: "+525512345678", zona_horaria: "America/Mexico_City" }))).select("id");
    assert.ifError(branchesRes.error);
    const branches = branchesRes.data!;
    branchIds = branches.map((b) => b.id);

    const hsRes = await admin.from("horarios_sucursal").insert(branches.flatMap((b) => Array.from({ length: 7 }, (_, d) => ({ sucursal_id: b.id, dia_semana: d, hora_apertura: "09:00", hora_cierre: "19:00", es_laborable: true }))));
    assert.ifError(hsRes.error);

    const profRes = await admin.from("profesionales").insert([0, 1, 2, 3].map((i) => ({ sucursal_id: branches[i % 2].id, nombre: ["Carlos", "Sofía", "Mateo", "Valentina"][i], apellido: "Ruiz", email: `${tag}-p${i}@example.com`, activo: true }))).select("id, sucursal_id");
    assert.ifError(profRes.error);
    const profs = profRes.data!;
    profIds = profs.map((p) => p.id);

    const [psRes, citasRes] = await Promise.all([
      admin.from("profesional_servicios").insert(profs.flatMap((p) => servicesRes.data!.map((s) => ({ profesional_id: p.id, servicio_id: s.id })))),
      admin.from("citas").insert(buildAppointmentRows(popBizId, branches, servicesRes.data!, profs, clientsRes.data!)),
    ]);
    assert.ifError(psRes.error);
    assert.ifError(citasRes.error);

    const [populatedCookie, onboardingCookie] = await Promise.all([
      loginAndGetCookie(appOrigin, `${tag}-owner@example.com`, password),
      loginAndGetCookie(appOrigin, `${tag}-onb@example.com`, password),
    ]);
    return { populatedCookie, onboardingCookie, publicSlug: tag, cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
}
