"use client";

import { useLandingLanguage } from "./LandingLanguageContext";

export function FooterLanguageSwitch() {
  const { lang, setLang, t } = useLandingLanguage();

  return (
    <div
      className="mt-6 inline-flex border border-paper/40"
      aria-label={t.footer.langLabel}
    >
      {(["es", "en"] as const).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => setLang(option)}
          aria-pressed={lang === option}
          className={`px-3 py-2 text-xs font-bold ${lang === option ? "bg-paper text-ink" : "text-paper hover:text-flame"}`}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
