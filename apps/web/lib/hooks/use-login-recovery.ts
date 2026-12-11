"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";

const JSON_HEADERS = { "Content-Type": "application/json" };
const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

export const RESET_INFO_MESSAGE =
  "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Si necesitas ayuda inmediata escribe a datesync@datesync.me.";

export function useLoginRecovery() {
  const [resetMessage, setResetMessage] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  const handleForgotPassword = async (
    email: string,
    onInvalidEmail?: (message: string) => void,
  ) => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      const msg =
        "Ingresa tu correo electrónico arriba para enviarte las instrucciones de recuperación.";
      setResetMessage("");
      onInvalidEmail?.(msg);
      notify.warning("Correo requerido", msg);
      return;
    }
    setResetLoading(true);
    try {
      await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ email: trimmedEmail }),
      });
    } catch {
      // Fallback seguro anti-enumeración si falla red o configuración.
    } finally {
      setResetMessage(RESET_INFO_MESSAGE);
      notify.info("Recuperación de contraseña", RESET_INFO_MESSAGE);
      setResetLoading(false);
    }
  };

  const handleResendConfirmation = async (email: string) => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      notify.error("Ingresa un correo electrónico válido para reenviar la confirmación.");
      return;
    }
    setResendLoading(true);
    try {
      const data = await apiFetch<{ message?: string }>("/api/auth/resend-confirmation", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ email: trimmedEmail }),
      });
      notify.info(
        "Correo de confirmación",
        data?.message ||
          "Si la cuenta aún no está confirmada, enviamos un nuevo enlace de verificación.",
      );
    } catch (err: unknown) {
      notify.error(err, "No se pudo reenviar el correo de confirmación.");
    } finally {
      setResendLoading(false);
    }
  };

  return {
    resetMessage,
    setResetMessage,
    resetLoading,
    resendLoading,
    handleForgotPassword,
    handleResendConfirmation,
  };
}
