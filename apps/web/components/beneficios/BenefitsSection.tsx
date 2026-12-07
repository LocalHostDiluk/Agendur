import React from "react";
import type { Language } from "@/lib/landing-i18n";
import { BenefitsCTA } from "./BenefitsCTA";
import { BenefitsGrid } from "./BenefitsGrid";
import { BenefitsHeader } from "./BenefitsHeader";

export function BenefitsSection({
  id = "beneficios",
  lang = "es",
  deferRender = true,
}: {
  id?: string;
  lang?: Language;
  deferRender?: boolean;
} = {}) {
  return (
    <section
      id={id}
      className={`${deferRender ? "landing-section-deferred " : ""}bg-paper py-20 text-ink lg:py-28`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <BenefitsHeader lang={lang} />
        <BenefitsGrid lang={lang} />
        <BenefitsCTA lang={lang} />
      </div>
    </section>
  );
}
