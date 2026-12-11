"use client";

import { CreditCard, ExternalLink } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { usePagosConnect } from "@/lib/hooks/use-pagos-connect";
import { ApiClientError } from "@/lib/query/api-client";

export function PagosConnectCard() {
  const { estado, redirigiendo, abrir } = usePagosConnect();
  const data = estado.data;
  const listo = Boolean(data?.cobrosHabilitados && data?.pagosHabilitados);
  // Solo el dueño administra la cuenta de cobros.
  if (estado.error instanceof ApiClientError && estado.error.status === 403) return null;

  return (
    <Card className="p-5 sm:p-6 gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-grape/10 p-2.5 text-grape shrink-0" aria-hidden="true">
          <CreditCard className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-text-primary">Cuenta de cobros con Stripe</h2>
            {data && (
              <Badge variant={listo ? "success" : data.conectado ? "warning" : "neutral"} size="sm">
                {listo ? "Activa" : data.conectado ? "Pendiente de completar" : "Sin conectar"}
              </Badge>
            )}
          </div>
          <p className="text-sm text-text-secondary max-w-2xl">
            {estado.isError
              ? "No se pudo consultar el estado de tu cuenta de cobros. Intenta de nuevo más tarde."
              : listo
                ? "Tu negocio ya puede recibir anticipos con tarjeta. Stripe deposita los fondos en tu cuenta bancaria."
                : data?.conectado
                  ? "Stripe necesita más datos antes de habilitar cobros y depósitos. Continúa el registro para terminar."
                  : "Conecta una cuenta de Stripe para cobrar anticipos con tarjeta. El registro lo hace Stripe y toma unos minutos."}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        {data?.conectado && (
          <Button
            variant="secondary"
            isLoading={redirigiendo === "panel"}
            disabled={redirigiendo !== null}
            onClick={() => abrir("panel")}
            className="gap-2"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            Abrir panel de Stripe
          </Button>
        )}
        {!listo && (
          <Button
            isLoading={redirigiendo === "onboarding" || estado.isLoading}
            disabled={redirigiendo !== null || estado.isLoading || estado.isError}
            onClick={() => abrir("onboarding")}
          >
            {data?.conectado ? "Continuar registro" : "Conectar con Stripe"}
          </Button>
        )}
      </div>
    </Card>
  );
}
