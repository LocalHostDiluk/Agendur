import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { assertTrustedOrigin } from "@/lib/security/origin";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

export async function POST(request?: Request) {
  const originError = assertTrustedOrigin(request);
  if (originError) return originError;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return apiError(error, "Error al cerrar sesión.", {
        status: 500,
        extra: { route: "POST /api/auth/logout" },
      });
    }

    const response = apiSuccess({
      message: "Sesión cerrada correctamente.",
    });

    const expiredCookieOptions = {
      maxAge: 0,
      expires: new Date(0),
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
    };

    // Limpieza forzada de cookies en el cliente
    try {
      const cookieStore = await cookies();
      const allCookies = cookieStore.getAll();
      for (const cookie of allCookies) {
        if (
          cookie.name.startsWith("sb-") ||
          cookie.name.includes("auth") ||
          cookie.name.includes("token") ||
          cookie.name === "agendur_business"
        ) {
          response.cookies.set(cookie.name, "", expiredCookieOptions);
          cookieStore.delete(cookie.name);
        }
      }
    } catch {
      // Ignorar en entornos sin contexto de cookies (ej. tests)
    }

    response.cookies.set("agendur_business", "", expiredCookieOptions);

    return response;
  } catch (error: unknown) {
    return apiError(error, "Error al cerrar sesión.", {
      extra: { route: "POST /api/auth/logout" },
    });
  }
}
