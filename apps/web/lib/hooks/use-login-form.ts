"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { notify } from "@/lib/utils/toast";

const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
const RESET_INFO_MESSAGE =
  "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Si necesitas ayuda inmediata escribe a soporte@agendur.app.";

export function useLoginForm() {
  const router = useRouter();
  const [email, setEmailState] = useState("");
  const [password, setPasswordState] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("error") === "auth-code-error") {
      notify.error(
        "Enlace inválido o expirado",
        "El enlace de verificación ya no es válido o ha expirado. Por favor solicita uno nuevo o inicia sesión.",
      );
    }
  }, []);

  const setEmail = (val: string) => { setEmailState(val); if (emailError) setEmailError(""); };
  const setPassword = (val: string) => { setPasswordState(val); if (passwordError) setPasswordError(""); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) return setEmailError("Ingresa un correo electrónico válido.");
    setEmailError("");
    if (!password || password.length < 6) return setPasswordError("Ingresa tu contraseña (mínimo 6 caracteres).");
    setPasswordError("");
    setResetMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || (!data.success && !data.ok)) {
        const msg = data.error || "Credenciales inválidas. Verifica tu correo y contraseña.";
        if (res.status === 400 || res.status === 401) setPasswordError(msg);
        throw new Error(msg);
      }
      notify.success("¡Bienvenido de nuevo!", "Sesión iniciada correctamente");
      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      notify.error(err, "Error al iniciar sesión.");
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      const msg = "Ingresa tu correo electrónico arriba para enviarte las instrucciones de recuperación.";
      setResetMessage("");
      setEmailError(msg);
      notify.warning("Correo requerido", msg);
      return;
    }
    setEmailError("");
    setResetLoading(true);
    try {
      const origin = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
      await createClient().auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${origin}/api/auth/callback?next=/configuracion`,
      });
    } catch {
      // Fallback seguro si no existe configuración de Supabase en navegador.
    } finally {
      setResetMessage(RESET_INFO_MESSAGE);
      notify.info("Recuperación de contraseña", RESET_INFO_MESSAGE);
      setResetLoading(false);
    }
  };

  return {
    email, setEmail, password, setPassword, showPassword, setShowPassword,
    loading, emailError, passwordError, resetMessage, resetLoading,
    handleSubmit, handleForgotPassword,
  };
}
