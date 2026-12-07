import "@/app/(landing)/landing.css";
import { LandingLanguageProvider } from "@/components/landing/LandingLanguageContext";
import { Navbar } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { SocialProofMarquee } from "@/components/landing/SocialProofMarquee";
import { PricingSection } from "@/components/landing/PricingSection";
import { FAQSection } from "@/components/landing/FAQSection";
import { CTASection } from "@/components/landing/CTASection";
import { Footer } from "@/components/landing/Footer";
import { BenefitsSection } from "@/components/beneficios";
import type { Language } from "@/lib/landing-i18n";
import { getRequestCookiesOrNull } from "@/lib/query/ssr-prefetch";

function LandingShell({ lang }: { lang: Language }) {
  return (
    <LandingLanguageProvider initialLang={lang}>
      <div className="min-h-screen bg-paper text-ink selection:bg-grape selection:text-paper font-sans">
        <Navbar />
        <main id="main-content">
          <HeroSection lang={lang} />
          <HowItWorksSection lang={lang} />
          <FeaturesSection lang={lang} />
          <BenefitsSection lang={lang} />
          <SocialProofMarquee lang={lang} />
          <PricingSection />
          <FAQSection lang={lang} />
          <CTASection lang={lang} />
        </main>
        <Footer lang={lang} />
      </div>
    </LandingLanguageProvider>
  );
}

async function LandingHydratedPage() {
  const cookieStore = await getRequestCookiesOrNull();
  const lang: Language = cookieStore?.get("agendur_lang")?.value === "en" ? "en" : "es";
  return <LandingShell lang={lang} />;
}

export default function LandingPage() {
  if (!getRequestCookiesOrNull()) {
    return <LandingShell lang="es" />;
  }
  return <LandingHydratedPage />;
}
