"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiClientError, apiFetch } from "@/lib/query/api-client";
import { resolveLoginDestination, type LoginResponsePayload } from "@/lib/utils/auth-redirect";
import { notify } from "@/lib/utils/toast";
import { useLoginRecovery } from "./use-login-recovery";

const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

export function useLoginForm() {
  const router = useRouter();
  const [email, setEmailState] = useState("");
  const [password, setPasswordState] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [unconfirmedEmail, setUnconfirmedEmail] = useState("");

  const {
    resetMessage, setResetMessage, resetLoading, resendLoading,
    handleForgotPassword: triggerForgotPassword,
    handleResendConfirmation: triggerResendConfirmation,
  } = useLoginRecovery();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "auth-code-error") {
      notify.error(
        "Enlace inválido o expirado",
        "El enlace de verificación ya no es válido o ha expirado. Por favor solicita uno nuevo o inicia sesión.",
      );
    }
    if (params.get("passwordUpdated") === "1") {
      notify.success("Contraseña actualizada", "Ya puedes iniciar sesión con tu nueva contraseña.");
    }
    if (params.get("accountDeleted") === "1") {
      notify.info("Cuenta eliminada", "Tu cuenta y los datos asociados han sido desactivados.");
    }
  }, []);

  const setEmail = (val: string) => {
    setEmailState(val);
    if (emailError) setEmailError("");
    if (unconfirmedEmail) setUnconfirmedEmail("");
  };
  const setPassword = (val: string) => {
    setPasswordState(val);
    if (passwordError) setPasswordError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) return setEmailError("Ingresa un correo electrónico válido.");
    setEmailError("");
    if (!password || password.length < 6) return setPasswordError("Ingresa tu contraseña (mínimo 6 caracteres).");
    setPasswordError("");
    setResetMessage("");
    setUnconfirmedEmail("");
    setLoading(true);
    try {
      const data = await apiFetch<LoginResponsePayload>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      if (!data.success && !data.ok) {
        throw new Error(data.error || "Credenciales inválidas. Verifica tu correo y contraseña.");
      }
      notify.success("¡Bienvenido de nuevo!", "Sesión iniciada correctamente");
      router.push(resolveLoginDestination(typeof window !== "undefined" ? window.location.search : "", data.onboardingStatus));
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 403 && err.code === "EMAIL_NOT_CONFIRMED") setUnconfirmedEmail(trimmedEmail);
        if (err.status === 400 || err.status === 401) setPasswordError(err.message);
      }
      notify.error(err, "Error al iniciar sesión.");
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    setEmailError("");
    return triggerForgotPassword(email, setEmailError);
  };

  const handleResendConfirmation = () =>
    triggerResendConfirmation(unconfirmedEmail || email);

  return {
    email, setEmail, password, setPassword, showPassword, setShowPassword,
    loading, emailError, passwordError, resetMessage, resetLoading,
    unconfirmedEmail, resendLoading, handleSubmit, handleForgotPassword, handleResendConfirmation,
  };
}
