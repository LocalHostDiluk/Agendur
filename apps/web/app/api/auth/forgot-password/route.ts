import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { assertTrustedOrigin, resolveRequestOrigin } from "@/lib/security/origin";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;
const GENERIC_SUCCESS_MESSAGE =
  "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.";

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
    limit: 5,
    windowMs: 15 * 60 * 1000,
    keyPrefix: "auth:forgot-password",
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

    const redirectTo = new URL(
      "/api/auth/callback?next=/restablecer-contrasena",
      resolveRequestOrigin(request),
    ).toString();

    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo,
    });

    if (error) {
      const code = (error as { code?: string }).code;
      const msg = error.message?.toLowerCase() ?? "";
      if (code !== "user_not_found" && !msg.includes("user not found")) {
        Sentry.captureException(error, {
          extra: { route: "POST /api/auth/forgot-password" },
        });
      }
    }

    return apiSuccess({ message: GENERIC_SUCCESS_MESSAGE });
  } catch (error) {
    return apiError(error, "No se pudo procesar la recuperación de contraseña.", {
      extra: { route: "POST /api/auth/forgot-password" },
    });
  }
}
