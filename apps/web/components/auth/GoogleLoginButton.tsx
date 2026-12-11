"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { notify } from "@/lib/utils/toast";

/** Inicia sesión con Google (Supabase OAuth + PKCE); el código se canjea en /api/auth/callback. */
export function GoogleLoginButton() {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "google-sin-cuenta") {
      notify.warning(
        "Aún no tienes cuenta en Agendur",
        "Regístrate primero con tu correo. Después podrás entrar con Google usando ese mismo correo.",
      );
    }
  }, []);

  const handleClick = async () => {
    setLoading(true);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/api/auth/callback` },
    });
    if (error) {
      setLoading(false);
      notify.error(error, "No se pudo iniciar sesión con Google.");
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      aria-busy={loading}
      className="w-full h-[40px] bg-surface border border-border rounded-md text-[14px] text-text-primary font-medium flex items-center justify-center gap-2 cursor-pointer hover:bg-surface-alt transition-colors disabled:opacity-60 disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
    >
      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
      </svg>
      <span>{loading ? "Redirigiendo a Google…" : "Continuar con Google"}</span>
    </button>
  );
}
