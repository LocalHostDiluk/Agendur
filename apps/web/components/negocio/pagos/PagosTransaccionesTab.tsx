"use client";

import dynamic from "next/dynamic";
import { PagosKpiGrid } from "@/components/negocio/pagos/PagosKpiGrid";
import { PagosFilterBar } from "@/components/negocio/pagos/PagosFilterBar";
import { PagosDesktopTable } from "@/components/negocio/pagos/PagosDesktopTable";
import { PagosMobileList } from "@/components/negocio/pagos/PagosMobileList";
import { usePagosFilters } from "@/lib/hooks/use-pagos-filters";

const PagosReceiptModal = dynamic(
  () => import("@/components/negocio/pagos/PagosReceiptModal").then((mod) => mod.PagosReceiptModal),
  { ssr: false },
);

export function PagosTransaccionesTab() {
  const {
    searchTerm, setSearchTerm, estadoFilter, setEstadoFilter, metodoFilter, setMetodoFilter,
    selectedTx, setSelectedTx, transaccionesFiltradas, totalCount, resetFilters,
  } = usePagosFilters();

  return (
    <div className="space-y-6">
      <PagosKpiGrid />
      <PagosFilterBar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        estadoFilter={estadoFilter}
        onEstadoChange={setEstadoFilter}
        metodoFilter={metodoFilter}
        onMetodoChange={setMetodoFilter}
      />
      <div className="rounded-2xl bg-surface border border-border overflow-hidden shadow-xs panel-section-deferred">
        <div className="px-4 py-3 border-b border-border bg-surface-alt/50 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-text-primary">Fidelidad de clientes</p>
            <p className="text-xs text-text-secondary">Registra visitas (5=5%, 7=15%, 10=sesión gratis) desde la pestaña Fidelidad.</p>
          </div>
        </div>
        <PagosDesktopTable transacciones={transaccionesFiltradas} onSelectTx={setSelectedTx} onResetFilters={resetFilters} />
        <PagosMobileList transacciones={transaccionesFiltradas} totalCount={totalCount} onSelectTx={setSelectedTx} />
      </div>
      {selectedTx ? <PagosReceiptModal selectedTx={selectedTx} onClose={() => setSelectedTx(null)} /> : null}
    </div>
  );
}
