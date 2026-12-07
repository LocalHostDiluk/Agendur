import React from "react";
import Link from "next/link";
import { landingCopy, type Language } from "@/lib/landing-i18n";

export function CTASection({ lang = "es" }: { lang?: Language } = {}) {
  const t = landingCopy[lang];

  return (
    <section className="landing-section-deferred bg-ink py-20 text-paper md:py-28">
      <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="mx-auto max-w-4xl font-bricolage text-5xl font-bold leading-[.98] tracking-tight text-balance sm:text-6xl md:text-7xl">
          {t.cta.title}
        </h2>
        <Link
          href="/register"
          className="mt-9 inline-flex bg-flame px-6 py-4 font-semibold text-ink [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_14px),calc(100%_-_14px)_100%,0_100%,0_14px,14px_0)] hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-flame focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
        >
          {t.cta.button}
        </Link>
      </div>
    </section>
  );
}
