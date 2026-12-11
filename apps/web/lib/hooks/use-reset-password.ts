"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";

export function useResetPassword() {
  const router = useRouter();
  const [password, setPasswordState] = useState("");
  const [confirmPassword, setConfirmPasswordState] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [confirmError, setConfirmError] = useState("");
  const [formError, setFormError] = useState("");

  const setPassword = (val: string) => {
    setPasswordState(val);
    if (passwordError) setPasswordError("");
    if (formError) setFormError("");
  };

  const setConfirmPassword = (val: string) => {
    setConfirmPasswordState(val);
    if (confirmError) setConfirmError("");
    if (formError) setFormError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setConfirmError("");
    setFormError("");

    if (!password || password.length < 12) {
      setPasswordError("La contraseña debe tener al menos 12 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setConfirmError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      await apiFetch("/api/auth/update-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword, mode: "recovery" }),
      });
      notify.success(
        "Contraseña actualizada",
        "Ya puedes iniciar sesión con tu nueva contraseña.",
      );
      router.replace("/login?passwordUpdated=1");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo actualizar la contraseña.";
      setFormError(msg);
      notify.error(err, "No se pudo actualizar la contraseña.");
    } finally {
      setLoading(false);
    }
  };

  return {
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    loading,
    passwordError,
    confirmError,
    formError,
    handleSubmit,
  };
}
