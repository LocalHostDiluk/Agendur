"use client";

import Link from "next/link";
import { AlertCircle, RefreshCw, ShieldAlert } from "lucide-react";
import { ConfiguracionForm } from "@/components/negocio/configuracion/ConfiguracionForm";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import { useConfiguracion } from "@/lib/hooks/use-negocio-queries";
import type { ConfigTab } from "@/lib/utils/configuracion-constants";
import { ConfiguracionLoading } from "./loading";

export default function ConfiguracionView({
  initialTab = "perfil",
}: {
  initialTab?: ConfigTab;
} = {}) {
  const { data: session, isLoading: sessionLoading } = useAuthMe();
  const permitted = session?.access?.capabilities.includes("config:read") ?? false;
  const {
    data: configData,
    isLoading: configLoading,
    isError: configError,
    refetch: refetchConfig,
  } = useConfiguracion(permitted);

  const configuracion = configData?.configuracion;
  const showLoading = sessionLoading || (configLoading && !configData && !configError);
  const showError =
    configError || (!configLoading && configData && !configuracion);

  if (session && !permitted) {
    return (
      <div
        role="alert"
        className="bg-surface border border-border rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-3"
      >
        <div className="size-12 rounded-full bg-danger/15 text-danger flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="font-bricolage font-bold text-lg text-text-primary">
          Acceso restringido
        </h2>
        <p className="text-sm text-text-secondary">
          No tienes permiso para administrar la configuración.
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[var(--action-bg)] text-[var(--action-fg)] hover:bg-[var(--action-hover)] text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
          >
            Volver al dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* STATE 1: LOADING */}
      {showLoading && (
        <div className="space-y-4" data-testid="config-loading">
          <ConfiguracionLoading />
        </div>
      )}

      {/* STATE 2: ERROR */}
      {showError && (
        <div
          role="alert"
          className="bg-danger/10 border border-danger/20 rounded-2xl p-6 text-center space-y-3"
        >
          <div className="size-12 rounded-full bg-danger/15 text-danger flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="font-bricolage font-bold text-lg text-text-primary">
            No se pudo cargar la configuración
          </h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            Ocurrió un error al consultar los parámetros del negocio. Por favor
            intenta de nuevo.
          </p>
          <button
            type="button"
            onClick={() => refetchConfig()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface border border-border text-sm font-medium text-text-primary hover:bg-surface-alt transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {/* STATE 3 & 4: FORM WITH DATA */}
      {!configLoading && !configError && configuracion && (
        <ConfiguracionForm
          key={configuracion.id || "loaded"}
          configuracion={configuracion}
          initialTab={initialTab}
        />
      )}
    </div>
  );
}
