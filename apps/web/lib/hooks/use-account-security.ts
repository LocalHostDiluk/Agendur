"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";

const JSON_HEADERS = { "Content-Type": "application/json" };
const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

export function useAccountSecurity(accountEmail = "") {
  const [currentPassword, setCurrentPasswordState] = useState("");
  const [newPassword, setNewPasswordState] = useState("");
  const [confirmPassword, setConfirmPasswordState] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [newEmail, setNewEmailState] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailPendingMessage, setEmailPendingMessage] = useState("");

  const setCurrentPassword = (val: string) => { setCurrentPasswordState(val); if (passwordError) setPasswordError(""); };
  const setNewPassword = (val: string) => { setNewPasswordState(val); if (passwordError) setPasswordError(""); };
  const setConfirmPassword = (val: string) => { setConfirmPasswordState(val); if (passwordError) setPasswordError(""); };
  const setNewEmail = (val: string) => { setNewEmailState(val); if (emailError) setEmailError(""); };

  const handleChangePassword = async () => {
    setPasswordError("");
    if (!currentPassword) return setPasswordError("Ingresa tu contraseña actual.");
    if (newPassword.length < 12) return setPasswordError("La nueva contraseña debe tener al menos 12 caracteres.");
    if (newPassword !== confirmPassword) return setPasswordError("Las contraseñas nuevas no coinciden.");
    setPasswordLoading(true);
    try {
      await apiFetch("/api/auth/update-password", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          currentPassword,
          password: newPassword,
          confirmPassword,
          mode: "authenticated",
        }),
      });
      setCurrentPasswordState("");
      setNewPasswordState("");
      setConfirmPasswordState("");
      notify.success("Contraseña actualizada", "Tu nueva contraseña ya está activa.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "No se pudo actualizar la contraseña.";
      setPasswordError(msg);
      notify.error(err, "No se pudo actualizar la contraseña.");
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleChangeEmail = async () => {
    setEmailError("");
    setEmailPendingMessage("");
    const trimmed = newEmail.trim();
    if (!isValidEmail(trimmed)) return setEmailError("Ingresa un correo electrónico válido.");
    if (accountEmail && trimmed.toLowerCase() === accountEmail.trim().toLowerCase()) {
      return setEmailError("El nuevo correo debe ser distinto al actual.");
    }
    setEmailLoading(true);
    try {
      const data = await apiFetch<{ message?: string }>("/api/auth/update-email", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ email: trimmed }),
      });
      const info = data?.message || "Revisa tanto tu correo actual como el nuevo para confirmar el cambio.";
      setNewEmailState("");
      setEmailPendingMessage(info);
      notify.info("Confirmación pendiente", info);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "No se pudo solicitar el cambio de correo.";
      setEmailError(msg);
      notify.error(err, "No se pudo solicitar el cambio de correo.");
    } finally {
      setEmailLoading(false);
    }
  };

  return {
    currentPassword, setCurrentPassword, newPassword, setNewPassword,
    confirmPassword, setConfirmPassword, showPassword, setShowPassword,
    passwordLoading, passwordError, newEmail, setNewEmail,
    emailLoading, emailError, emailPendingMessage,
    handleChangePassword, handleChangeEmail,
  };
}
