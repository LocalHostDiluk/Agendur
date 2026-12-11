"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { useOnboardingForm } from "@/lib/hooks/use-onboarding-form";
import {
  OnboardingCompleteCard,
  OnboardingTicketBanner,
} from "@/components/negocio/onboarding/OnboardingTicketBanner";
import { OnboardingIdentityBusinessFields } from "@/components/negocio/onboarding/OnboardingIdentityBusinessFields";
import { OnboardingFirstBranchFields } from "@/components/negocio/onboarding/OnboardingFirstBranchFields";
import { OnboardingLoading } from "./loading";

export function OnboardingView() {
  const { auth, sucursales, saving, formError, save, isOwner, retry, isLoading, hasError, values, setters } =
    useOnboardingForm();

  if (isLoading) {
    return <OnboardingLoading />;
  }
  if (auth && !auth.negocio) {
    return (
      <div className="mx-auto max-w-xl p-6 bg-surface border border-danger/30 rounded-[var(--radius-md)]">
        <p role="alert" className="text-sm text-danger">Esta cuenta no tiene un negocio asociado. Contacta a soporte antes de crear una sucursal.</p>
      </div>
    );
  }
  if ((sucursales?.sucursales.length ?? 0) > 0) {
    return <OnboardingCompleteCard />;
  }
  if (!isOwner) {
    return (
      <div className="mx-auto max-w-xl p-6 bg-surface border border-border rounded-[var(--radius-md)] space-y-4">
        <p className="text-sm text-text-secondary">Solo el propietario del negocio puede completar la configuración inicial.</p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-[var(--radius-md)] bg-[var(--action-bg)] text-[var(--action-fg)] hover:bg-[var(--action-hover)] px-4 h-10 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
        >
          Volver al panel
        </Link>
      </div>
    );
  }
  if (hasError) {
    return (
      <div className="mx-auto max-w-xl p-6 bg-surface border border-danger/30 rounded-[var(--radius-md)] space-y-3">
        <p role="alert" className="text-sm text-danger">No pudimos cargar los datos de tu negocio. Recarga la página o vuelve a iniciar sesión.</p>
        <Button type="button" variant="secondary" size="sm" onClick={retry}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <OnboardingTicketBanner />

      <form onSubmit={save} className="space-y-6">
        <OnboardingIdentityBusinessFields {...values} {...setters} />
        <OnboardingFirstBranchFields {...values} {...setters} />

        {formError && (
          <p role="alert" className="text-sm text-danger bg-danger-soft border border-danger/20 rounded-[var(--radius-md)] p-3">
            {formError}
          </p>
        )}

        <div>
          <Button
            type="submit"
            variant="primary"
            isLoading={saving}
            disabled={saving || !sucursales}
          >
            Guardar y abrir panel
          </Button>
        </div>
      </form>
    </div>
  );
}
