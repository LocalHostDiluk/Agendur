import { NextResponse } from "next/server";
import { assertTrustedOrigin, resolveRequestOrigin } from "@/lib/security/origin";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;

const fail = (message: string, code: string, status = 400) =>
  apiError(message, undefined, { status, code, capture: false });

function parseValidEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) return null;
  const [, domain] = email.split("@");
  if (!domain || domain.startsWith(".") || domain.includes("..")) return null;
  return email;
}

function mapUpdateEmailError(updateError: unknown): NextResponse {
  const code = (updateError as { code?: string }).code;
  const msg = ((updateError as { message?: string }).message ?? "").toLowerCase();
  if (
    code === "email_exists" ||
    code === "user_already_exists" ||
    msg.includes("already registered") ||
    msg.includes("already exists")
  ) {
    return fail(
      "No fue posible usar este correo electrónico. Verifica que no esté asociado a otra cuenta.",
      "EMAIL_ALREADY_IN_USE",
    );
  }
  const status = (updateError as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    return apiError(updateError, "No se pudo actualizar el correo electrónico.", { status, capture: false });
  }
  return apiError(updateError, "No se pudo solicitar el cambio de correo.", {
    extra: { route: "POST /api/auth/update-email" },
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  const originError = assertTrustedOrigin(request);
  if (originError) return originError;

  const rateLimited = await enforceRateLimitResponse(request, {
    limit: 3,
    windowMs: 15 * 60 * 1000,
    keyPrefix: "auth:update-email",
  });
  if (rateLimited) return rateLimited;

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return fail("Debes iniciar sesión para cambiar tu correo.", "AUTH_REQUIRED", 401);

    const body: unknown = await request.json().catch(() => null);
    const rawEmail = body && typeof body === "object" && !Array.isArray(body)
      ? (body as { email?: unknown }).email
      : undefined;
    const normalizedEmail = parseValidEmail(rawEmail);
    if (!normalizedEmail) return fail("Ingresa un correo electrónico válido.", "INVALID_EMAIL");
    if (normalizedEmail === user.email?.toLowerCase()) {
      return fail("El nuevo correo debe ser diferente al actual.", "EMAIL_UNCHANGED");
    }

    const emailRedirectTo = new URL(
      "/api/auth/callback?next=/configuracion?emailUpdated=1",
      resolveRequestOrigin(request),
    ).toString();
    const { error: updateError } = await supabase.auth.updateUser({ email: normalizedEmail }, { emailRedirectTo });
    if (updateError) return mapUpdateEmailError(updateError);

    return apiSuccess({ message: "Enviamos enlaces de confirmación para validar el cambio de correo." });
  } catch (error) {
    return apiError(error, "No se pudo solicitar el cambio de correo.", {
      extra: { route: "POST /api/auth/update-email" },
    });
  }
}
