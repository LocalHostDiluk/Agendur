/** Opt-in integration check: bun --env-file=.env.local scripts/verify-wave3-remote.ts */
import assert from "node:assert/strict";
import { closeSync, openSync, unlinkSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const project = process.env.WAVE3_REMOTE_PROJECT?.trim() || "";
assert.ok(project, "Set WAVE3_REMOTE_PROJECT to authorize remote fixtures");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/rest\/v1\/?$/, "");
assert.ok(url, "Set NEXT_PUBLIC_SUPABASE_URL to run remote fixtures");
assert.equal(new URL(url).hostname, `${project}.supabase.co`);
const origin = process.env.WAVE3_APP_ORIGIN ?? "http://localhost:3000";
const admin = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const tag = `wave3-check-${Date.now()}`;
const password = `${crypto.randomUUID()}Aa1!`;
const users: { id: string; email: string; cookie: string; client: typeof admin }[] = [];
const businessIds: string[] = [];
const uploaded: { bucket: string; path: string }[] = [];
const fixtureIds = new Map<string, Set<string>>();
let assertions = 0;

function ok(value: unknown, message: string) { assert.ok(value, message); assertions++; }
function track(table: string, rows: { id?: string }[]) {
  const ids = fixtureIds.get(table) ?? new Set<string>();
  for (const row of rows) if (row.id) ids.add(row.id);
  if (ids.size) fixtureIds.set(table, ids);
}
async function insert(table: string, rows: Record<string, unknown> | Record<string, unknown>[]) {
  const { data, error } = await admin.from(table).insert(rows).select();
  assert.ifError(error);
  assert.ok(data?.length, `Insert ${table}`);
  track(table, data!);
  return data!;
}
async function api(index: number | null, path: string, status: number, method = "GET", body?: unknown) {
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: { Origin: origin, "Content-Type": "application/json", ...(index === null ? {} : { Cookie: users[index].cookie }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json();
  assert.equal(response.status, status, `${method} ${path}: ${payload.code ?? payload.error ?? response.status}`);
  if (index !== null && response.headers.getSetCookie().length) {
    const current = new Map(users[index].cookie.split("; ").filter(Boolean).map(pair => [pair.split("=")[0], pair]));
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0];
      current.set(pair.split("=")[0], pair);
    }
    users[index].cookie = [...current.values()].join("; ");
  }
  assertions++;
  return payload;
}

// ponytail: this lock serializes runs on one host; use a DB advisory lock for multiple runners.
const lockPath = `/tmp/citasync-wave3-${project}.lock`;
const lock = openSync(lockPath, "wx", 0o600);
try {
  for (const role of ["owner", "manager", "receptionist", "professional", "outsider"]) {
    const email = `${tag}-${role}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.ifError(error);
    assert.ok(data.user);
    // Track before subsequent calls so finally also cleans up failed logins.
    const client = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
    users.push({ id: data.user.id, email, cookie: "", client });
    const login = await fetch(`${origin}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    assert.equal(login.status, 200, `Login ${role}`);
    users.at(-1)!.cookie = login.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
    const auth = await client.auth.signInWithPassword({ email, password });
    assert.ifError(auth.error);
  }
  const [business] = await insert("negocios", { owner_id: users[0].id, nombre_comercial: tag, slug: tag, giro_comercial: "Prueba", ciudad: "Monterrey", sucursales_estimadas: "2–3", telefono_cliente_requerido: false, email_cliente_requerido: true });
  businessIds.push(business.id);
  await insert("perfiles_usuario", { usuario_id: users[0].id, nombres: "Fixture", apellidos: "Owner", telefono: "+521234567890" });
  await insert("consentimientos_usuario", [{ usuario_id: users[0].id, documento: "terminos_servicio", version: "fixture-v1" }, { usuario_id: users[0].id, documento: "aviso_privacidad", version: "fixture-v1" }]);
  await api(0, "/api/auth/profile", 200, "PUT", { nombres: "Fixture", apellidos: "Owner", telefono: "+521234567890" });
  const [foreign] = await insert("negocios", { owner_id: users[4].id, nombre_comercial: `${tag}-other`, slug: `${tag}-other`, giro_comercial: "Prueba" });
  businessIds.push(foreign.id);
  const [ownerSecond] = await insert("negocios", { owner_id: users[0].id, nombre_comercial: `${tag}-owner-second`, slug: `${tag}-owner-second`, giro_comercial: "Prueba" });
  businessIds.push(ownerSecond.id);
  await insert("suscripciones", { negocio_id: business.id, limite_sucursales: 10, limite_profesionales: 20, trial_ends_at: new Date(Date.now() + 86400000).toISOString() });
  const branches = await insert("sucursales", [1, 2].map((n) => ({ negocio_id: business.id, nombre: `${tag}-${n}`, direccion: "Fixture", ciudad: "Fixture", estado_provincia: "Fixture", codigo_postal: "00000", telefono: "+521234567890" })));
  const [otherBranch] = await insert("sucursales", { negocio_id: foreign.id, nombre: tag, direccion: "Fixture", ciudad: "Fixture", estado_provincia: "Fixture", codigo_postal: "00000", telefono: "+521234567890" });
  const [service] = await insert("servicios", { negocio_id: business.id, nombre: tag, duracion_minutos: 30, precio: 100, buffer_minutos: 10 });
  const bookingDay = new Date();
  bookingDay.setUTCDate(bookingDay.getUTCDate() + 14);
  const bookingDate = bookingDay.toISOString().slice(0, 10);
  const weekday = bookingDay.getUTCDay();
  const branchSchedules = [
    { dia_semana: weekday, hora_apertura: "08:30", hora_cierre: "17:00" },
    { dia_semana: (weekday + 1) % 7, hora_apertura: "10:30", hora_cierre: "16:00" },
  ].sort((a, b) => a.dia_semana - b.dia_semana);
  const expectedInherited = branchSchedules.map(({ dia_semana, hora_apertura, hora_cierre }) => ({
    dia_semana, hora_inicio: `${hora_apertura}:00`, hora_fin: `${hora_cierre}:00`,
  }));
  for (const branch of branches) {
    await api(0, "/api/negocio/sucursales/horarios", 200, "PUT", { sucursalId: branch.id, horarios: branchSchedules });
    const stored = await api(0, `/api/negocio/sucursales/horarios?sucursalId=${branch.id}`, 200);
    assert.deepEqual(stored.horarios, branchSchedules.map(schedule => ({
      ...schedule, hora_apertura: `${schedule.hora_apertura}:00`, hora_cierre: `${schedule.hora_cierre}:00`,
    })), "Branch schedule round trip");
    assertions++;
  }
  const createdProfessional = await api(0, "/api/negocio/profesionales", 201, "POST", {
    sucursal_id: branches[0].id, nombre: tag, apellido: "Fixture", email: users[3].email,
    serviciosIds: [service.id],
  });
  track("profesionales", [createdProfessional.profesional]);
  assert.deepEqual(createdProfessional.profesional.horarios, expectedInherited, "Professional POST reports inherited branch schedule");
  assertions++;
  const inherited = await api(0, `/api/negocio/profesionales/horarios?profesionalId=${createdProfessional.profesional.id}`, 200);
  assert.deepEqual(inherited.horarios, expectedInherited, "New professional inherits exact branch hours without fallback");
  assertions++;
  // Linking an existing account is fixture preparation; the professional itself was created through the API.
  const linked = await admin.from("profesionales").update({ usuario_id: users[3].id }).eq("id", createdProfessional.profesional.id);
  assert.ifError(linked.error);
  const [otherProfessional] = await insert("profesionales", { sucursal_id: branches[1].id, nombre: tag, apellido: "Fixture", email: users[0].email, usuario_id: users[0].id });
  const professionals = [createdProfessional.profesional, otherProfessional];
  const [secondProfessional] = await insert("profesionales", { sucursal_id: branches[1].id, nombre: tag, apellido: "Multi-sede", usuario_id: users[3].id });
  await insert("profesional_servicios", { profesional_id: otherProfessional.id, servicio_id: service.id });
  const professionalSchedules = [
    { dia_semana: weekday, hora_inicio: "10:00", hora_fin: "16:00" },
    { dia_semana: (weekday + 1) % 7, hora_inicio: "11:00", hora_fin: "15:00" },
  ].sort((a, b) => a.dia_semana - b.dia_semana);
  await api(0, "/api/negocio/profesionales/horarios", 200, "PUT", {
    profesionalId: professionals[0].id, horarios: professionalSchedules,
  });
  const modified = await api(0, `/api/negocio/profesionales/horarios?profesionalId=${professionals[0].id}`, 200);
  assert.deepEqual(modified.horarios, professionalSchedules.map(schedule => ({
    ...schedule, hora_inicio: `${schedule.hora_inicio}:00`, hora_fin: `${schedule.hora_fin}:00`,
  })), "Professional schedule update round trip");
  assertions++;
  const availabilityPath = `/api/cliente/disponibilidad?sucursalId=${branches[0].id}&servicioId=${service.id}&profesionalId=${professionals[0].id}&fecha=${bookingDate}`;
  const availability = await api(null, availabilityPath, 200);
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  ok(Array.isArray(availability.horarios) && availability.horarios.length > 0, "Real availability offers slots");
  ok(availability.horarios.every((time: string) => toMinutes(time) >= 600 && toMinutes(time) + 40 <= 960), "Weekly availability respects saved professional hours and buffer");
  const selectedSlot: string = availability.horarios[0];
  const specialProfessional = await api(0, "/api/negocio/horarios-especiales", 200, "PUT", {
    tipo: "profesional", recursoId: professionals[0].id, fecha: bookingDate,
    cerrado: false, motivo: "wave3 remote check",
    bloques: [{ inicio: "10:00", fin: "12:00" }, { inicio: "14:00", fin: "16:00" }],
  });
  ok(specialProfessional.excepciones?.length === 2, "Special schedule stores multiple professional blocks");
  const specialBranch = await api(0, "/api/negocio/horarios-especiales", 200, "PUT", {
    tipo: "sucursal", recursoId: branches[1].id, fecha: bookingDate,
    cerrado: true, motivo: "wave3 remote close", bloques: [],
  });
  ok(specialBranch.excepciones?.length === 1 && specialBranch.excepciones[0].cerrado, "Special schedule stores a full branch closure");
  const closedAvailability = await api(null, `/api/cliente/disponibilidad?sucursalId=${branches[1].id}&servicioId=${service.id}&profesionalId=${professionals[1].id}&fecha=${bookingDate}`, 200);
  ok(closedAvailability.horarios.length === 0, "Full branch closure removes all availability");
  const listedSpecial = await api(0, `/api/negocio/horarios-especiales?tipo=profesional&recursoId=${professionals[0].id}`, 200);
  ok(listedSpecial.excepciones?.length === 2, "Special schedules can be listed");
  const specialAvailability = await api(null, availabilityPath, 200);
  ok(specialAvailability.horarios.every((time: string) => (toMinutes(time) >= 600 && toMinutes(time) + 40 <= 720) || (toMinutes(time) >= 840 && toMinutes(time) + 40 <= 960)), "Special availability respects both blocks");
  ok(specialAvailability.horarios.includes(selectedSlot), "Selected real slot remains available in special schedule");
  await api(0, `/api/negocio/horarios-especiales?tipo=sucursal&recursoId=${branches[1].id}&fecha=${bookingDate}`, 200, "DELETE");
  const bookingBody = {
    sucursalId: branches[0].id,
    servicioId: service.id,
    profesionalId: professionals[0].id,
    clienteNombre: "Reserva",
    clienteApellido: "Remota",
    clientePhone: null,
    clienteEmail: `${tag}-booking@example.com`,
    fecha: bookingDate,
    hora: selectedSlot,
    aceptaPrivacidad: true,
  };
  const book = () => fetch(`${origin}/api/cliente/reservas`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(bookingBody),
  });
  const concurrent = await Promise.all([book(), book()]);
  const concurrentPayloads = await Promise.all(concurrent.map((response) => response.json()));
  ok(concurrent.map((response) => response.status).sort().join(",") === "201,409", "Concurrent booking returns one 201 and one 409");
  ok(concurrentPayloads.some((payload) => payload.code === "SLOT_UNAVAILABLE"), "Concurrent conflict uses SLOT_UNAVAILABLE");
  const bookedClients = await admin.from("clientes").select("id").eq("negocio_id", business.id).eq("email_normalizado", `${tag}-booking@example.com`);
  assert.ifError(bookedClients.error);
  track("clientes", bookedClients.data ?? []);
  ok(bookedClients.data?.length === 1, "Concurrent booking reuses one customer");
  const bookedAppointments = await admin.from("citas").select("id, cliente_id, duracion_minutos_snapshot, precio_servicio_snapshot, buffer_minutos_snapshot, hora_inicio, hora_fin_servicio, hora_fin_buffer").eq("negocio_id", business.id).eq("fecha", bookingDate);
  assert.ifError(bookedAppointments.error);
  track("citas", bookedAppointments.data ?? []);
  ok(bookedAppointments.data?.length === 1, "Concurrent booking creates one appointment");
  ok(bookedAppointments.data?.[0].cliente_id === bookedClients.data?.[0].id, "Appointment links the resolved customer");
  const booked = bookedAppointments.data![0];
  ok(booked.duracion_minutos_snapshot === 30 && booked.precio_servicio_snapshot === 100 && booked.buffer_minutos_snapshot === 10 && toMinutes(booked.hora_inicio) === toMinutes(selectedSlot) && toMinutes(booked.hora_fin_servicio) === toMinutes(selectedSlot) + 30 && toMinutes(booked.hora_fin_buffer) === toMinutes(selectedSlot) + 40, "Booking stores immutable snapshots and both interval ends");
  const afterBooking = await api(null, availabilityPath, 200);
  ok(!afterBooking.horarios.includes(selectedSlot) && afterBooking.horarios.every((time: string) => toMinutes(time) >= toMinutes(selectedSlot) + 40 || toMinutes(time) + 40 <= toMinutes(selectedSlot)), "Availability excludes the service and its buffer");
  const identified = await admin.from("clientes").update({ telefono: "+12025550101" }).eq("id", bookedClients.data![0].id);
  assert.ifError(identified.error);
  const conflictingIdentity = await fetch(`${origin}/api/cliente/reservas`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ ...bookingBody, hora: "14:00", clientePhone: "+12025550102" }),
  });
  const conflictingPayload = await conflictingIdentity.json();
  ok(conflictingIdentity.status === 400 && conflictingPayload.code === "INVALID_BOOKING_DATA", "Conflicting customer identity is rejected");
  const bookedAppointmentCleanup = await admin.from("citas").delete().eq("id", bookedAppointments.data![0].id);
  assert.ifError(bookedAppointmentCleanup.error);
  const bookedClientCleanup = await admin.from("clientes").delete().eq("id", bookedClients.data![0].id);
  assert.ifError(bookedClientCleanup.error);

  await api(0, "/api/negocio/personal", 201, "POST", { email: users[1].email, rol: "manager" });
  const staff = await api(0, "/api/negocio/personal", 201, "POST", { email: users[2].email, rol: "receptionist", sucursalId: branches[0].id });
  await api(0, "/api/negocio/personal", 400, "POST", { email: users[2].email, rol: "receptionist", sucursalId: otherBranch.id });
  await api(0, "/api/negocio/personal", 409, "POST", { email: `${tag}-missing@example.com`, rol: "manager" });
  await api(1, "/api/negocio/personal", 403, "POST", { email: users[4].email, rol: "manager" });
  await api(0, "/api/negocio/personal", 200, "PATCH", { id: staff.personal.id, kind: "collaborator", activo: false });
  await api(2, "/api/negocio/citas", 403);
  await api(0, "/api/negocio/personal", 200, "PATCH", { id: staff.personal.id, kind: "collaborator", activo: true });
  const clients = await insert("clientes", branches.map((_, n) => ({ negocio_id: business.id, nombre: tag, apellido: "Fixture", email: `${tag}-client${n}@example.com` })));
  const fixtureDay = new Date(bookingDay);
  fixtureDay.setUTCDate(fixtureDay.getUTCDate() + 7);
  const fixtureDate = fixtureDay.toISOString().slice(0, 10);
  const appointments = await insert("citas", branches.map((branch, n) => ({ negocio_id: business.id, sucursal_id: branch.id, profesional_id: professionals[n].id, servicio_id: service.id, cliente_id: clients[n].id, fecha: fixtureDate, hora_inicio: "10:00" })));
  await insert("citas", { negocio_id: business.id, sucursal_id: branches[1].id, profesional_id: secondProfessional.id, servicio_id: service.id, cliente_id: clients[1].id, fecha: fixtureDate, hora_inicio: "10:00" });

  for (const [index, role, count] of [[0, "owner", 3], [1, "manager", 3], [2, "receptionist", 1], [3, "professional", 2]] as const) {
    const me = await api(index, "/api/auth/me", 200);
    ok(me.access?.role === role, `Resolved ${role}`);
    const own = await api(index, "/api/negocio/citas", 200);
    ok(own.citas.length === count, `API appointment scope ${role}`);
    const rls = await users[index].client.from("citas").select("id").eq("negocio_id", business.id);
    assert.ifError(rls.error);
    ok(rls.data?.length === count, `RLS appointment scope ${role}`);
    const cross = await users[index].client.from("sucursales").select("id").eq("id", otherBranch.id);
    assert.ifError(cross.error);
    ok(cross.data?.length === 0, `Cross-business denied ${role}`);
  }
  await api(0, "/api/negocio/configuracion", 200);
  await api(0, "/api/negocio/suscripcion", 200);
  for (const index of [1, 2, 3]) {
    await api(index, "/api/negocio/configuracion", 403);
    await api(index, "/api/negocio/suscripcion", 403);
  }
  await api(2, `/api/negocio/citas?sucursalId=${branches[1].id}`, 403);
  await api(2, "/api/negocio/citas", 404, "PATCH", { citaId: appointments[1].id, nuevoEstado: "cancelada" });
  await api(3, "/api/negocio/citas", 403, "PATCH", { citaId: appointments[0].id, nuevoEstado: "cancelada" });
  await api(2, "/api/negocio/citas", 200, "PATCH", { citaId: appointments[0].id, nuevoEstado: "completada" });
  const receptionClients = await users[2].client.from("clientes").select("id").eq("negocio_id", business.id);
  assert.ifError(receptionClients.error);
  ok(receptionClients.data?.length === 1, "Receptionist client scope");
  const anonymous = await anon.from("citas").select("id");
  ok(Boolean(anonymous.error), "Anonymous direct reads denied");
  const anonymousWrite = await anon.from("clientes").insert({ negocio_id: business.id, nombre: tag, email: `${tag}@example.com` });
  ok(Boolean(anonymousWrite.error), "Anonymous writes denied");
  const escalation = await users[1].client.from("profesionales").update({ usuario_id: users[1].id }).eq("id", professionals[0].id);
  ok(Boolean(escalation.error), "Manager cannot reassign account identity");
  await api(1, "/api/auth/business", 403, "POST", { negocioId: foreign.id });
  const [secondBusiness] = await insert("negocios", { owner_id: users[1].id, nombre_comercial: `${tag}-manager-owned`, slug: `${tag}-manager-owned`, giro_comercial: "Prueba" });
  businessIds.push(secondBusiness.id);
  const multiple = await api(1, "/api/auth/me", 200);
  ok(multiple.availableBusinesses.length === 2, "Own business and employer both selectable");
  await api(1, "/api/auth/business", 200, "POST", { negocioId: business.id });
  const selected = await api(1, "/api/auth/me", 200);
  ok(selected.access.role === "manager", "Selected employer uses fresh manager role");

  const image = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jrZkAAAAASUVORK5CYII=", "base64"));
  const avatarPath = `${branches[0].id}/${tag}.png`;
  uploaded.push({ bucket: "avatars-profesionales", path: avatarPath });
  const avatar = await users[1].client.storage.from("avatars-profesionales").upload(avatarPath, image, { contentType: "image/png" });
  assert.ifError(avatar.error);
  ok(Boolean(avatar.data), "Manager avatar upload allowed");
  const logoPath = `${business.id}/${tag}.png`;
  uploaded.push({ bucket: "logos-negocios", path: logoPath });
  const logo = await users[0].client.storage.from("logos-negocios").upload(logoPath, image, { contentType: "image/png" });
  assert.ifError(logo.error);
  ok(Boolean(logo.data), "Owner logo upload allowed");
  uploaded.push({ bucket: "logos-negocios", path: `${business.id}/${tag}-denied.png` });
  const deniedLogo = await users[1].client.storage.from("logos-negocios").upload(uploaded.at(-1)!.path, image, { contentType: "image/png" });
  ok(Boolean(deniedLogo.error), "Manager logo write denied");
  uploaded.push({ bucket: "avatars-profesionales", path: `${branches[0].id}/${tag}-denied.png` });
  const deniedAvatar = await users[2].client.storage.from("avatars-profesionales").upload(uploaded.at(-1)!.path, image, { contentType: "image/png" });
  ok(Boolean(deniedAvatar.error), "Receptionist avatar write denied");

  if (process.env.WAVE3_BROWSER === "1") {
    const { chromium } = await import("@playwright/test");
    const channel = process.env.PLAYWRIGHT_CHANNEL?.trim() || undefined;
    const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true });
    try {
      for (const index of [0, 1, 3]) {
        const context = await browser.newContext();
        await context.addCookies(users[index].cookie.split("; ").filter(Boolean).map(pair => ({
          name: pair.slice(0, pair.indexOf("=")), value: pair.slice(pair.indexOf("=") + 1), url: origin,
        })));
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.goto(`${origin}/personal`);
        if (index === 3) {
          await page.getByText("No tienes permiso para consultar el directorio del personal.").waitFor();
        } else {
          await page.locator("table tbody tr").first().waitFor();
          ok(await page.getByRole("button", { name: "Registrar Colaborador", exact: true }).count() === (index === 0 ? 1 : 0), "Browser staff administration follows role");
          if (index === 0) {
            await page.getByRole("button", { name: "Registrar Colaborador", exact: true }).click();
            await page.getByLabel("Rol en el Negocio", { exact: true }).selectOption("Administrador");
            ok(await page.getByRole("dialog", { name: "Registrar Colaborador" }).locator("form").isVisible(), "Browser staff form is usable");
            for (const width of [320, 768, 1024, 1440]) {
              await page.setViewportSize({ width, height: 900 });
              await page.screenshot({ path: `/tmp/citas-wave3-personal-${width}.png`, fullPage: true });
              const overflow = await page.evaluate(() => [...document.querySelectorAll("body *")]
                .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1; })
                .slice(0, 15).map(el => ({ tag: el.tagName, class: el.className })));
              if (overflow.length) process.stdout.write(`${JSON.stringify({ width, overflow })}\n`);
              ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `No horizontal overflow at ${width}px`);
            }
            await page.screenshot({ path: "/tmp/citas-wave3-personal.png", fullPage: true });
          }
        }
        ok(errors.length === 0, `Browser has no runtime errors for role ${index}`);
        await context.close();
      }
    } finally { await browser.close(); }
  }

  await api(null, `/api/cliente/catalogo?slug=${tag}`, 200);
  await api(0, "/api/auth/account", 400, "DELETE", { email: "wrong@example.com" });
  await api(0, "/api/auth/account", 200, "DELETE", { email: users[0].email });
  const kept = await admin.from("negocios").select("owner_id, desactivado_at").eq("id", business.id).single();
  assert.ifError(kept.error);
  ok(kept.data.owner_id === null && Boolean(kept.data.desactivado_at), "Business preserved after owner deletion");
  const secondKept = await admin.from("negocios").select("owner_id, desactivado_at").eq("id", ownerSecond.id).single();
  assert.ifError(secondKept.error);
  ok(secondKept.data.owner_id === null && Boolean(secondKept.data.desactivado_at), "All owner businesses preserved, not just the selected one");
  const history = await admin.from("citas").select("id").eq("negocio_id", business.id);
  assert.ifError(history.error);
  ok(history.data?.length === 3, "Appointment history retained");
  const scrubbed = await admin.from("profesionales").select("usuario_id, nombre, apellido, email, activo").eq("id", professionals[1].id).single();
  assert.ifError(scrubbed.error);
  ok(scrubbed.data.usuario_id === null && scrubbed.data.email === null && scrubbed.data.apellido === "Anonimizado" && !scrubbed.data.activo, "Owner professional PII anonymized");
  const retainedLogo = await admin.storage.from("logos-negocios").download(logoPath);
  assert.ifError(retainedLogo.error);
  ok(Boolean(retainedLogo.data), "Owner file preserved after account deletion");
  const retainedSubscription = await admin.from("suscripciones").select("id").eq("negocio_id", business.id);
  assert.ifError(retainedSubscription.error);
  ok(retainedSubscription.data?.length === 1, "Billing history retained");
  await api(null, `/api/cliente/catalogo?slug=${tag}`, 404);
  await api(1, "/api/negocio/citas", 403);
  const stale = await users[1].client.from("citas").select("id").eq("negocio_id", business.id);
  assert.ifError(stale.error);
  ok(stale.data?.length === 0, "Deactivated business denied to surviving member JWT");
  const formerOwner = await users[0].client.from("citas").select("id").eq("negocio_id", business.id);
  assert.ifError(formerOwner.error);
  ok(formerOwner.data?.length === 0, "Deleted owner JWT cannot read retained history");
} finally {
  try {
    const cleanupErrors: string[] = [];
    const branchIds = [...(fixtureIds.get("sucursales") ?? [])];
    // Discover API-created rows even if their HTTP response failed before IDs were tracked.
    const scopes: [string, string, string[]][] = [
      ...["citas", "clientes", "colaboradores", "servicios", "suscripciones", "sucursales"].map(table => [table, "negocio_id", businessIds] as [string, string, string[]]),
      ["profesionales", "sucursal_id", branchIds],
    ];
    for (const [table, column, ids] of scopes) {
      if (!ids.length) continue;
      const { data, error } = await admin.from(table).select("id").in(column, ids);
      if (error) cleanupErrors.push(`Discover ${table}: ${error.message}`);
      else track(table, data ?? []);
    }
    for (const { bucket, path } of uploaded) {
      const { error } = await admin.storage.from(bucket).remove([path]);
      if (error) cleanupErrors.push(`Storage ${bucket}: ${error.message}`);
    }
    // Delete restrictive FK dependents first; schedules/assignments cascade from their parents.
    for (const table of ["citas", "clientes", "colaboradores", "profesionales", "servicios", "sucursales", "suscripciones", "negocios"]) {
      const ids = [...(fixtureIds.get(table) ?? [])];
      if (!ids.length) continue;
      const { error } = await admin.from(table).delete().in("id", ids);
      if (error) cleanupErrors.push(`Delete ${table}: ${error.message}`);
    }
    for (const user of users) {
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error && error.status !== 404) cleanupErrors.push(`User ${user.id}: ${error.message}`);
    }
    const userIds = users.map(user => user.id);
    const professionalIds = [...(fixtureIds.get("profesionales") ?? [])];
    const remainingScopes: [string, string, string[]][] = [
      ...scopes,
      ["horarios_sucursal", "sucursal_id", branchIds],
      ["excepciones_horario_sucursal", "sucursal_id", branchIds],
      ["horarios_profesional", "profesional_id", professionalIds],
      ["excepciones_horario_profesional", "profesional_id", professionalIds],
      ["profesional_servicios", "profesional_id", professionalIds],
      ["perfiles_usuario", "usuario_id", userIds],
      ["consentimientos_usuario", "usuario_id", userIds],
      ...[...fixtureIds].map(([table, ids]) => [table, "id", [...ids]] as [string, string, string[]]),
    ];
    for (const [table, column, ids] of remainingScopes) {
      if (!ids.length) continue;
      const { count, error } = await admin.from(table).select(column, { count: "exact", head: true }).in(column, ids);
      if (error || count !== 0) cleanupErrors.push(`Remaining ${table}: ${error?.message ?? count}`);
    }
    const tagged = await admin.from("negocios").select("id", { count: "exact", head: true }).like("slug", `${tag}%`);
    if (tagged.error || tagged.count !== 0) cleanupErrors.push(`Remaining tag: ${tagged.error?.message ?? tagged.count}`);
    for (const user of users) {
      const { data, error } = await admin.auth.admin.getUserById(user.id);
      if (data.user || error?.status !== 404) cleanupErrors.push(`Remaining auth user ${user.id}: ${error?.message ?? "present"}`);
    }
    for (const { bucket, path } of uploaded) {
      const filename = path.slice(path.lastIndexOf("/") + 1);
      const { data, error } = await admin.storage.from(bucket).list(path.slice(0, path.lastIndexOf("/")), { search: filename });
      if (error || data?.some(file => file.name === filename)) cleanupErrors.push(`Remaining storage ${bucket}/${path}: ${error?.message ?? "present"}`);
    }
    assert.equal(cleanupErrors.length, 0, cleanupErrors.join("\n"));
    process.stdout.write(`Verified zero fixtures remaining for ${tag}\n`);
  } finally {
    closeSync(lock);
    unlinkSync(lockPath);
  }
}
process.stdout.write(`Wave3 remote: ${assertions} checks passed; cleanup verified\n`);
