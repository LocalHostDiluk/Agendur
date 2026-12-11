export const LOYALTY_CYCLE_MAX = 10 as const;

export type LoyaltyReward = {
  visitas: number;
  discountPercent: number;
  label: string;
  isFreeSession: boolean;
};

export function getLoyaltyDiscountPercent(visitasCiclo: number): number {
  if (visitasCiclo >= 10) return 100;
  if (visitasCiclo >= 7) return 15;
  if (visitasCiclo >= 5) return 5;
  return 0;
}

export function getLoyaltyReward(visitasCiclo: number): LoyaltyReward {
  const discountPercent = getLoyaltyDiscountPercent(visitasCiclo);
  return {
    visitas: visitasCiclo,
    discountPercent,
    label:
      discountPercent === 100
        ? "Sesión gratis"
        : discountPercent > 0
          ? `${discountPercent}% de descuento`
          : "Sin descuento aún",
    isFreeSession: discountPercent === 100,
  };
}

export function getNextLoyaltyMilestone(visitasCiclo: number): number | null {
  if (visitasCiclo < 5) return 5;
  if (visitasCiclo < 7) return 7;
  if (visitasCiclo < 10) return 10;
  return null;
}

export function nextVisitsAfterValidation(current: number): number {
  const safe = Number.isFinite(current) ? Math.max(0, Math.min(10, Math.trunc(current))) : 0;
  return safe >= LOYALTY_CYCLE_MAX ? 1 : safe + 1;
}
