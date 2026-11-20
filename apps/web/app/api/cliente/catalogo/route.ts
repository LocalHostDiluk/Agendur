import { NextRequest } from "next/server";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { adminClient } from "@/lib/supabase/admin";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

const MAX_SLUG_LENGTH = 120;

async function cargarProfesionalesCatalogo(sucursalIds: string[]) {
  if (sucursalIds.length === 0) return [];

  const { data: profData, error: profErr } = await adminClient
    .from("profesionales")
    .select("id, sucursal_id, nombre, apellido, avatar_url")
    .in("sucursal_id", sucursalIds)
    .eq("activo", true);

  if (profErr) throw profErr;

  const profIds = (profData || []).map((p) => p.id);
  const relMap: Record<string, string[]> = {};

  if (profIds.length > 0) {
    const { data: rels, error: relsErr } = await adminClient
      .from("profesional_servicios")
      .select("profesional_id, servicio_id")
      .in("profesional_id", profIds);

    if (relsErr) throw relsErr;

    (rels || []).forEach((r) => {
      if (!relMap[r.profesional_id]) relMap[r.profesional_id] = [];
      relMap[r.profesional_id].push(r.servicio_id);
    });
  }

  return (profData || []).map((p) => ({
    ...p,
    serviciosIds: relMap[p.id] || [],
  }));
}

async function consultarCatalogoNegocio(slug: string) {
  const { data: negocio, error: negErr } = await adminClient
    .from("negocios")
    .select(
      "id, nombre_comercial, slug, logo_url, giro_comercial, moneda_principal, porcentaje_anticipo_default, telefono_cliente_requerido, email_cliente_requerido, notas_cliente_habilitadas, politica_cancelacion",
    )
    .eq("slug", slug)
    .is("desactivado_at", null)
    .maybeSingle();

  if (negErr) throw negErr;
  if (!negocio) return null;

  const [{ data: sucursales, error: sucErr }, { data: servicios, error: servErr }] = await Promise.all([
    adminClient
      .from("sucursales")
      .select("id, nombre, es_matriz, direccion, ciudad, telefono, zona_horaria, activa")
      .eq("negocio_id", negocio.id)
      .eq("activa", true)
      .order("es_matriz", { ascending: false }),
    adminClient
      .from("servicios")
      .select("id, nombre, descripcion, duracion_minutos, precio, activo")
      .eq("negocio_id", negocio.id)
      .eq("activo", true)
      .order("nombre", { ascending: true }),
  ]);

  if (sucErr || servErr) throw sucErr || servErr;

  const sucursalIds = (sucursales || []).map((s) => s.id);
  const profesionales = await cargarProfesionalesCatalogo(sucursalIds);
  return { negocio, sucursales: sucursales || [], servicios: servicios || [], profesionales };
}

/**
 * GET /api/cliente/catalogo?slug={slug}
 * Endpoint público que entrega el catálogo activo de un negocio para el portal de reservas.
 */
export async function GET(request: NextRequest) {
  try {
    const rateLimited = await enforceRateLimitResponse(
      request,
      { limit: 60, windowMs: 60 * 1000, keyPrefix: "cliente:catalogo" },
      "Demasiadas solicitudes de catálogo. Intenta más tarde.",
    );
    if (rateLimited) return rateLimited;

    const slug = new URL(request.url).searchParams.get("slug")?.trim();
    if (!slug) {
      return apiError("El parámetro slug es requerido.", undefined, {
        status: 400,
        code: "MISSING_SLUG_PARAM",
      });
    }
    if (slug.length > MAX_SLUG_LENGTH) {
      return apiError("El parámetro slug excede la longitud permitida.", undefined, {
        status: 400,
        code: "INVALID_SLUG_PARAM",
      });
    }

    const catalogo = await consultarCatalogoNegocio(slug);
    if (!catalogo) {
      return apiError("Negocio no encontrado.", undefined, {
        status: 404,
        code: "BUSINESS_NOT_FOUND",
      });
    }

    return apiSuccess({ data: catalogo });
  } catch (error: unknown) {
    return apiError(error, "Error interno al obtener catálogo.", {
      extra: { route: "GET /api/cliente/catalogo" },
    });
  }
}
