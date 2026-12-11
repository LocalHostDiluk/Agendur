import type { User } from "@supabase/supabase-js";
import * as Sentry from "@sentry/nextjs";
import { listNegocioAccess } from "@/lib/auth/negocio-access";
import { createAdminClient } from "@/lib/supabase/admin";

const VENTANA_CUENTA_NUEVA_MS = 10 * 60 * 1000;

/**
 * Google solo inicia sesión en cuentas existentes: si el callback acaba de crear un usuario
 * únicamente con identidad Google y sin negocio, se elimina para que el correo siga libre
 * para el registro normal (que exige datos del negocio y consentimientos).
 * Devuelve true cuando la cuenta se descartó.
 */
export async function descartarCuentaGoogleHuerfana(user: User, now = Date.now()): Promise<boolean> {
  const identities = user.identities ?? [];
  const soloGoogle = identities.length > 0 && identities.every((i) => i.provider === "google");
  const recienCreada = now - Date.parse(user.created_at) < VENTANA_CUENTA_NUEVA_MS;
  if (!soloGoogle || !recienCreada) return false;

  const accesos = await listNegocioAccess({ id: user.id, email: user.email });
  if (accesos.length > 0) return false;

  const admin = createAdminClient();
  const { data: perfil, error: perfilError } = await admin
    .from("perfiles_usuario").select("usuario_id").eq("usuario_id", user.id).maybeSingle();
  if (perfilError || perfil) return false;

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) Sentry.captureException(error);
  return true;
}
