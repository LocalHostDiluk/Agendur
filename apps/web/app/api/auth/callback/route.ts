import * as Sentry from "@sentry/nextjs";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { resolveRequestOrigin } from "@/lib/security/origin";
import { resolvePostAuthRedirectPath } from "@/lib/backend/auth/onboarding-status";
import { descartarCuentaGoogleHuerfana } from "@/lib/backend/auth/google-oauth";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<string>([
  "recovery",
  "email",
  "signup",
  "email_change",
  "invite",
  "magiclink",
]);

function isAllowedOtpType(value: string | null): value is EmailOtpType {
  return value !== null && ALLOWED_OTP_TYPES.has(value);
}

function resolveRedirectPath(rawNext: string | null, otpType: EmailOtpType | null): string {
  if (
    rawNext &&
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//") &&
    !rawNext.startsWith("/\\")
  ) {
    return rawNext;
  }
  if (otpType === "recovery") return "/restablecer-contrasena";
  if (otpType === "email_change") return "/configuracion?emailUpdated=1";
  return "/dashboard";
}

function buildSuccessRedirect(origin: string, nextPath: string): NextResponse {
  const redirectResponse = NextResponse.redirect(`${origin}${nextPath}`);
  redirectResponse.cookies.set("agendur_business", "", {
    maxAge: 0,
    expires: new Date(0),
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });
  return redirectResponse;
}

/**
 * Endpoint de callback SSR de autenticación Supabase (PKCE `code` y `token_hash` OTP).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveRequestOrigin(request);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const otpType = isAllowedOtpType(rawType) ? rawType : null;
  const next = resolveRedirectPath(searchParams.get("next"), otpType);

  if ((tokenHash && otpType) || (!tokenHash && code)) {
    try {
      const supabase = await createClient();
      const authResult = tokenHash && otpType
        ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType })
        : await supabase.auth.exchangeCodeForSession(code as string);

      if (!authResult.error) {
        const signedInUser = authResult.data?.user ?? null;
        if (!tokenHash && signedInUser?.app_metadata?.provider === "google" && await descartarCuentaGoogleHuerfana(signedInUser)) {
          await supabase.auth.signOut();
          return NextResponse.redirect(`${origin}/login?error=google-sin-cuenta`);
        }
        const destination =
          next === "/dashboard" && signedInUser?.id
            ? await resolvePostAuthRedirectPath(signedInUser, next)
            : next;
        return buildSuccessRedirect(origin, destination);
      }

      Sentry.captureException(authResult.error);
    } catch (err) {
      Sentry.captureException(err);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth-code-error`);
}
