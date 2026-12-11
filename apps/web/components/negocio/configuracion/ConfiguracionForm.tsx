"use client";

import dynamic from "next/dynamic";
import { Save } from "lucide-react";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import { useCreatePersonal, useUpdatePersonal } from "@/lib/hooks/use-negocio-mutations";
import { usePersonal, useProfesionales, useSucursales, useSuscripcion } from "@/lib/hooks/use-negocio-queries";
import { useConfiguracionForm } from "@/lib/hooks/use-configuracion-form";
import { useConfiguracionPortal } from "@/lib/hooks/use-configuracion-portal";
import type { ConfigTab, ConfigType } from "@/lib/utils/configuracion-constants";
import { notify } from "@/lib/utils/toast";
import { Button } from "@/components/ui/Button";
import { ConfiguracionHeader } from "./ConfiguracionHeader";
import { ConfiguracionTabNegocio } from "./ConfiguracionTabNegocio";
import { ConfiguracionTabPoliticas } from "./ConfiguracionTabPoliticas";
import { ConfiguracionTabPortal } from "./ConfiguracionTabPortal";
import { ConfiguracionTabRecordatorios } from "./ConfiguracionTabRecordatorios";
import { ConfiguracionTabs } from "./ConfiguracionTabs";
import { ConfiguracionTabSeguridad } from "./ConfiguracionTabSeguridad";
import { ConfiguracionTabSuscripcion } from "./ConfiguracionTabSuscripcion";
import { ConfiguracionTabUsuarios, type ConfiguracionTabUsuariosProps } from "./ConfiguracionTabUsuarios";

const ConfiguracionDeleteAccountModal = dynamic(
  () => import("./ConfiguracionDeleteAccountModal").then((mod) => mod.ConfiguracionDeleteAccountModal),
  { ssr: false },
);

export interface ConfiguracionFormProps { configuracion: ConfigType; initialTab?: ConfigTab; }

function ConfiguracionUsuariosConPermiso(props: ConfiguracionTabUsuariosProps) {
  const { data: personalData, isLoading: personalLoading } = usePersonal(true);
  const { data: profData, isLoading: profLoading } = useProfesionales();
  const createPersonal = useCreatePersonal();
  const updatePersonal = useUpdatePersonal();

  const handleAdd: ConfiguracionTabUsuariosProps["onAddPersonal"] = async (payload) => {
    try {
      await createPersonal.mutateAsync(payload);
      notify.success("Usuario agregado", "El miembro fue vinculado al equipo.");
    } catch (err: unknown) {
      notify.error(err, "No se pudo agregar al usuario.");
      throw err;
    }
  };
  const handleUpdate: ConfiguracionTabUsuariosProps["onUpdatePersonal"] = async (payload) => {
    try {
      await updatePersonal.mutateAsync(payload);
      notify.success("Equipo actualizado", "Los cambios del miembro fueron guardados.");
    } catch (err: unknown) {
      notify.error(err, "No se pudo actualizar al miembro.");
    }
  };

  return (
    <ConfiguracionTabUsuarios
      {...props}
      personal={personalData?.personal}
      profesionales={profData?.profesionales}
      isLoading={Boolean(personalLoading && profLoading && !personalData && !profData)}
      onAddPersonal={handleAdd}
      onUpdatePersonal={handleUpdate}
    />
  );
}

export function ConfiguracionForm({ configuracion, initialTab = "perfil" }: ConfiguracionFormProps) {
  const { data: authData } = useAuthMe();
  const capabilities = authData?.access?.capabilities ?? [];
  const canReadBilling = capabilities.includes("billing:read");
  const canReadStaff = capabilities.includes("staff:read");
  const canWriteStaff = capabilities.includes("staff:write");

  const form = useConfiguracionForm(configuracion, initialTab);
  const { data: suscripcionData } = useSuscripcion(canReadBilling && form.activeTab === "suscripcion");
  const { data: sucursalesData } = useSucursales();
  const accountEmail = authData?.user?.email ?? "";
  const portal = useConfiguracionPortal(configuracion.slug, accountEmail);

  const isEditableTab = form.activeTab === "perfil" || form.activeTab === "politicas";
  const suscripcion = suscripcionData?.data.suscripcion ?? authData?.suscripcion;
  const sucursalesUsadas = suscripcionData?.data.sucursales_creadas ?? 1;
  const sucursalesLimite = suscripcionData?.data.sucursales_limite ?? suscripcion?.limite_sucursales ?? 1;
  const usuariosProps: ConfiguracionTabUsuariosProps = {
    ownerNombres: authData?.perfil?.nombres,
    ownerApellidos: authData?.perfil?.apellidos,
    ownerEmail: authData?.user?.email,
    sucursales: sucursalesData?.sucursales,
    canWriteStaff,
  };

  return (
    <div className="space-y-6">
      <ConfiguracionHeader onSave={() => form.handleSave()} isSaving={form.isSaving} isFormValid={form.isFormValid} showSave={isEditableTab} />
      <ConfiguracionTabs activeTab={form.activeTab} onChangeTab={form.setActiveTab} />

      <form onSubmit={isEditableTab ? form.handleSave : (e) => e.preventDefault()} className="space-y-6">
        {form.activeTab === "perfil" && (
          <div className="space-y-6">
            <ConfiguracionTabPortal slug={configuracion.slug} copied={portal.copied} onCopyLink={portal.handleCopyLink} portalColorAcento={form.portalColorAcento} onChangePortalAccent={form.setPortalColorAcento} />
            <ConfiguracionTabNegocio negocioId={authData?.negocio?.id} {...form} />
            <ConfiguracionTabSeguridad accountEmail={accountEmail} deletingAccount={portal.deletingAccount} onRequestDelete={() => portal.setDeleteDialogOpen(true)} />
          </div>
        )}

        {form.activeTab === "politicas" && <ConfiguracionTabPoliticas {...form} />}
        {form.activeTab === "usuarios" &&
          (canReadStaff ? <ConfiguracionUsuariosConPermiso {...usuariosProps} /> : <ConfiguracionTabUsuarios {...usuariosProps} />)}
        {form.activeTab === "plantillas" && (
          <ConfiguracionTabRecordatorios sucursalNombre={sucursalesData?.sucursales?.[0]?.nombre || "Sucursal Principal"} nombreNegocio={form.nombreNegocio} slug={configuracion.slug} accountEmail={accountEmail} />
        )}
        {form.activeTab === "suscripcion" && (
          <ConfiguracionTabSuscripcion
            planNombre={suscripcion?.plan_nombre || "Gratuito"}
            estadoSuscripcion={suscripcion?.estado}
            estaVencida={suscripcionData?.data.esta_vencida}
            customerExternalId={suscripcion?.customer_external_id}
            sucursalesUsadas={sucursalesUsadas}
            sucursalesLimite={sucursalesLimite}
            portalLoading={portal.portalLoading}
            onOpenStripePortal={portal.handleOpenStripePortal}
            intervaloPlan={portal.intervaloPlan}
            onChangeIntervalo={portal.setIntervaloPlan}
            upgradingPlan={portal.upgradingPlan}
            onSelectPlan={portal.handleCambiarPlan}
          />
        )}

        {isEditableTab && (
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <Button type="submit" variant="primary" isLoading={form.isSaving} disabled={!form.isFormValid}>
              <Save className="w-4 h-4" />
              <span>Guardar cambios</span>
            </Button>
          </div>
        )}
      </form>
      {portal.deleteDialogOpen ? (
        <ConfiguracionDeleteAccountModal
          isOpen={portal.deleteDialogOpen}
          accountEmail={accountEmail}
          isLoading={portal.deletingAccount}
          onCancel={() => portal.setDeleteDialogOpen(false)}
          onConfirm={portal.handleDeleteAccount}
        />
      ) : null}
    </div>
  );
}
