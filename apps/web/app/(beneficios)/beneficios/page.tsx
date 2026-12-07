import type { Metadata } from "next";
import "@/app/(landing)/landing.css";
import { BenefitsSection } from "@/components/beneficios";
import { Footer } from "@/components/landing/Footer";
import { LandingLanguageProvider } from "@/components/landing/LandingLanguageContext";
import { Navbar } from "@/components/landing/Navbar";
import type { Language } from "@/lib/landing-i18n";
import { getRequestCookiesOrNull } from "@/lib/query/ssr-prefetch";

export const metadata: Metadata = {
  title: "Beneficios | Agendur",
  description:
    "Agenda sin empalmes, catálogo con precio, autoservicio del cliente, roles por persona e historial que no se pierde.",
};

function BeneficiosShell({ lang }: { lang: Language }) {
  return (
    <LandingLanguageProvider initialLang={lang}>
      <div className="flex min-h-screen flex-col bg-paper text-ink">
        <Navbar />
        <main className="flex-1">
          <BenefitsSection lang={lang} deferRender={false} />
        </main>
        <Footer lang={lang} />
      </div>
    </LandingLanguageProvider>
  );
}

async function BeneficiosHydratedPage() {
  const cookieStore = await getRequestCookiesOrNull();
  const lang: Language = cookieStore?.get("agendur_lang")?.value === "en" ? "en" : "es";
  return <BeneficiosShell lang={lang} />;
}

export default function BeneficiosPage() {
  if (!getRequestCookiesOrNull()) {
    return <BeneficiosShell lang="es" />;
  }
  return <BeneficiosHydratedPage />;
}
