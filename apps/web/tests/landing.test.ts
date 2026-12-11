import { describe, it, expect, mock } from "bun:test";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Mock next/navigation for isolated test execution
mock.module("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: mock(),
    replace: mock(),
    prefetch: mock(),
    back: mock(),
    forward: mock(),
    refresh: mock(),
  }),
}));

import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { LandingLanguageProvider } from "@/components/landing/LandingLanguageContext";
import { Navbar } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { SocialProofMarquee } from "@/components/landing/SocialProofMarquee";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { BenefitsSection } from "@/components/beneficios/BenefitsSection";
import { BenefitCard } from "@/components/beneficios/BenefitCard";
import { PricingSection } from "@/components/landing/PricingSection";
import { FAQSection } from "@/components/landing/FAQSection";
import { CTASection } from "@/components/landing/CTASection";
import { Footer } from "@/components/landing/Footer";
import { landingCopy } from "@/lib/landing-i18n";
import { CalendarRange } from "lucide-react";
import LandingPage from "@/app/(landing)/page";
import TermsPage, { metadata as termsMetadata } from "@/app/(landing)/legal/terminos/page";
import PrivacyPage, { metadata as privacyMetadata } from "@/app/(landing)/legal/privacidad/page";
import { validarPayloadRegistro } from "@/lib/backend/auth/validar-registro";

// Helper to wrap with ThemeProvider & LandingLanguageProvider
function renderWithTheme(component: React.ReactElement) {
  return renderToStaticMarkup(
    React.createElement(
      LandingLanguageProvider,
      null,
      React.createElement(ThemeProvider, null, component),
    ),
  );
}

describe("Landing Page Agendur - Sistema Risográfico y Ticket de Turno", () => {
  describe("1. Navbar Component", () => {
    it("renderiza navegación corporativa con logotipo Agendur y enlaces", () => {
      const html = renderWithTheme(React.createElement(Navbar));
      expect(html).toContain("Agendur");
      expect(html).toContain("Producto");
      expect(html).toContain("Precios");
      expect(html).toContain("Beneficios");
      expect(html).toContain("Para tu negocio");
      expect(html).toContain("Contacto");
      expect(html).toContain('href="#main-content"');
      expect(html).toContain('href="/#como-funciona"');
      expect(html).toContain('href="/#precios"');
      expect(html).toContain('href="/#beneficios"');
      expect(html).toContain('href="/#diferenciadores"');
      expect(html).toContain('href="/#contacto"');

      const navbarSource = readFileSync(
        new URL("../components/landing/Navbar.tsx", import.meta.url),
        "utf8",
      );
      expect(navbarSource).not.toContain("FloatingNavbarWithCta");
    });

    it("incluye selector de idioma ES/EN y enlace a iniciar sesión", () => {
      const html = renderWithTheme(React.createElement(Navbar));
      expect(html).toContain("ES");
      expect(html).toContain("EN");
      expect(html).toContain('href="/login"');
      expect(html).toContain("Iniciar sesión");
    });

    it("incluye botón CTA Reclama tus 14 días gratis con enlace a registro", () => {
      const html = renderWithTheme(React.createElement(Navbar));
      expect(html).toContain("Reclama tus 14 días gratis");
      expect(html).toContain('href="/register"');
    });
  });

  describe("2. HeroSection Component", () => {
    it("renderiza titular principal y subtítulo de la marca", () => {
      const html = renderWithTheme(React.createElement(HeroSection));
      expect(html).toContain("Deja de perseguir citas. Que te busquen a ti.");
      expect(html).toContain(
        "Agendur organiza tu negocio, tus sucursales y tus recordatorios",
      );
    });

    it("incluye llamada a la acción sin requerimiento de tarjeta", () => {
      const html = renderWithTheme(React.createElement(HeroSection));
      expect(html).toContain("Reclama tus 14 días gratis");
      expect(html).toContain("Sin tarjeta.");
      expect(html).toContain("Ve cómo funciona");
    });

    it("incluye ticket de turno interactivo con detalles de servicio", () => {
      const html = renderWithTheme(React.createElement(HeroSection));
      expect(html).toContain("Ticket de turno");
      expect(html).toContain("Corte &amp; Barba Master · Sucursal Centro");
      expect(html).toContain("Mateo Silva");
      expect(html).toContain("Confirmado");
    });
  });

  describe("3. HowItWorksSection Component", () => {
    it("renderiza los tres pasos con iconos de industrias", () => {
      const html = renderWithTheme(React.createElement(HowItWorksSection));
      expect(html).toContain("Cómo funciona");
      expect(html).toContain("Registra tu negocio");
      expect(html).toContain("Comparte tu link");
      expect(html).toContain("Agendur les recuerda por ti");
      expect(html).toContain("Clínica");
      expect(html).toContain("Barbería");
      expect(html).toContain("Spa");
    });
  });

  describe("4. FeaturesSection Component", () => {
    it("renderiza bento grid con portal público y diferenciadores clave", () => {
      const html = renderWithTheme(React.createElement(FeaturesSection));
      expect(html).toContain('id="diferenciadores"');
      expect(html).toContain("Tu negocio, tu link");
      expect(html).toContain("Hecho para operar");
      expect(html).toContain("Todo cae en su lugar.");
      expect(html).toContain("Multi-sucursal, un solo panel");
      expect(html).toContain("WhatsApp/SMS que sí llegan");
      expect(html).toContain("Cobra un anticipo, no pierdas el lugar");
    });
  });

  describe("4b. BenefitsSection y BenefitCard Components", () => {
    it("renderiza id=\"beneficios\", copy profesional en español y sin texto de prueba ni ${shape} literal", () => {
      const html = renderWithTheme(React.createElement(BenefitsSection));
      expect(html).toContain('id="beneficios"');
      expect(html).toContain("Todo lo que ya tienes, funcionando a la vez.");
      expect(html).toContain("Cada quien ve solo lo suyo");
      expect(html).not.toContain("dice DJ");
      expect(html).not.toContain("${shape}");
    });

    it("aplica clases de clip-path y md:col-span-2 en la última tarjeta", () => {
      const html = renderWithTheme(React.createElement(BenefitsSection));
      expect(html).toContain("[clip-path:polygon(");
      expect(html).toContain("md:col-span-2");

      const singleCardHtml = renderToStaticMarkup(
        React.createElement(BenefitCard, {
          item: landingCopy.es.benefits.cards[0],
          icon: CalendarRange,
          index: 0,
          shape: "[clip-path:polygon(0_0,100%_0,100%_100%,0_100%)] md:col-span-2",
        }),
      );
      expect(singleCardHtml).toContain(
        "[clip-path:polygon(0_0,100%_0,100%_100%,0_100%)]",
      );
      expect(singleCardHtml).toContain("md:col-span-2");
      expect(singleCardHtml).not.toContain("${shape}");
    });
  });

  describe("5. SocialProofMarquee Component", () => {
    it("renderiza capacidades verificables y tickets risográficos sin placeholder de foto", () => {
      const html = renderWithTheme(React.createElement(SocialProofMarquee));
      expect(html).toContain("24/7");
      expect(html).toContain("portal de reservas en línea");
      expect(html).toContain("Multi-sede");
      expect(html).toContain("horarios y equipo por sucursal");
      expect(html).toContain("0 empalmes");
      expect(html).toContain("bloqueo automático de turnos");
      expect(html).toContain("#AG-01");
      expect(html).toContain("#AG-02");
      expect(html).toContain("#AG-03");
      expect(html).toContain("Mariana Torres");
      expect(html).toContain("Iván Salas");
      expect(html).toContain("Sofía Méndez");
      expect(html).toContain("Clínica San Lucas");
      expect(html).toContain("Barbería El Galgo");
      expect(html).not.toContain("+500");
      expect(html).not.toContain("-30%");
      expect(html).not.toContain("12,000+");
      expect(html).not.toContain("Foto pendiente");
      expect(html).not.toContain("Photo pending");

      expect(landingCopy.en.socialProof.metrics.map((m) => m.value)).toEqual([
        "24/7",
        "Multi-branch",
        "0 overlaps",
      ]);
      expect("pricing" in landingCopy.es).toBe(false);
      expect("pricing" in landingCopy.en).toBe(false);
      expect("testimonials" in landingCopy.es.socialProof).toBe(false);
      expect("testimonials" in landingCopy.en.socialProof).toBe(false);
    });
  });

  describe("6. PricingSection Component", () => {
    it("renderiza los 3 tickets de planes y el toggle de periodos simétrico", () => {
      const html = renderWithTheme(React.createElement(PricingSection));
      expect(html).toContain('id="precios"');
      expect(html).toContain("03 / Precios claros");
      expect(html).toContain("Un plan que sí te queda.");
      expect(html).toContain("Starter");
      expect(html).toContain("Pro");
      expect(html).toContain("Business");
      expect(html).toContain("Mensual");
      expect(html).toContain("Anual");
      expect(html).toContain("-20%");
      expect(html).toContain("price-toggle");
      expect(html).toContain("<strong>159</strong>");
      expect(html).toContain("<strong>319</strong>");
      expect(html).toContain("Contacta al equipo");
      expect(html).toContain('href="#contacto"');
      expect(html).toContain('href="/register"');
    });
  });

  describe("7. FAQSection Component", () => {
    it("renderiza acordeón accesible con elementos nativos <details y <summary y respuestas en el HTML inicial para Ctrl+F", () => {
      const html = renderWithTheme(React.createElement(FAQSection));
      expect(html).toContain('id="faq"');
      expect(html).toContain("Preguntas frecuentes");
      expect(html).toContain("<details");
      expect(html).toContain("<summary");
      expect(html).toContain("¿Necesito tarjeta para probarlo?");
      expect(html).toContain(
        "¿Puedo tener varias sucursales con un solo plan?",
      );
      expect(html).toContain("¿Cómo llegan los recordatorios a mis clientes?");

      for (const answer of landingCopy.es.faq.items.map((i) => i.a)) {
        expect(html).toContain(answer);
      }
    });
  });

  describe("8. CTASection y Footer Component", () => {
    it("renderiza el bloque de llamada a la acción final", () => {
      const html = renderWithTheme(React.createElement(CTASection));
      expect(html).toContain("¿Seguimos perdiendo citas o las ordenamos?");
      expect(html).toContain("Reclama tus 14 días gratis");
    });

    it("renderiza el footer con enlaces corporativos y selector de idioma", () => {
      const html = renderWithTheme(React.createElement(Footer));
      expect(html).toContain("Agendur");
      expect(html).toContain('id="contacto"');
      expect(html).toContain('href="/#diferenciadores"');
      expect(html).toContain('href="/#como-funciona"');
      expect(html).toContain('href="/#contacto"');
      expect(html).toContain('href="/#beneficios"');
      expect(html).toContain('href="/legal/privacidad"');
      expect(html).toContain('href="/legal/terminos"');
      expect(html.indexOf('href="/#beneficios"')).toBeLessThan(html.indexOf("Legal"));
      expect(html).not.toContain("Seguridad");
      expect(html).toContain("Idioma:");
      expect(html).toContain("ES");
      expect(html).toContain("EN");
      expect(html).toContain("© 2026 Agendur Inc.");
    });
  });

  describe("9. LandingPage Complete Integration", () => {
    it("renderiza todas las secciones en el orden correcto", () => {
      const html = renderWithTheme(React.createElement(LandingPage));

      const posNav = html.indexOf("<header");
      const posMain = html.indexOf('<main id="main-content">');
      const posHero = html.indexOf("Deja de perseguir citas");
      const posHow = html.indexOf("Cómo funciona");
      const posFeatures = html.indexOf('id="diferenciadores"');
      const posProof = html.indexOf("Negocios que ya atienden sin perseguir citas.");
      const posPricing = html.indexOf('id="precios"');
      const posFaq = html.indexOf('id="faq"');
      const posFooter = html.indexOf("<footer");

      expect(posNav).toBeGreaterThan(-1);
      expect(posMain).toBeGreaterThan(posNav);
      expect(posHero).toBeGreaterThan(posMain);
      expect(posHow).toBeGreaterThan(posHero);
      expect(posFeatures).toBeGreaterThan(posHow);
      expect(posProof).toBeGreaterThan(posFeatures);
      expect(posPricing).toBeGreaterThan(posProof);
      expect(posFaq).toBeGreaterThan(posPricing);
      expect(posFooter).toBeGreaterThan(posFaq);
      expect(html).not.toContain("Foto pendiente");
    });
  });

  describe("10. Documentos Legales (/legal/terminos y /legal/privacidad) y validarPayloadRegistro", () => {
    it("renderiza /legal/terminos sin marcadores pendientes ni funciones no activas e indexable", () => {
      const html = renderWithTheme(React.createElement(TermsPage));
      expect(html).toContain("Versión Vigente v1.0 · Septiembre 2026");
      expect(html).toContain(
        "Consultas legales y de privacidad: soporte@agendur.app y privacidad@agendur.app.",
      );
      expect(html).toContain("Ciudad de México");
      expect(html).toContain("99.5%");
      expect(html).toContain("tres (3) meses");
      expect(html).toContain("soporte@agendur.app");
      expect(html).not.toContain("Por completar:");
      expect(html).not.toContain("Versión Preliminar");
      expect(html).not.toContain("cobro de anticipos en línea");
      expect(html).not.toContain("cobro de anticipos online");
      expect(html).not.toContain("recordatorios por WhatsApp");
      expect(html).not.toContain("tiempo real");
      expect(termsMetadata.robots).toEqual({ index: true, follow: true });
    });

    it("renderiza /legal/privacidad sin marcadores pendientes ni promesas de Realtime/WhatsApp e indexable", () => {
      const html = renderWithTheme(React.createElement(PrivacyPage));
      expect(html).toContain("Versión Vigente v1.0 · Septiembre 2026");
      expect(html).toContain(
        "Consultas legales y de privacidad: soporte@agendur.app y privacidad@agendur.app.",
      );
      expect(html).toContain("privacidad@agendur.app");
      expect(html).toContain("12 meses");
      expect(html).toContain("Ciudad de México");
      expect(html).toContain("LFPDPPP");
      expect(html).not.toContain("Por completar:");
      expect(html).not.toContain("Versión Preliminar");
      expect(html).not.toContain("tiempo real");
      expect(html).not.toContain("Realtime");
      expect(html).not.toContain("por WhatsApp");
      expect(privacyMetadata.robots).toEqual({ index: true, follow: true });
    });

    it("validarPayloadRegistro usa los fallbacks /legal/terminos y /legal/privacidad", () => {
      const source = readFileSync(
        new URL("../lib/backend/auth/validar-registro.ts", import.meta.url),
        "utf8",
      );
      expect(source).toContain('process.env.NEXT_PUBLIC_TERMS_URL || "/legal/terminos"');
      expect(source).toContain('process.env.NEXT_PUBLIC_PRIVACY_URL || "/legal/privacidad"');
      expect(source).not.toContain('|| "/terminos"');
      expect(source).not.toContain('|| "/privacidad"');

      const keys = [
        "NEXT_PUBLIC_TERMS_URL",
        "NEXT_PUBLIC_PRIVACY_URL",
        "NEXT_PUBLIC_TERMS_VERSION",
        "NEXT_PUBLIC_PRIVACY_VERSION",
      ] as const;
      const previous = keys.map((key) => process.env[key]);

      try {
        keys.forEach((key) => delete process.env[key]);
        const result = validarPayloadRegistro({
          email: "Admin@Agendur.app",
          password: "clave-segura-1234",
          confirmarPassword: "clave-segura-1234",
          nombres: "Ana",
          apellidos: "López",
          nombreComercial: "Studio Centro",
          giroComercial: "Barbería",
          telefono: "+52 55 1234 5678",
          rol: "Dueño",
          sucursales: "1",
          ciudad: "Ciudad de México",
          aceptaTerminos: true,
          aceptaPrivacidad: true,
          termsVersionAccepted: "v1",
          privacyVersionAccepted: "v1",
        });

        expect(result instanceof Response).toBe(false);
        if (!(result instanceof Response)) {
          expect(result.normalizedEmail).toBe("admin@agendur.app");
          expect(result.termsVersion).toBe("v1");
          expect(result.privacyVersion).toBe("v1");
        }
      } finally {
        keys.forEach((key, index) => {
          if (previous[index] === undefined) delete process.env[key];
          else process.env[key] = previous[index];
        });
      }
    });
  });
});
