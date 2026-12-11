"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";

interface RegisterConfirmationProps {
  registeredEmail: string;
}

export function RegisterConfirmation({
  registeredEmail,
}: RegisterConfirmationProps) {
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (resending || cooldown > 0 || !registeredEmail) return;
    setResending(true);
    try {
      const data = await apiFetch<{ message?: string }>("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: registeredEmail.trim() }),
      });
      setCooldown(60);
      notify.info(
        "Correo reenviado",
        data?.message || "Enviamos un nuevo enlace de confirmación a tu correo.",
      );
    } catch (err: unknown) {
      notify.error(err, "No se pudo reenviar el correo de confirmación.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="w-full bg-surface border border-border rounded-lg p-6 sm:p-8 space-y-6 text-center shadow-sm">
      <div className="mx-auto w-14 h-14 bg-grape-soft rounded-full flex items-center justify-center border border-grape/20">
        <MailCheck className="w-7 h-7 text-grape" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h1 className="text-[24px] font-bricolage font-bold tracking-tight text-text-primary">
          ¡Verifica tu correo electrónico!
        </h1>
        <p className="text-[14px] text-text-secondary max-w-sm mx-auto">
          Hemos enviado un enlace de confirmación a{" "}
          <span className="font-semibold text-text-primary">
            {registeredEmail}
          </span>
          .
        </p>
      </div>

      <div className="bg-surface-alt border border-border rounded-md p-4 text-xs text-text-secondary text-left space-y-2">
        <p className="font-semibold text-text-primary">Próximos pasos:</p>
        <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
          <li>Abre tu bandeja de entrada en el correo indicado.</li>
          <li>Haz clic en el enlace seguro de confirmación.</li>
          <li>Comienza a configurar tu negocio y recibir citas.</li>
        </ol>
        <p className="pt-2 text-[11px] text-text-muted">
          * Si no lo ves en unos segundos, revisa tu carpeta de Spam.
        </p>
      </div>

      <div className="pt-2 space-y-2.5">
        <button
          type="button"
          onClick={handleResend}
          disabled={resending || cooldown > 0}
          className="inline-flex items-center justify-center gap-2 w-full h-[40px] rounded-md bg-surface border border-border hover:bg-surface-alt text-text-primary font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
        >
          {resending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>
            {resending
              ? "Reenviando correo..."
              : cooldown > 0
                ? `Reenviar correo de confirmación (${cooldown}s)`
                : "Reenviar correo de confirmación"}
          </span>
        </button>

        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-2 w-full h-[40px] rounded-md bg-grape hover:opacity-95 text-white font-medium text-sm transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
        >
          Ir a Iniciar Sesión <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
