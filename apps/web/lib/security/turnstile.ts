/**
 * Módulo de Verificación de Cloudflare Turnstile en el Servidor.
 * Valida los tokens generados por el widget contra la API oficial de Cloudflare:
 * https://challenges.cloudflare.com/turnstile/v0/siteverify
 */

interface TurnstileVerifyResponse {
  success: boolean;
  "error-codes"?: string[];
  challenge_ts?: string;
  hostname?: string;
  action?: string;
  cdata?: string;
}

// Clave oficial de prueba de Cloudflare (solo para development/test)
export const TURNSTILE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA";

/** Indica si la verificación Turnstile debe exigirse en el entorno actual. */
export function shouldEnforceTurnstile(): boolean {
  return process.env.NODE_ENV !== "test" || process.env.AGENDUR_ENFORCE_TURNSTILE === "true";
}

function resolveTurnstileSecretKey(): string | undefined {
  const configuredSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY?.trim();
  if (configuredSecret) return configuredSecret;
  const isDevOrTest =
    process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
  return isDevOrTest ? TURNSTILE_TEST_SECRET_KEY : undefined;
}

export async function verifyTurnstileToken(
  token: string | undefined | null,
  clientIp?: string,
): Promise<{ success: boolean; error?: string }> {
  const secretKey = resolveTurnstileSecretKey();
  if (!secretKey) {
    return {
      success: false,
      error: "Servicio de verificación anti-spam no disponible temporalmente.",
    };
  }

  if (!token || typeof token !== "string" || token.trim().length === 0) {
    return {
      success: false,
      error: "Por favor completa la verificación de seguridad anti-spam.",
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.append("secret", secretKey);
    formData.append("response", token);
    if (clientIp) {
      formData.append("remoteip", clientIp);
    }

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!response.ok) {
      return {
        success: false,
        error:
          "Error al comunicarse con el servicio de verificación anti-spam.",
      };
    }

    const data = (await response.json()) as TurnstileVerifyResponse;

    if (!data.success) {
      const errorCodes = data["error-codes"]?.join(", ") || "token_invalido";
      return {
        success: false,
        error: `Fallo en la verificación anti-spam (${errorCodes}). Por favor intenta de nuevo.`,
      };
    }

    return { success: true };
  } catch {
    // Mensaje fijo: el detalle técnico de la excepción viajaba al cliente.
    return {
      success: false,
      error: "Error al comunicarse con el servicio de verificación anti-spam.",
    };
  }
}
