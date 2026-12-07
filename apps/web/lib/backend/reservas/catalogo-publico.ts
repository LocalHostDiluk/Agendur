import { cache } from "react";
import { adminClient } from "@/lib/supabase/admin";

async function cargarProfesionalesCatalogo(sucursalIds: string[], servicioIds: string[]) {
  if (sucursalIds.length === 0) return [];

  const [profRes, relsRes] = await Promise.all([
    adminClient
      .from("profesionales")
      .select("id, sucursal_id, nombre, apellido, avatar_url")
      .in("sucursal_id", sucursalIds)
      .eq("activo", true),
    servicioIds.length > 0
      ? adminClient
          .from("profesional_servicios")
          .select("profesional_id, servicio_id")
          .in("servicio_id", servicioIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (profRes.error) throw profRes.error;
  if (relsRes.error) throw relsRes.error;

  const relMap: Record<string, string[]> = {};
  (relsRes.data || []).forEach((r) => {
    if (!relMap[r.profesional_id]) relMap[r.profesional_id] = [];
    relMap[r.profesional_id].push(r.servicio_id);
  });

  return (profRes.data || []).map((p) => ({
    ...p,
    serviciosIds: relMap[p.id] || [],
  }));
}

export async function consultarCatalogoNegocio(slug: string) {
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
  const servicioIds = (servicios || []).map((s) => s.id);
  const profesionales = await cargarProfesionalesCatalogo(sucursalIds, servicioIds);
  return { negocio, sucursales: sucursales || [], servicios: servicios || [], profesionales };
}

export const getCachedCatalogoNegocio = cache(consultarCatalogoNegocio);
