import { landingCopy, type Language } from "@/lib/landing-i18n";

const testimonials = {
  es: [
    { folio: "#AG-01", initials: "MT", sector: "Estudio & salón", quote: "La agenda dejó de ser un chat infinito. Ahora el equipo sabe qué sigue y el cliente llega con todo claro.", name: "Mariana Torres", role: "Fundadora · Estudio Niebla" },
    { folio: "#AG-02", initials: "IS", sector: "Clínica", quote: "Los recordatorios nos devolvieron los sábados. Hay menos huecos y más tiempo para atender bien.", name: "Iván Salas", role: "Director · Clínica Origen" },
    { folio: "#AG-03", initials: "SM", sector: "Multi-sede", quote: "Abrimos una segunda sucursal sin volver a las hojas de cálculo. Cada persona ve justo la agenda que necesita.", name: "Sofía Méndez", role: "Operaciones · Casa Luma" },
  ],
  en: [
    { folio: "#AG-01", initials: "MT", sector: "Studio & salon", quote: "Scheduling stopped being an endless chat. The team knows what is next and every client arrives informed.", name: "Mariana Torres", role: "Founder · Estudio Niebla" },
    { folio: "#AG-02", initials: "IS", sector: "Clinic", quote: "Reminders gave our Saturdays back. There are fewer gaps and more time to serve people well.", name: "Iván Salas", role: "Director · Clínica Origen" },
    { folio: "#AG-03", initials: "SM", sector: "Multi-branch", quote: "We opened a second location without returning to spreadsheets. Everyone sees exactly the schedule they need.", name: "Sofía Méndez", role: "Operations · Casa Luma" },
  ],
} as const;

const shapes = [
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_28px),calc(100%_-_28px)_100%,0_100%)]",
  "[clip-path:polygon(28px_0,100%_0,100%_100%,0_100%,0_28px)]",
  "[clip-path:polygon(0_0,calc(100%_-_28px)_0,100%_28px,100%_100%,0_100%)]",
];

const avatarBadges = [
  "bg-grape text-paper",
  "bg-flame text-ink",
  "bg-mint text-ink",
];

export function SocialProofMarquee({ lang = "es" }: { lang?: Language } = {}) {
  const t = landingCopy[lang];
  return (
    <section className="landing-section-deferred bg-ink py-20 text-paper lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="max-w-4xl font-bricolage text-4xl font-bold leading-[.98] tracking-tight text-balance sm:text-5xl lg:text-6xl">
          {lang === "es"
            ? "Negocios que ya atienden sin perseguir citas."
            : "Businesses that no longer chase appointments."}
        </h2>

        <div className="my-12 grid border-y-2 border-dashed border-paper/60 md:grid-cols-3">
          {t.socialProof.metrics.map((metric) => (
            <p
              key={metric.value}
              className="p-6 text-center font-bricolage text-xl font-bold first:border-l-0 md:border-l md:border-dashed md:border-paper/40"
            >
              {metric.value} <span className="text-paper/70">{metric.label}</span>
            </p>
          ))}
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {testimonials[lang].map((item, index) => (
            <article key={item.name} className={`flex flex-col justify-between overflow-hidden bg-paper text-ink ${shapes[index]}`}>
              <div className="flex items-center justify-between gap-4 border-b-2 border-dashed border-ink/30 bg-mist/15 px-7 pt-7 pb-5">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink font-bricolage text-sm font-bold ${avatarBadges[index]}`}
                  >
                    {item.initials}
                  </span>
                  <span className="font-mono text-xs font-semibold text-ink/80">
                    {item.sector}
                  </span>
                </div>
                <span className="border-2 border-ink bg-paper px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-ink">
                  {item.folio}
                </span>
              </div>
              <figure className="flex flex-1 flex-col justify-between p-6">
                <blockquote className="font-bricolage text-xl font-semibold leading-snug text-pretty">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <div>
                  <div className="my-6 border-t-2 border-dashed border-ink/35" />
                  <figcaption>
                    <p className="font-semibold">{item.name}</p>
                    <p className="mt-1 text-sm text-ink/65">{item.role}</p>
                  </figcaption>
                </div>
              </figure>
            </article>
          ))}
        </div>

        <div className="mt-14 border-t border-dashed border-paper/40 pt-8">
          <p className="mb-6 text-sm text-paper/60">
            {lang === "es" ? "Negocios que confían en Agendur" : "Businesses that trust Agendur"}
          </p>
          <div className="flex flex-wrap justify-between gap-6 font-bricolage text-lg font-bold text-paper/55">
            {t.socialProof.clientLogos.map((client) => (
              <span key={client}>{client}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
