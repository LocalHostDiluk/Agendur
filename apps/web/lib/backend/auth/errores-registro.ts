/**
 * Traduce errores de `supabase.auth.signUp` a mensajes en español y estado HTTP.
 * Supabase devuelve `code` estable (AuthError.code); el mensaje en inglés sólo es respaldo.
 */
export const MENSAJE_CORREO_NO_DISPONIBLE =
  "No fue posible completar el registro con este correo electrónico. Si ya tienes cuenta, intenta iniciar sesión.";

export function traducirErrorRegistroAuth(
  error: { code?: string; message?: string; status?: number } | null | undefined,
): { message: string; status: number } {
  const code = error?.code ?? "";
  const text = (error?.message ?? "").toLowerCase();

  if (code === "email_exists" || code === "user_already_exists" || text.includes("already been registered") || text.includes("already registered")) {
    return { message: MENSAJE_CORREO_NO_DISPONIBLE, status: 400 };
  }
  if (code === "weak_password" || text.includes("password should") || text.includes("pwned")) {
    return {
      message: "Esa contraseña es débil o aparece en filtraciones conocidas. Usa al menos 12 caracteres combinando mayúsculas, minúsculas, números y símbolos.",
      status: 400,
    };
  }
  if (code === "email_address_invalid" || code === "validation_failed" || text.includes("invalid email")) {
    return { message: "Revisa tu correo electrónico: no parece una dirección válida.", status: 400 };
  }
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || error?.status === 429) {
    return { message: "Hay demasiados intentos en este momento. Espera unos minutos e inténtalo de nuevo.", status: 429 };
  }
  if (code === "signup_disabled" || code === "email_provider_disabled") {
    return { message: "El registro no está disponible temporalmente.", status: 503 };
  }
  return { message: "No se pudo registrar el usuario. Inténtalo de nuevo en unos minutos.", status: 400 };
}
