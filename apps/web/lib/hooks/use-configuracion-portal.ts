"use client";

import { useState } from "react";
import { notify } from "@/lib/utils/toast";
import { apiFetch } from "@/lib/query/api-client";
import type { IntervaloPlan, PasarelaPago, PlanNombre } from "@/lib/types";

const JSON_HEADERS = { "Content-Type": "application/json" };

export function useConfiguracionPortal(slug?: string, accountEmail = "") {
  const [copied, setCopied] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [intervaloPlan, setIntervaloPlan] = useState<IntervaloPlan>("mensual");
  const [upgradingPlan, setUpgradingPlan] = useState<PlanNombre | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleCopyLink = () => {
    if (!slug) return;
    navigator.clipboard.writeText(`${window.location.origin}/reserva/${slug}`).then(() => {
      setCopied(true);
      notify.success("Enlace copiado", "Se copió la URL del portal al portapapeles.");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleOpenStripePortal = async () => {
    setPortalLoading(true);
    try {
      const data = await apiFetch<{ ok?: boolean; portalUrl?: string; error?: string }>(
        "/api/negocio/suscripcion/portal",
        { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ returnUrl: window.location.href }) },
      );
      if (!data.ok || !data.portalUrl) throw new Error(data.error || "No se pudo generar la sesión de facturación.");
      window.location.href = data.portalUrl;
    } catch (err: unknown) {
      notify.error(err, "No se pudo abrir el portal de Stripe.");
    } finally {
      setPortalLoading(false);
    }
  };

  const handleCambiarPlan = async (
    planNombre: PlanNombre,
    pasarela: PasarelaPago = planNombre === "business" ? "manual" : "stripe",
  ) => {
    setUpgradingPlan(planNombre);
    try {
      const data = await apiFetch<{ checkoutUrl?: string; estado?: string; message?: string }>("/api/negocio/suscripcion", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          plan_nombre: planNombre,
          intervalo: intervaloPlan,
          pasarela,
          successUrl: window.location.href,
          cancelUrl: window.location.href,
        }),
      });
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.estado === "pending_confirmation") notify.success("Solicitud registrada", data.message);
    } catch (err: unknown) {
      notify.error(err, "No se pudo iniciar el cambio de plan.");
    } finally {
      setUpgradingPlan(null);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await apiFetch("/api/auth/account", { method: "DELETE", headers: JSON_HEADERS, body: JSON.stringify({ email: accountEmail }) });
      window.location.replace("/login?accountDeleted=1");
    } catch (error) {
      notify.error(error, "No se pudo eliminar la cuenta.");
    } finally {
      setDeletingAccount(false);
    }
  };

  return {
    copied, portalLoading, intervaloPlan, setIntervaloPlan, upgradingPlan,
    deleteDialogOpen, setDeleteDialogOpen, deletingAccount,
    handleCopyLink, handleOpenStripePortal, handleCambiarPlan, handleDeleteAccount,
  };
}
