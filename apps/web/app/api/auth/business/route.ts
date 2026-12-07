import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { listNegocioAccess } from "@/lib/auth/negocio-access";
import { assertTrustedOrigin } from "@/lib/security/origin";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

export async function POST(request: Request) {
  // Conserva payload 403 sin `code` esperado por route-handlers-coverage.test.ts:235.
  const originError = assertTrustedOrigin(request, { requireOriginHeader: true, code: null });
  if (originError) return originError;
  try {
    const { data: { user }, error } = await (await createClient()).auth.getUser();
    if (error || !user) return apiError("No autorizado.", undefined, { status: 401 });
    const body = await request.json().catch(() => null);
    const access = (await listNegocioAccess(user)).find(a => a.negocioId === body?.negocioId);
    if (!access) return apiError("Acceso denegado.", undefined, { status: 403 });
    (await cookies()).set("agendur_business", access.negocioId, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 7 * 86400,
    });
    return apiSuccess({ negocioId: access.negocioId });
  } catch (error) {
    return apiError(error, "No se pudo cambiar el negocio.");
  }
}
