"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateServicio } from "./use-negocio-mutations";
import { useConfirmDialog } from "./use-confirm-dialog";
import { apiFetch } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";
import type { Sucursal, Servicio } from "@/lib/types";

interface UseSucursalesMutationsParams {
  refetchSucursales: () => unknown;
  refetchServicios: () => unknown;
}

export function useSucursalesMutations({ refetchSucursales, refetchServicios }: UseSucursalesMutationsParams) {
  const queryClient = useQueryClient();
  const [updatingBranchId, setUpdatingBranchId] = useState<string | null>(null);
  const [updatingServiceId, setUpdatingServiceId] = useState<string | null>(null);
  const confirmDialog = useConfirmDialog();
  const updateServicio = useUpdateServicio();

  const handleToggleSucursalActiva = async (suc: Sucursal) => {
    try {
      setUpdatingBranchId(suc.id);
      await apiFetch<{ sucursal: Sucursal }>("/api/negocio/sucursales", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: suc.id, activa: !suc.activa }),
      });
      await queryClient.invalidateQueries({ queryKey: ["negocio", "sucursales"] });
      refetchSucursales();
      notify.success(
        !suc.activa ? "Sucursal activada" : "Sucursal pausada",
        !suc.activa ? "La sucursal vuelve a recibir citas." : "La sucursal quedó pausada en el portal.",
      );
    } catch (err: unknown) {
      notify.error(err, "No se pudo actualizar la sucursal.");
    } finally {
      setUpdatingBranchId(null);
    }
  };

  const handleToggleServicioActivo = async (id: string, activoActual: boolean) => {
    try {
      setUpdatingServiceId(id);
      await updateServicio.mutateAsync({ id, activo: !activoActual });
      notify.success(
        !activoActual ? "Servicio activado" : "Servicio pausado",
        !activoActual ? "El servicio vuelve a estar disponible para reservas." : "El servicio ya no aparecerá en el portal de clientes.",
      );
    } catch (err: unknown) {
      notify.error(err, "No se pudo actualizar el servicio.");
    } finally {
      setUpdatingServiceId(null);
    }
  };

  const handleDeleteSucursal = async (suc: Sucursal) => {
    const ok = await confirmDialog.confirm({
      type: "eliminar_sucursal", level: 2, targetName: suc.nombre, verificationText: suc.nombre,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/negocio/sucursales?id=${encodeURIComponent(suc.id)}`, { method: "DELETE" });
      notify.success("Sucursal eliminada", `La sucursal "${suc.nombre}" ha sido eliminada.`);
      refetchSucursales();
    } catch (err: unknown) {
      notify.error(err, "No se pudo eliminar la sucursal.");
    }
  };

  const handleDeleteServicio = async (serv: Servicio) => {
    const ok = await confirmDialog.confirm({
      type: "eliminar_servicio", level: 2, targetName: serv.nombre, verificationText: serv.nombre,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/negocio/servicios?id=${encodeURIComponent(serv.id)}`, { method: "DELETE" });
      notify.success("Servicio eliminado", `El servicio "${serv.nombre}" ha sido eliminado.`);
      refetchServicios();
    } catch (err: unknown) {
      notify.error(err, "No se pudo eliminar el servicio.");
    }
  };

  return {
    updatingBranchId, updatingServiceId, dialogProps: confirmDialog.dialogProps,
    handleToggleSucursalActiva, handleToggleServicioActivo, handleDeleteSucursal, handleDeleteServicio,
  };
}
