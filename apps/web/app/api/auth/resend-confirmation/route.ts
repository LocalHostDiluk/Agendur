import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { assertTrustedOrigin, resolveRequestOrigin } from "@/lib/security/origin";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;
const GENERIC_RESEND_MESSAGE =
  "Si el correo está pendiente de confirmación, enviamos un nuevo enlace.";

function parseValidEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) return null;
  const [, domain] = email.split("@");
  if (!domain || domain.startsWith(".") || domain.includes("..")) return null;
  return email;
}

export async function POST(request: Request): Promise<NextResponse> {
  const originError = assertTrustedOrigin(request);
  if (originError) return originError;

  const rateLimited = await enforceRateLimitResponse(request, {
    limit: 3,
    windowMs: 10 * 60 * 1000,
    keyPrefix: "auth:resend-confirmation",
  });
  if (rateLimited) return rateLimited;

  try {
    const body: unknown = await request.json().catch(() => null);
    const rawEmail =
      body && typeof body === "object" && !Array.isArray(body)
        ? (body as { email?: unknown }).email
        : undefined;
    const normalizedEmail = parseValidEmail(rawEmail);

    if (!normalizedEmail) {
      return apiError("Ingresa un correo electrónico válido.", undefined, {
        status: 400,
        code: "INVALID_EMAIL",
        capture: false,
      });
    }

    const emailRedirectTo = new URL(
      "/api/auth/callback?next=/dashboard",
      resolveRequestOrigin(request),
    ).toString();

    const supabase = await createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: normalizedEmail,
      options: { emailRedirectTo },
    });

    if (error) {
      const code = (error as { code?: string }).code;
      const msg = error.message?.toLowerCase() ?? "";
      if (code !== "user_not_found" && !msg.includes("user not found") && !msg.includes("already confirmed")) {
        Sentry.captureException(error, { extra: { route: "POST /api/auth/resend-confirmation" } });
      }
    }

    return apiSuccess({ message: GENERIC_RESEND_MESSAGE });
  } catch (error) {
    return apiError(error, "No se pudo reenviar el correo de confirmación.", {
      extra: { route: "POST /api/auth/resend-confirmation" },
    });
  }
}
