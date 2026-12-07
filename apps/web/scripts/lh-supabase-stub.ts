type Row = Record<string, unknown>;
type UserSeed = { id: string; email: string; token: string };

const POPULATED_ID = "11111111-1111-4111-8111-111111111111";
const ONBOARDING_ID = "33333333-3333-4333-8333-333333333333";
const POP_NEGOCIO = "22222222-2222-4222-8222-222222222222";
const ONB_NEGOCIO = "44444444-4444-4444-8444-444444444444";

function makeFakeJwt(sub: string, email: string): string {
  const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 86_400;
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, email, aud: "authenticated", role: "authenticated", exp })}.lh-sig`;
}

const USERS: UserSeed[] = [
  { id: POPULATED_ID, email: "owner-populated@lh.local", token: makeFakeJwt(POPULATED_ID, "owner-populated@lh.local") },
  { id: ONBOARDING_ID, email: "owner-onboarding@lh.local", token: makeFakeJwt(ONBOARDING_ID, "owner-onboarding@lh.local") },
];

function buildFixtures(): Record<string, Row[]> {
  const now = new Date();
  const isoDay = (offset: number) => new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const futureIso = new Date(now.getTime() + 30 * 86_400_000).toISOString();
  const negPop = {
    id: POP_NEGOCIO, owner_id: POPULATED_ID, nombre_comercial: "Barbería Demo LH", slug: "demo-lh",
    giro_comercial: "Barbería", moneda_principal: "MXN", pais: "MX", zona_horaria: "America/Mexico_City",
    porcentaje_anticipo_default: 20, telefono_cliente_requerido: true, email_cliente_requerido: true,
    notas_cliente_habilitadas: true, politica_cancelacion: "Cancelación sin costo hasta 4h antes.",
    logo_url: null, ciudad: "CDMX", sucursales_estimadas: "2-5", desactivado_at: null, created_at: "2026-01-01T00:00:00Z",
  };
  const negOnb = {
    ...negPop, id: ONB_NEGOCIO, owner_id: ONBOARDING_ID, nombre_comercial: "Negocio Onboarding LH", slug: "onboarding-lh",
  };
  const sucursales = [0, 1].map((i) => ({
    id: `55555555-5555-4555-8555-55555555550${i + 1}`, negocio_id: POP_NEGOCIO,
    nombre: i === 0 ? "Sucursal Centro" : "Sucursal Norte", es_matriz: i === 0, activa: true,
    direccion: `Av. Reforma ${100 + i}`, ciudad: "CDMX", estado_provincia: "CDMX", codigo_postal: "06600",
    telefono: "+525512345678", zona_horaria: "America/Mexico_City",
    negocios: { id: POP_NEGOCIO, desactivado_at: null }, negocio: negPop,
  }));
  const servicios = [0, 1, 2, 3, 4].map((i) => ({
    id: `66666666-6666-4666-8666-66666666660${i + 1}`, negocio_id: POP_NEGOCIO,
    nombre: ["Corte Clásico", "Barba Premium", "Corte + Barba", "Facial Express", "Tinte"][i],
    descripcion: "Servicio de demostración", duracion_minutos: 30 + (i % 2) * 15,
    buffer_minutos: 10, precio: 250 + i * 75, activo: true,
  }));
  const profesionales = [0, 1, 2, 3].map((i) => ({
    id: `77777777-7777-4777-8777-77777777770${i + 1}`, sucursal_id: sucursales[i % 2].id,
    usuario_id: null, nombre: ["Carlos", "Sofía", "Mateo", "Valentina"][i], apellido: "Ruiz",
    email: `prof${i}@lh.local`, telefono: "+525512345600", avatar_url: null, activo: true,
    created_at: "2026-01-02T00:00:00Z", sucursal: sucursales[i % 2], sucursales: sucursales[i % 2],
  }));
  const profesional_servicios = profesionales.flatMap((p) => servicios.map((s) => ({
    profesional_id: p.id, servicio_id: s.id, profesionales: p,
  })));
  const horarios_sucursal = sucursales.flatMap((s) => Array.from({ length: 7 }, (_, d) => ({
    sucursal_id: s.id, dia_semana: d, hora_apertura: "09:00:00", hora_cierre: "19:00:00", es_laborable: true,
  })));
  const horarios_profesional = profesionales.flatMap((p) => Array.from({ length: 7 }, (_, d) => ({
    profesional_id: p.id, dia_semana: d, hora_inicio: "09:00:00", hora_fin: "19:00:00", es_laborable: true,
  })));
  const clientes = Array.from({ length: 8 }, (_, i) => ({
    id: `88888888-8888-4888-8888-88888888880${i + 1}`, negocio_id: POP_NEGOCIO,
    nombre: `Cliente ${i + 1}`, apellido: "Demo", telefono: "+525511112222", email: `c${i}@lh.local`,
  }));
  const estados = ["confirmada", "completada", "pendiente_pago", "cancelada", "no_asistio"];
  const citas = Array.from({ length: 60 }, (_, i) => {
    const dayOffset = i < 10 ? 0 : i < 20 ? (i - 9) : -(i - 18) * 3;
    const p = profesionales[i % 4];
    const s = servicios[i % 5];
    const cl = clientes[i % 8];
    const hh = 9 + ((i % 4) * 2);
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      id: `99999999-9999-4999-8999-9999999999${pad(i)}`, negocio_id: POP_NEGOCIO,
      sucursal_id: p.sucursal_id, profesional_id: p.id, servicio_id: s.id, cliente_id: cl.id,
      fecha: isoDay(dayOffset), hora_inicio: `${pad(hh)}:00:00`, hora_fin_servicio: `${pad(hh)}:30:00`,
      hora_fin_buffer: `${pad(hh)}:40:00`, estado: dayOffset >= 0 ? "confirmada" : estados[i % 5],
      duracion_minutos_snapshot: s.duracion_minutos, precio_servicio_snapshot: s.precio,
      buffer_minutos_snapshot: s.buffer_minutos, notas_cliente: null, notas_internas: null,
      created_at: "2026-01-05T00:00:00Z", cliente: cl,
    };
  });
  return {
    negocios: [negPop, negOnb],
    suscripciones: [
      { id: "sub-1", negocio_id: POP_NEGOCIO, plan_nombre: "pro", estado: "active", intervalo: "mensual", limite_sucursales: 5, limite_profesionales: 15, pasarela: "stripe", trial_ends_at: null, current_period_end: futureIso },
      { id: "sub-2", negocio_id: ONB_NEGOCIO, plan_nombre: "starter", estado: "trialing", intervalo: "mensual", limite_sucursales: 1, limite_profesionales: 3, pasarela: "manual", trial_ends_at: futureIso, current_period_end: futureIso },
    ],
    perfiles_usuario: [
      { usuario_id: POPULATED_ID, nombres: "Laura", apellidos: "Gómez", telefono: "+525512345678", locale: "es-MX" },
      { usuario_id: ONBOARDING_ID, nombres: "Diego", apellidos: "Pérez", telefono: "+525512345679", locale: "es-MX" },
    ],
    sucursales, horarios_sucursal, servicios, profesionales, profesional_servicios, horarios_profesional,
    excepciones_horario_sucursal: [], excepciones_horario_profesional: [], colaboradores: [], clientes, citas,
  };
}

function readPath(row: Row, key: string): unknown {
  return key.includes(".") ? key.split(".").reduce<unknown>((acc, p) => (acc && typeof acc === "object" ? (acc as Row)[p] : undefined), row) : row[key];
}

function queryRows(rows: Row[], url: URL): Row[] {
  let out = [...rows];
  for (const [key, raw] of url.searchParams.entries()) {
    if (["select", "order", "limit", "offset"].includes(key)) continue;
    if (raw.startsWith("eq.")) out = out.filter((r) => String(readPath(r, key)) === raw.slice(3));
    else if (raw.startsWith("is.")) out = out.filter((r) => String(readPath(r, key) ?? null) === raw.slice(3));
    else if (raw.startsWith("gte.")) out = out.filter((r) => String(readPath(r, key) ?? "") >= raw.slice(4));
    else if (raw.startsWith("lte.")) out = out.filter((r) => String(readPath(r, key) ?? "") <= raw.slice(4));
    else if (raw.startsWith("in.(") && raw.endsWith(")")) {
      const set = new Set(raw.slice(4, -1).split(",").filter(Boolean));
      out = out.filter((r) => set.has(String(readPath(r, key))));
    }
  }
  for (const ord of (url.searchParams.get("order") ?? "").split(",").filter(Boolean)) {
    const [col, dir] = ord.split(".");
    const desc = dir === "desc";
    out.sort((a, b) => String(readPath(a, col) ?? "").localeCompare(String(readPath(b, col) ?? "")) * (desc ? -1 : 1));
  }
  const lim = Number(url.searchParams.get("limit"));
  return Number.isFinite(lim) && lim > 0 ? out.slice(0, lim) : out;
}

export function startSupabaseStub(port = 54329) {
  const db = buildFixtures();
  return Bun.serve({
    hostname: "127.0.0.1", port,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/auth/v1/token") {
        const body = (await req.json().catch(() => ({}))) as { email?: string };
        const u = USERS.find((item) => item.email === body.email);
        if (!u) return Response.json({ error: "invalid_grant", error_description: "Invalid login credentials" }, { status: 400 });
        return Response.json({ access_token: u.token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `ref-${u.id}`, user: { id: u.id, email: u.email, role: "authenticated", aud: "authenticated" } });
      }
      if (url.pathname === "/auth/v1/user") {
        const tok = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
        const u = USERS.find((item) => item.token === tok);
        if (!u) return Response.json({ message: "Invalid token" }, { status: 401 });
        return Response.json({ id: u.id, email: u.email, role: "authenticated", aud: "authenticated" });
      }
      if (req.method === "POST" && url.pathname === "/rest/v1/rpc/lookup_auth_user_by_email") {
        const body = (await req.json().catch(() => ({}))) as { p_email?: string };
        const email = typeof body.p_email === "string" ? body.p_email.trim().toLowerCase() : "";
        const found = USERS.find((u) => u.email.toLowerCase() === email);
        return Response.json(found ? [{ id: found.id, email: found.email }] : [], { status: 200 });
      }
      if (req.method === "POST" && url.pathname === "/rest/v1/rpc/lookup_auth_users_by_ids") {
        const body = (await req.json().catch(() => ({}))) as { p_ids?: string[] };
        const ids = new Set(Array.isArray(body.p_ids) ? body.p_ids : []);
        return Response.json(USERS.filter((u) => ids.has(u.id)).map((u) => ({ id: u.id, email: u.email })), { status: 200 });
      }
      if (url.pathname.startsWith("/rest/v1/")) {
        const table = url.pathname.slice("/rest/v1/".length);
        const rows = queryRows(db[table] ?? [], url);
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (req.headers.get("prefer")?.includes("count=exact")) {
          headers["Content-Range"] = rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0";
        }
        if (req.method === "HEAD") return new Response(null, { status: 200, headers });
        if (req.headers.get("accept")?.includes("application/vnd.pgrst.object+json")) {
          if (rows.length !== 1) return Response.json({ code: "PGRST116", details: `The result contains ${rows.length} rows`, hint: null, message: "JSON object requested, multiple (or no) rows returned" }, { status: 406, headers });
          return Response.json(rows[0], { status: 200, headers });
        }
        return Response.json(rows, { status: 200, headers });
      }
      return Response.json({ message: "Not mocked" }, { status: 404 });
    },
  });
}

if (import.meta.main) {
  const srv = startSupabaseStub(Number(process.env.LH_STUB_PORT || 54329));
  process.stdout.write(`LH Supabase stub listening on ${srv.url}\n`);
}
