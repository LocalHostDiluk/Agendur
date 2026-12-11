import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { assertTrustedOrigin } from "@/lib/security/origin";
import { enforceRateLimitResponse } from "@/lib/security/rate-limit";
import { normalizeSupabaseUrl } from "@/lib/supabase/client";
import { createClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;
interface ParsedPayload { mode: "recovery" | "authenticated"; password: string; currentPassword: string }

const fail = (message: string, code: string, status = 400) =>
  apiError(message, undefined, { status, code, capture: false });

function parsePayload(body: unknown): ParsedPayload | NextResponse {
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Solicitud inválida.", "INVALID_PAYLOAD");
  const { password, confirmPassword, mode, currentPassword } = body as Record<string, unknown>;
  const resolvedMode = mode === undefined ? "authenticated" : mode;
  if (resolvedMode !== "recovery" && resolvedMode !== "authenticated") {
    return fail("Modo de actualización inválido.", "INVALID_MODE");
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return fail("La contraseña debe tener entre 12 y 128 caracteres.", "INVALID_PASSWORD");
  }
  if (confirmPassword !== password) return fail("Las contraseñas no coinciden.", "PASSWORD_MISMATCH");
  if (resolvedMode === "authenticated" && (typeof currentPassword !== "string" || !currentPassword.trim())) {
    return fail("Debes ingresar tu contraseña actual.", "CURRENT_PASSWORD_REQUIRED");
  }
  return { mode: resolvedMode, password, currentPassword: typeof currentPassword === "string" ? currentPassword : "" };
}

async function verifyCurrentPassword(
  supabase: ServerSupabaseClient,
  email: string | undefined,
  currentPassword: string,
): Promise<{ usedFallback: boolean } | NextResponse> {
  if (!email) return fail("La contraseña actual es incorrecta.", "CURRENT_PASSWORD_INVALID");
  let error: unknown = null;
  const clientMeta = supabase as unknown as { supabaseUrl?: string; supabaseKey?: string };
  if (typeof clientMeta.supabaseUrl === "string" && typeof clientMeta.supabaseKey === "string") {
    const url = normalizeSupabaseUrl(clientMeta.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL);
    const key = clientMeta.supabaseKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return apiError("No se pudo verificar la contraseña actual.", undefined, { status: 500 });
    const verifyClient = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    ({ error } = await verifyClient.auth.signInWithPassword({ email, password: currentPassword }));
  } else if (typeof supabase.auth?.signInWithPassword === "function") {
    ({ error } = await supabase.auth.signInWithPassword({ email, password: currentPassword }));
  } else {
    return { usedFallback: true };
  }
  if (!error) return { usedFallback: false };
  const status = (error as { status?: number } | null)?.status;
  if (status && status >= 500) {
    return apiError(error, "No se pudo verificar la contraseña actual.", { extra: { route: "POST /api/auth/update-password" } });
  }
  return fail("La contraseña actual es incorrecta.", "CURRENT_PASSWORD_INVALID");
}

function mapUpdateError(error: unknown, usedFallback: boolean): NextResponse {
  const code = (error as { code?: string } | null)?.code;
  const msg = (error instanceof Error ? error.message : (error as { message?: string } | null)?.message ?? "").toLowerCase();
  if (code === "same_password" || msg.includes("same password") || msg.includes("different from the old")) {
    return fail("La nueva contraseña debe ser diferente a la actual.", "SAME_PASSWORD");
  }
  if (code === "weak_password") return fail("La contraseña no cumple con los requisitos de seguridad.", "WEAK_PASSWORD");
  if (
    code === "invalid_credentials" ||
    code === "reauthentication_not_valid" ||
    (usedFallback && (msg.includes("current") || msg.includes("invalid") || msg.includes("incorrect")))
  ) {
    return fail("La contraseña actual es incorrecta.", "CURRENT_PASSWORD_INVALID");
  }
  const status = (error as { status?: number } | null)?.status;
  if (status && status >= 400 && status < 500) {
    return apiError(error, "No se pudo actualizar la contraseña.", { status, capture: false });
  }
  return apiError(error, "No se pudo actualizar la contraseña.", { extra: { route: "POST /api/auth/update-password" } });
}

export async function POST(request: Request): Promise<NextResponse> {
  const originError = assertTrustedOrigin(request);
  if (originError) return originError;
  const rateLimited = await enforceRateLimitResponse(request, {
    limit: 5, windowMs: 15 * 60 * 1000, keyPrefix: "auth:update-password",
  });
  if (rateLimited) return rateLimited;

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return fail("Debes iniciar sesión para actualizar tu contraseña.", "AUTH_REQUIRED", 401);

    const parsed = parsePayload(await request.json().catch(() => null));
    if (parsed instanceof NextResponse) return parsed;

    let usedFallback = false;
    if (parsed.mode === "authenticated") {
      const check = await verifyCurrentPassword(supabase, user.email, parsed.currentPassword);
      if (check instanceof NextResponse) return check;
      usedFallback = check.usedFallback;
    }

    const attrs = usedFallback
      ? { password: parsed.password, current_password: parsed.currentPassword }
      : { password: parsed.password };
    const { error: updateError } = await supabase.auth.updateUser(attrs);
    if (updateError) return mapUpdateError(updateError, usedFallback);

    if (parsed.mode === "recovery") {
      await Promise.resolve(supabase.auth.signOut?.({ scope: "others" })).catch(() => {});
    }
    return apiSuccess({ message: "Contraseña actualizada correctamente." });
  } catch (error) {
    return apiError(error, "No se pudo actualizar la contraseña.", { extra: { route: "POST /api/auth/update-password" } });
  }
}
