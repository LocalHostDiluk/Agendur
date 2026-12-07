import Link from "next/link";
import { landingCopy, type Language } from "@/lib/landing-i18n";

export function BenefitsCTA({ lang = "es" }: { lang?: Language } = {}) {
  const t = landingCopy[lang];

  return (
    <div className="mt-14 border-t-2 border-dashed border-ink/40 pt-10 text-center">
      <Link
        href="/register"
        className="inline-flex bg-ink px-6 py-4 font-semibold text-paper [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_14px),calc(100%_-_14px)_100%,0_100%,0_14px,14px_0)] hover:-translate-y-0.5"
      >
        {t.nav.cta}
      </Link>
    </div>
  );
}
