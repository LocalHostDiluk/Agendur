import Link from "next/link";
import { landingCopy, type Language } from "@/lib/landing-i18n";
import { FooterLanguageSwitch } from "./FooterLanguageSwitch";

export function Footer({ lang = "es" }: { lang?: Language } = {}) {
  const t = landingCopy[lang];
  const sections = [
    [
      t.footer.columns.product.title,
      t.footer.columns.product.links,
      "/#diferenciadores",
    ],
    [
      t.footer.columns.industries.title,
      t.footer.columns.industries.links,
      "/#como-funciona",
    ],
    [
      t.footer.columns.company.title,
      t.footer.columns.company.links,
      "/#contacto",
    ],
  ] as const;
  return (
    <footer id="contacto" className="scroll-mt-20 bg-ink text-paper">
      <div className="border-t border-dashed border-paper/35">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_repeat(4,1fr)] lg:px-8">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1 font-bricolage text-3xl font-bold tracking-tight"
            >
              <span className="grid size-8 place-items-center bg-grape text-paper [clip-path:polygon(0_0,100%_0,100%_72%,72%_100%,0_100%)]">
                A
              </span>
              gendur
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/60 text-pretty">
              {t.footer.tagline}
            </p>
            <FooterLanguageSwitch />
          </div>
          {sections.map(([heading, links, href], index) => (
            <div key={heading}>
              <h3 className="font-bricolage text-lg font-semibold">
                {heading}
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-paper/60">
                {links.map((link) => (
                  <li key={link}>
                    <Link href={href} className="hover:text-flame">
                      {link}
                    </Link>
                  </li>
                ))}
                {index === 0 && (
                  <li>
                    <Link href="/#beneficios" className="hover:text-flame">
                      {t.nav.benefits}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          ))}
          <div>
            <h3 className="font-bricolage text-lg font-semibold">
              {t.footer.columns.legal.title}
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-paper/60">
              <li>
                <Link href="/legal/privacidad" className="hover:text-flame">
                  {t.footer.columns.legal.links[0]}
                </Link>
              </li>
              <li>
                <Link href="/legal/terminos" className="hover:text-flame">
                  {t.footer.columns.legal.links[1]}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-paper/15 py-5 text-center text-xs text-paper/45">
        {t.footer.copyright}
      </div>
    </footer>
  );
}
