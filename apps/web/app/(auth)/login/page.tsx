"use client";

import Link from "next/link";
import { useLoginForm } from "@/lib/hooks/use-login-form";
import { LoginFormFields } from "@/components/auth/LoginFormFields";
import { GoogleLoginButton } from "@/components/auth/GoogleLoginButton";

export default function LoginPage() {
  const {
    email, setEmail, password, setPassword, showPassword, setShowPassword,
    loading, emailError, passwordError, resetMessage, resetLoading,
    unconfirmedEmail, resendLoading, handleSubmit, handleForgotPassword, handleResendConfirmation,
  } = useLoginForm();

  return (
    <div className="flex flex-col w-full space-y-8">
      <div className="space-y-2 text-center sm:text-left">
        <h1 className="text-[28px] font-bricolage font-semibold text-text-primary tracking-tight">
          Inicia sesión en tu cuenta
        </h1>
        <p className="text-[14px] text-text-secondary">
          Ingresa tu correo para entrar a tu panel.
        </p>
      </div>

      <LoginFormFields
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        loading={loading}
        onSubmit={handleSubmit}
        emailError={emailError}
        passwordError={passwordError}
        onForgotPassword={handleForgotPassword}
        resetLoading={resetLoading}
        resetMessage={resetMessage}
        unconfirmedEmail={unconfirmedEmail}
        resendLoading={resendLoading}
        onResendConfirmation={handleResendConfirmation}
      />

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border"></div>
        </div>
        <div className="relative flex justify-center text-[12px]">
          <span className="bg-background px-2 text-text-secondary">O continúa con</span>
        </div>
      </div>

      <GoogleLoginButton />

      <div className="text-center mt-6">
        <p className="text-[14px] text-text-secondary">
          ¿No tienes cuenta?{" "}
          <Link href="/register" className="font-medium text-grape hover:underline">
            Regístrate
          </Link>
        </p>
      </div>
    </div>
  );
}
