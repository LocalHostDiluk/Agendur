"use client";

import { useEffect, useState } from "react";
import type { ShellSucursal } from "@/lib/utils/shell-navigation";

const BRANCH_STORAGE_KEY = "agendur_selected_sucursal_id";
const BRANCH_CHANGE_EVENT = "agendur:branch-change";

export function readStoredBranchRaw(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(BRANCH_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function normalizeBranchFilterId(raw: string | null | undefined): string {
  return !raw || raw === "todas" ? "" : raw;
}

export function subscribeBranchChange(onChange: (raw: string) => void): () => void {
  if (typeof window === "undefined" || typeof window.addEventListener !== "function") return () => {};
  const handleSync = (event?: Event) => {
    const detailId = (event as CustomEvent<{ sucursalId?: string }> | undefined)?.detail?.sucursalId;
    onChange(typeof detailId === "string" ? detailId : readStoredBranchRaw());
  };
  window.addEventListener(BRANCH_CHANGE_EVENT, handleSync);
  window.addEventListener("storage", handleSync);
  return () => {
    window.removeEventListener(BRANCH_CHANGE_EVENT, handleSync);
    window.removeEventListener("storage", handleSync);
  };
}

export function useSelectedBranchId(): string {
  const [branchId, setBranchId] = useState<string>(() => normalizeBranchFilterId(readStoredBranchRaw()));
  useEffect(() => subscribeBranchChange((raw) => setBranchId(normalizeBranchFilterId(raw))), []);
  return branchId;
}

export function useShellBranch(sucursales: ShellSucursal[], nombreNegocio: string) {
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [selectedSucursalId, setSelectedSucursalId] = useState<string>(readStoredBranchRaw);

  useEffect(() => subscribeBranchChange((raw) => setSelectedSucursalId(raw)), []);

  useEffect(() => {
    if (!branchDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement | null)?.closest("[data-branch-selector]")) setBranchDropdownOpen(false);
    };
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, [branchDropdownOpen]);

  const handleSelectSucursal = (id: string) => {
    setSelectedSucursalId(id);
    setBranchDropdownOpen(false);
    try {
      localStorage.setItem(BRANCH_STORAGE_KEY, id);
      window.dispatchEvent(new CustomEvent(BRANCH_CHANGE_EVENT, { detail: { sucursalId: id } }));
    } catch {}
  };

  const hasMultipleBranches = sucursales.length > 1;
  const matchedSucursal = sucursales.find((s) => s.id === selectedSucursalId);
  const isAllBranches =
    hasMultipleBranches && (selectedSucursalId === "todas" || selectedSucursalId === "" || !matchedSucursal);
  const activeSucursal = isAllBranches ? undefined : matchedSucursal || sucursales[0];
  const activeSucursalName = isAllBranches
    ? "Todas las sedes"
    : activeSucursal?.nombre || (sucursales.length === 0 ? nombreNegocio : "Sucursal Principal");

  return {
    branchDropdownOpen, setBranchDropdownOpen,
    selectedSucursalId: isAllBranches ? "todas" : activeSucursal?.id || selectedSucursalId,
    isAllBranches, handleSelectSucursal, activeSucursal, activeSucursalName,
  };
}
