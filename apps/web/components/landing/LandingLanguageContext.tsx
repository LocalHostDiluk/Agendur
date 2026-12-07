"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { Language, landingCopy } from "@/lib/landing-i18n";

interface LandingLanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (typeof landingCopy)["es"];
}

const LandingLanguageContext = createContext<
  LandingLanguageContextType | undefined
>(undefined);

export function LandingLanguageProvider({
  children,
  initialLang = "es",
}: {
  children: React.ReactNode;
  initialLang?: Language;
}) {
  const router = useRouter();
  const lang = useSyncExternalStore<Language>(
    (onChange) => {
      window.addEventListener("storage", onChange);
      window.addEventListener("agendur-language", onChange);
      return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener("agendur-language", onChange);
      };
    },
    () => {
      try {
        const saved = localStorage.getItem("agendur_lang");
        if (saved === "en" || saved === "es") return saved;
      } catch {}
      return initialLang;
    },
    () => initialLang,
  );

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (newLang: Language) => {
    try {
      localStorage.setItem("agendur_lang", newLang);
      document.cookie = `agendur_lang=${newLang}; path=/; max-age=31536000; SameSite=Lax`;
      window.dispatchEvent(new Event("agendur-language"));
      router.refresh();
    } catch {}
  };

  const t = landingCopy[lang];

  return (
    <LandingLanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LandingLanguageContext.Provider>
  );
}

export function useLandingLanguage() {
  const context = useContext(LandingLanguageContext);
  if (!context) {
    throw new Error(
      "useLandingLanguage must be used within a LandingLanguageProvider",
    );
  }
  return context;
}
