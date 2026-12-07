import { OnboardingTicketBanner } from "@/components/negocio/onboarding/OnboardingTicketBanner";
import { SkeletonBlock, SkeletonText } from "@/components/ui/Skeleton";

export function OnboardingLoading() {
  return (
    <div
      className="mx-auto max-w-3xl space-y-6"
      aria-busy="true"
      aria-label="Cargando datos del negocio"
    >
      <OnboardingTicketBanner />

      {[1, 2, 3].map((section) => (
        <div
          key={section}
          className="bg-surface border border-border rounded-[var(--radius-md)] p-6 shadow-2xs grid gap-4 sm:grid-cols-2"
        >
          <SkeletonText className="w-36 h-5 sm:col-span-2" />
          {[1, 2, 3, 4].map((field) => (
            <div key={field} className="space-y-1.5">
              <SkeletonText className="w-28 h-3.5" />
              <SkeletonBlock className="h-[38px] w-full rounded-[var(--radius-md)]" />
            </div>
          ))}
        </div>
      ))}

      <SkeletonBlock className="h-10 w-48 rounded-[var(--radius-md)]" />
    </div>
  );
}

export default OnboardingLoading;
