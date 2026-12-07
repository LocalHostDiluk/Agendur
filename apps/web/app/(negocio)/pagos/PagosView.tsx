"use client";

import dynamic from "next/dynamic";
import { PagosHeaderBanner } from "@/components/negocio/pagos/PagosHeaderBanner";
import { PagosKpiGrid } from "@/components/negocio/pagos/PagosKpiGrid";
import { PagosFilterBar } from "@/components/negocio/pagos/PagosFilterBar";
import { PagosDesktopTable } from "@/components/negocio/pagos/PagosDesktopTable";
import { PagosMobileList } from "@/components/negocio/pagos/PagosMobileList";
import { usePagosFilters } from "@/lib/hooks/use-pagos-filters";

const PagosReceiptModal = dynamic(
  () => import("@/components/negocio/pagos/PagosReceiptModal").then((mod) => mod.PagosReceiptModal),
  { ssr: false },
);

export function PagosView() {
  const {
    searchTerm,
    setSearchTerm,
    estadoFilter,
    setEstadoFilter,
    metodoFilter,
    setMetodoFilter,
    selectedTx,
    setSelectedTx,
    transaccionesFiltradas,
    totalCount,
    resetFilters,
  } = usePagosFilters();

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <PagosHeaderBanner />

      <PagosKpiGrid />

      <PagosFilterBar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        estadoFilter={estadoFilter}
        onEstadoChange={setEstadoFilter}
        metodoFilter={metodoFilter}
        onMetodoChange={setMetodoFilter}
      />

      {/* Tabla de Transacciones Desktop (§5.5) / Cards Mobile (§8) */}
      <div className="rounded-2xl bg-surface border border-border overflow-hidden shadow-xs panel-section-deferred">
        <PagosDesktopTable
          transacciones={transaccionesFiltradas}
          onSelectTx={setSelectedTx}
          onResetFilters={resetFilters}
        />

        <PagosMobileList
          transacciones={transaccionesFiltradas}
          totalCount={totalCount}
          onSelectTx={setSelectedTx}
        />
      </div>

      {selectedTx ? (
        <PagosReceiptModal
          selectedTx={selectedTx}
          onClose={() => setSelectedTx(null)}
        />
      ) : null}
    </div>
  );
}
