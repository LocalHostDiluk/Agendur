"use client";

import { useEffect, useState } from "react";
import type { ShellSucursal } from "@/lib/utils/shell-navigation";

const BRANCH_STORAGE_KEY = "agendur_selected_sucursal_id";
const BRANCH_CHANGE_EVENT = "agendur:branch-change";

export function useShellBranch(
  sucursales: ShellSucursal[],
  nombreNegocio: string,
) {
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [selectedSucursalId, setSelectedSucursalId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem(BRANCH_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    const handleSync = () => {
      try {
        setSelectedSucursalId(localStorage.getItem(BRANCH_STORAGE_KEY) || "");
      } catch {}
    };

    window.addEventListener(BRANCH_CHANGE_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(BRANCH_CHANGE_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  useEffect(() => {
    if (!branchDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-branch-selector]")) {
        setBranchDropdownOpen(false);
      }
    };
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, [branchDropdownOpen]);

  const handleSelectSucursal = (id: string) => {
    setSelectedSucursalId(id);
    setBranchDropdownOpen(false);
    try {
      localStorage.setItem(BRANCH_STORAGE_KEY, id);
      window.dispatchEvent(
        new CustomEvent(BRANCH_CHANGE_EVENT, { detail: { sucursalId: id } }),
      );
    } catch {}
  };

  const hasMultipleBranches = sucursales.length > 1;
  const matchedSucursal = sucursales.find((s) => s.id === selectedSucursalId);
  const isAllBranches =
    hasMultipleBranches &&
    (selectedSucursalId === "todas" ||
      selectedSucursalId === "" ||
      !matchedSucursal);

  const activeSucursal = isAllBranches
    ? undefined
    : matchedSucursal || sucursales[0];

  const activeSucursalName = isAllBranches
    ? "Todas las sedes"
    : activeSucursal?.nombre ||
      (sucursales.length === 0 ? nombreNegocio : "Sucursal Principal");

  return {
    branchDropdownOpen,
    setBranchDropdownOpen,
    selectedSucursalId: isAllBranches
      ? "todas"
      : activeSucursal?.id || selectedSucursalId,
    isAllBranches,
    handleSelectSucursal,
    activeSucursal,
    activeSucursalName,
  };
}
