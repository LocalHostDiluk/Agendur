import { createHash, randomBytes } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { adminClient } from "@/lib/supabase/admin";
import { getBusinessToday } from "@/lib/utils/business-date";
import type { Cita, ComprobantePublicoCita, Negocio, Servicio, Sucursal } from "@/lib/types";
import { reembolsarCitaCancelada } from "@/lib/payments/anticipo-reembolso";
import { minutosHastaCita } from "@/lib/utils/anticipo";
import { cancelarYNotificarCita } from "../notificaciones/programar-notificaciones";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{24,128}$/;

function manageError(message: string, status = 400, code = "INVALID_MANAGE_REQUEST") {
  return Object.assign(new Error(message), { status, code });
}

export function isValidManageToken(token: unknown): token is string {
  return typeof token === "string" && TOKEN_PATTERN.test(token.trim());
}

export function generarTokenGestionCita(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashTokenGestionCita(token) };
}

export function hashTokenGestionCita(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex");
}

export async function buscarCitaIdempotente(
  negocioId: string,
  idempotencyKey?: string | null,
): Promise<Cita | null> {
  const cleanKey = idempotencyKey?.trim();
  if (!cleanKey) return null;
  const citasTable = adminClient.from("citas");
  if (typeof citasTable.select !== "function") return null;
  const q1 = citasTable.select("*");
  if (typeof q1.eq !== "function") return null;
  const q2 = q1.eq("negocio_id", negocioId);
  if (typeof q2.eq !== "function") return null;
  const q3 = q2.eq("idempotency_key", cleanKey);
  if (typeof q3.maybeSingle !== "function") return null;

  const { data, error } = await q3.maybeSingle();
  if (error || !data) return null;
  return data as Cita;
}

export async function adjuntarTokenGestionCita(
  citaId: string,
  idempotencyKey?: string | null,
): Promise<string | undefined> {
  const { token, tokenHash } = generarTokenGestionCita();
  const citasTable = adminClient.from("citas");
  if (typeof citasTable.update !== "function") return undefined;

  const payload: Record<string, unknown> = { gestion_token_hash: tokenHash };
  if (idempotencyKey?.trim()) payload.idempotency_key = idempotencyKey.trim();

  const updateChain = citasTable.update(payload);
  if (typeof updateChain.eq !== "function") return undefined;
  const { error } = await updateChain.eq("id", citaId);
  if (error && (error as { code?: string }).code === "42703") {
    return undefined;
  }
  return error ? undefined : token;
}

const COMPROBANTE_SELECT =
  "id, negocio_id, sucursal_id, servicio_id, profesional_id, cliente_id, fecha, hora_inicio, hora_fin_servicio, estado, estado_pago, anticipo_expira_at, monto_anticipo_pagado, duracion_minutos_snapshot, precio_servicio_snapshot, created_at, updated_at, cliente:clientes!citas_cliente_negocio_fkey(nombre, apellido)";

export async function consultarReservaPorToken(
  token: string,
  expectedSlug?: string,
): Promise<ComprobantePublicoCita | null> {
  if (!isValidManageToken(token)) return null;
  const tokenHash = hashTokenGestionCita(token);

  const { data: citaRow, error: citaErr } = await adminClient
    .from("citas")
    .select(COMPROBANTE_SELECT)
    .eq("gestion_token_hash", tokenHash)
    .maybeSingle();

  if (citaErr) {
    if ((citaErr as { code?: string }).code === "42703") return null;
    throw citaErr;
  }
  if (!citaRow) return null;

  const [negRes, sucRes, servRes, profRes] = await Promise.all([
    adminClient
      .from("negocios")
      .select(
        "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, zona_horaria, portal_color_acento, porcentaje_anticipo_default, politica_reembolso, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion, created_at, updated_at",
      )
      .eq("id", citaRow.negocio_id)
      .is("desactivado_at", null)
      .maybeSingle(),
    adminClient
      .from("sucursales")
      .select("id, negocio_id, nombre, es_matriz, direccion, ciudad, telefono, zona_horaria, activa")
      .eq("id", citaRow.sucursal_id)
      .maybeSingle(),
    adminClient
      .from("servicios")
      .select("id, negocio_id, nombre, descripcion, duracion_minutos, precio, activo")
      .eq("id", citaRow.servicio_id)
      .maybeSingle(),
    adminClient
      .from("profesionales")
      .select("id, nombre, apellido")
      .eq("id", citaRow.profesional_id)
      .maybeSingle(),
  ]);

  let negData = negRes.data as Record<string, unknown> | null;
  if (negRes.error && (negRes.error as { code?: string }).code === "42703") {
    const legacy = await adminClient
      .from("negocios")
      .select(
        "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, zona_horaria, porcentaje_anticipo_default, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion, created_at, updated_at",
      )
      .eq("id", citaRow.negocio_id)
      .is("desactivado_at", null)
      .maybeSingle();
    if (legacy.error) throw legacy.error;
    negData = legacy.data ? { ...legacy.data, portal_color_acento: "grape" } : null;
  } else if (negRes.error) {
    throw negRes.error;
  }

  if (sucRes.error || servRes.error || profRes.error) {
    throw sucRes.error || servRes.error || profRes.error;
  }
  if (!negData || !sucRes.data) return null;
  if (expectedSlug && String(negData.slug) !== expectedSlug) return null;

  const rawCliente = (citaRow as { cliente?: { nombre?: string; apellido?: string | null } | Array<{ nombre?: string; apellido?: string | null }> | null }).cliente;
  const clienteObj = Array.isArray(rawCliente) ? rawCliente[0] : rawCliente;
  const profNombre = profRes.data
    ? [profRes.data.nombre, profRes.data.apellido].filter(Boolean).join(" ").trim()
    : "Especialista asignado";

  const servicioSnapshot: Servicio = servRes.data
    ? {
        ...servRes.data,
        duracion_minutos: citaRow.duracion_minutos_snapshot ?? servRes.data.duracion_minutos,
        precio: Number(citaRow.precio_servicio_snapshot ?? servRes.data.precio),
      }
    : {
        id: citaRow.servicio_id,
        nombre: "Servicio reservado",
        duracion_minutos: citaRow.duracion_minutos_snapshot ?? 30,
        precio: Number(citaRow.precio_servicio_snapshot ?? 0),
      };

  const citaPublica: Cita = {
    id: citaRow.id,
    negocio_id: citaRow.negocio_id,
    sucursal_id: citaRow.sucursal_id,
    servicio_id: citaRow.servicio_id,
    profesional_id: citaRow.profesional_id,
    fecha: citaRow.fecha,
    hora_inicio: citaRow.hora_inicio,
    hora_fin: citaRow.hora_fin_servicio,
    hora_fin_servicio: citaRow.hora_fin_servicio,
    estado: citaRow.estado,
    estado_pago: citaRow.estado_pago,
    anticipo_expira_at: citaRow.anticipo_expira_at,
    monto_anticipo_pagado: Number(citaRow.monto_anticipo_pagado ?? 0),
    duracion_minutos_snapshot: citaRow.duracion_minutos_snapshot,
    precio_servicio_snapshot: Number(citaRow.precio_servicio_snapshot ?? servicioSnapshot.precio),
    precio_total: Number(citaRow.precio_servicio_snapshot ?? servicioSnapshot.precio),
    cliente_nombre: clienteObj?.nombre ?? "",
    cliente_apellido: clienteObj?.apellido ?? "",
  };

  return {
    cita: citaPublica,
    negocio: { owner_id: null, ...negData } as Negocio,
    sucursal: sucRes.data as Sucursal,
    servicio: servicioSnapshot,
    profesionalNombre: profNombre || "Especialista asignado",
  };
}

export async function cancelarReservaPorToken(token: string): Promise<ComprobantePublicoCita> {
  if (!isValidManageToken(token)) {
    throw manageError("El enlace de gestión de cita no es válido.", 404, "APPOINTMENT_NOT_FOUND");
  }
  const actual = await consultarReservaPorToken(token);
  if (!actual) {
    throw manageError("No encontramos esta cita o el enlace ya no está disponible.", 404, "APPOINTMENT_NOT_FOUND");
  }

  if (actual.cita.estado === "cancelada") {
    return actual;
  }
  if (actual.cita.estado !== "pendiente_pago" && actual.cita.estado !== "confirmada") {
    throw manageError("Esta cita ya fue concluida y no puede cancelarse en línea.", 409, "APPOINTMENT_NOT_CANCELLABLE");
  }

  const timeZone = actual.sucursal.zona_horaria || actual.negocio.zona_horaria || "America/Mexico_City";
  const today = getBusinessToday(timeZone);
  const nowTime = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  const horaCita = (actual.cita.hora_inicio ?? "00:00").slice(0, 5);

  if (today && (actual.cita.fecha < today || (actual.cita.fecha === today && horaCita <= nowTime))) {
    throw manageError(
      "El horario de esta cita ya comenzó o venció. Comunícate directamente con el negocio.",
      409,
      "APPOINTMENT_ALREADY_STARTED",
    );
  }

  const { error: updateErr } = await adminClient
    .from("citas")
    .update({ estado: "cancelada", updated_at: new Date().toISOString() })
    .eq("id", actual.cita.id)
    .in("estado", ["pendiente_pago", "confirmada"]);

  if (updateErr) throw updateErr;

  if (actual.negocio.id) {
    cancelarYNotificarCita(actual.negocio.id, actual.cita.id).catch((notifErr) => {
      Sentry.captureException(notifErr, { extra: { context: "cancelarReservaPorToken.notificaciones", citaId: actual.cita.id } });
    });
  }

  const reembolso = await reembolsarCitaCancelada({
    citaId: actual.cita.id, negocioId: actual.cita.negocio_id as string, motivo: "cliente",
    politica: actual.negocio.politica_reembolso, minutosRestantes: minutosHastaCita(actual.cita.fecha, horaCita, timeZone),
  });
  return {
    ...actual,
    cita: { ...actual.cita, estado: "cancelada", ...(reembolso === "reembolsado" ? { estado_pago: "reembolsado" as const } : {}) },
    ...(reembolso === "fallido" ? { aviso: "Tu cita se canceló, pero no pudimos procesar el reembolso automáticamente. El negocio lo revisará; si no lo ves reflejado, contáctalo." } : {}),
  };
}
