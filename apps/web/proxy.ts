import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { normalizeSupabaseUrl } from "@/lib/supabase/client";

const PROTECTED_ROUTES = [
  "/dashboard",
  "/agendas",
  "/onboarding",
  "/sucursales",
  "/personal",
  "/empleado",
  "/configuracion",
  "/pagos",
  "/reportes",
] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function buildLoginRedirect(
  request: NextRequest,
  pathname: string,
): NextResponse {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("redirectTo", pathname);
  const redirectResponse = NextResponse.redirect(loginUrl);
  request.cookies.getAll().forEach((c) => {
    if (c.name.startsWith("sb-") || c.name.includes("auth")) {
      redirectResponse.cookies.set(c.name, "", {
        maxAge: 0,
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });
    }
  });
  return redirectResponse;
}

function createProxySupabase(
  request: NextRequest,
  supabaseUrl: string,
  supabaseKey: string,
  onResponseUpdate: (nextResponse: NextResponse) => void,
) {
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        const nextResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          const isDeleting = value === "" || options?.maxAge === 0;
          const maxAge = isDeleting
            ? 0
            : typeof options?.maxAge === "number" && options.maxAge < 7 * 24 * 60 * 60
              ? options.maxAge
              : 7 * 24 * 60 * 60;
          nextResponse.cookies.set(name, value, {
            ...options,
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge,
          });
        });
        onResponseUpdate(nextResponse);
      },
    },
  });
}

/**
 * Next.js 16 Proxy Convention (reemplaza a middleware.ts).
 * Intercepta peticiones para refrescar tokens de sesión de Supabase Auth y proteger rutas privadas.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } });
  const pathname = request.nextUrl.pathname;
  const isProtectedRoute = isProtectedPath(pathname);

  const rawUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    (process.env.NODE_ENV === "test" ? "https://test.supabase.co" : undefined);
  const supabaseUrl = normalizeSupabaseUrl(rawUrl);
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    (process.env.NODE_ENV === "test" ? "test-anon-key" : undefined);

  if (!supabaseUrl || !supabaseKey) {
    return isProtectedRoute ? buildLoginRedirect(request, pathname) : response;
  }

  const supabase = createProxySupabase(request, supabaseUrl, supabaseKey, (nextRes) => {
    response = nextRes;
  });

  // Refresca la sesión para asegurar tokens JWT actualizados
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthRoute = pathname.startsWith("/login") || pathname.startsWith("/register");

  if (isProtectedRoute && !user) {
    return buildLoginRedirect(request, pathname);
  }

  if (isAuthRoute && user) {
    const redirectResponse = NextResponse.redirect(new URL("/dashboard", request.url));
    response.cookies
      .getAll()
      .forEach((c) => redirectResponse.cookies.set(c.name, c.value, c));
    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/agendas/:path*",
    "/onboarding/:path*",
    "/sucursales/:path*",
    "/personal/:path*",
    "/empleado/:path*",
    "/configuracion/:path*",
    "/pagos/:path*",
    "/reportes/:path*",
    "/login/:path*",
    "/register/:path*",
  ],
};
