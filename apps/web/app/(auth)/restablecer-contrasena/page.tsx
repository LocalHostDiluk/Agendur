import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const dynamic = "force-dynamic";

export default async function RestablecerContrasenaPage() {
  let user: { email?: string | null } | null = null;
  try {
    const { data } = await (await createClient()).auth.getUser();
    user = data?.user ?? null;
  } catch {
    user = null;
  }

  if (user) {
    return <ResetPasswordForm email={user.email ?? ""} />;
  }

  return (
    <section
      aria-labelledby="reset-expired-title"
      className="w-full bg-surface border border-border rounded-[var(--radius-md)] p-6 sm:p-8 space-y-5 text-center shadow-xs"
    >
      <div className="mx-auto w-12 h-12 rounded-full bg-danger-soft flex items-center justify-center">
        <ShieldAlert className="w-6 h-6 text-danger-text" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h1
          id="reset-expired-title"
          className="text-[24px] font-bricolage font-semibold text-text-primary tracking-tight"
        >
          Enlace inválido o expirado
        </h1>
        <p className="text-[14px] text-text-secondary prose-pretty">
          Tu enlace de recuperación ya venció o no tiene una sesión activa. Solicita uno nuevo desde la pantalla de inicio de sesión.
        </p>
      </div>
      <Link
        href="/login"
        className="inline-flex items-center justify-center gap-2 w-full h-10 rounded-[var(--radius-md)] bg-[var(--action-bg)] hover:bg-[var(--action-hover)] text-[var(--action-fg)] font-medium text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Volver a iniciar sesión</span>
      </Link>
    </section>
  );
}
