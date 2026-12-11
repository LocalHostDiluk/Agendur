"use client";

import { useState } from "react";
import { PagosHeaderBanner } from "@/components/negocio/pagos/PagosHeaderBanner";
import { PagosTransaccionesTab } from "@/components/negocio/pagos/PagosTransaccionesTab";
import { PagosFidelidadTab } from "@/components/negocio/pagos/PagosFidelidadTab";
import { PagosConnectCard } from "@/components/negocio/pagos/PagosConnectCard";

type Tab = "transacciones" | "fidelidad";

export function PagosView() {
  const [tab, setTab] = useState<Tab>("transacciones");
  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <PagosHeaderBanner />
      <PagosConnectCard />
      <div className="flex gap-1 border-b border-border" role="tablist" aria-label="Pagos y fidelidad">
        {([
          { id: "fidelidad", label: "Fidelidad" },
          { id: "transacciones", label: "Transacciones" },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === item.id
                ? "border-grape text-grape"
                : "border-transparent text-text-secondary hover:text-text-primary"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === "fidelidad" ? <PagosFidelidadTab /> : <PagosTransaccionesTab />}
    </div>
  );
}
