export type Language = "es" | "en";

export const landingCopy = {
  es: {
    priceTitle: "Un plan que sí te queda.",
    nav: {
      product: "Producto",
      pricing: "Precios",
      forBusiness: "Para tu negocio",
      contact: "Contacto",
      login: "Iniciar sesión",
      cta: "Reclama tus 14 días gratis",
      benefits: "Beneficios",
    },
    hero: {
      h1: "Deja de perseguir citas. Que te busquen a ti.",
      subtitle:
        "Agendur organiza tu negocio, tus sucursales y tus recordatorios — tú solo abres la puerta.",
      ctaPrimary: "Reclama tus 14 días gratis",
      ctaNote: "Sin tarjeta.",
      secondaryLink: "Ve cómo funciona",
      ticketLabel: "Ticket de turno",
      ticketService: "Corte & Barba Master · Sucursal Centro",
      ticketStaff: "Atendido por: Mateo Silva",
      ticketDate: "Hoy, 16:30 hrs",
      ticketDeposit: "Anticipo: $150 MXN (Pagado)",
      ticketStatus: "Confirmado",
      stampText: "Turno",
    },
    howItWorks: {
      badge: "Secuencia simple",
      title: "Cómo funciona",
      subtitle:
        "Tres pasos claros para que tu mostrador funcione con orden impecable.",
      steps: [
        {
          num: "1",
          title: "Registra tu negocio",
          desc: "Clínica, barbería, spa, nutriólogo, el que sea.",
          industries: [
            "Clínica",
            "Barbería",
            "Spa",
            "Nutriólogo",
            "Salón",
            "Consultorio",
          ],
        },
        {
          num: "2",
          title: "Comparte tu link",
          desc: "Ellos reservan solos, 24/7.",
          note: "Enlace en Instagram, WhatsApp o código QR en mostrador.",
        },
        {
          num: "3",
          title: "Agendur les recuerda por ti",
          desc: "Menos ausencias, cero esfuerzo.",
          note: "Confirmación y avisos automáticos directos a su teléfono.",
        },
      ],
    },
    features: {
      badge: "Diferenciadores",
      title: "Construido para el día a día de tu mostrador",
      subtitle:
        "Herramientas pensadas para negocios con clientes reales, no para salas de juntas.",
      big: {
        tag: "Tu portal público",
        title: "Tu negocio, tu link",
        subtitle:
          "Página de reservas personalizada lista en segundos. Sin que tus clientes tengan que descargar aplicaciones raras.",
        url: "datesync.me/reserva/negocio",
        previewService: "Consulta de Valoración",
        previewDuration: "40 min · $500 MXN",
        previewAction: "Reservar ahora",
      },
      cards: [
        {
          id: "multi-branch",
          title: "Multi-sucursal, un solo panel",
          desc: "Coordina diferentes ubicaciones, asigna especialistas y define horarios independientes sin cruzar agendas jamás.",
          badge: "Control total",
        },
        {
          id: "reminders",
          title: "WhatsApp/SMS que sí llegan",
          desc: "Recordatorios automáticos con confirmación en un toque. Quien no confirma libera el turno a tiempo.",
          badge: "-30% faltas",
        },
        {
          id: "deposits",
          title: "Cobra un anticipo, no pierdas el lugar",
          desc: "Pagos y depósitos directos a tu cuenta al agendar. Compromiso real del cliente antes de apartar tu tiempo.",
          badge: "Pagos en línea",
        },
      ],
    },
    benefits: {
      badge: "Beneficios",
      title: "Todo lo que ya tienes, funcionando a la vez.",
      subtitle:
        "Piezas que se refuerzan solas: la agenda, el catálogo, el portal del cliente y tu equipo trabajando sobre la misma información.",
      cards: [
        {
          id: "agenda-inteligente",
          title: "Una agenda que nunca se empalma",
          desc: "Disponibilidad por profesional y por sucursal. Al confirmar una cita el bloque se recalcula y nadie termina en el mismo horario.",
          badge: "Sin empalmes",
        },
        {
          id: "catalogo-servicios",
          title: "Catálogo con duración y precio",
          desc: "Cada servicio con su tiempo, su precio y su categoría. El cliente elige solo, sin llamadas ni mensajes para preguntar.",
          badge: "Sin llamadas",
        },
        {
          id: "portal-cliente",
          title: "El cliente confirma solo",
          desc: "Portal de autoservicio para confirmar, reprogramar o cancelar. Le toca a él, no a tu recepción.",
          badge: "24/7",
        },
        {
          id: "equipo-permisos",
          title: "Cada quien ve solo lo suyo",
          desc: "Roles y permisos por persona. Los especialistas ven su agenda, administración ve todo y nadie ve lo que no le corresponde.",
          badge: "Una vista",
        },
        {
          id: "historial-cliente",
          title: "Historial que no se pierde",
          desc: "Ficha del cliente con sus citas anteriores y notas. Dejas de empezar cada visita desde cero.",
          badge: "Contexto",
        },
      ],
    },
    socialProof: {
      metrics: [
        { value: "24/7", label: "portal de reservas en línea" },
        { value: "Multi-sede", label: "horarios y equipo por sucursal" },
        { value: "0 empalmes", label: "bloqueo automático de turnos" },
      ],
      clientLogos: [
        "Clínica San Lucas",
        "Barbería El Galgo",
        "Aura Med Spa",
        "Nutrición Activa",
        "Studio 9 Salón",
        "Fisioterapia Del Valle",
      ],
    },
    faq: {
      badge: "Sin vueltas",
      title: "Preguntas frecuentes",
      subtitle:
        "Respuestas directas antes de que comiences tus 14 días sin costo.",
      items: [
        {
          q: "¿Necesito tarjeta para probarlo?",
          a: "No. Puedes activar tu cuenta y comenzar a agendar de inmediato sin ingresar ningún dato bancario ni tarjeta de crédito.",
        },
        {
          q: "¿Puedo tener varias sucursales con un solo plan?",
          a: "Sí. El plan Pro incluye hasta 3 sucursales con horarios y equipo independiente, y el plan Business te permite conectar sucursales ilimitadas bajo la misma administración.",
        },
        {
          q: "¿Cómo llegan los recordatorios a mis clientes?",
          a: "Llegan directamente como mensajes oficiales a su WhatsApp o SMS con los datos exactos del turno, mapa de llegada y botón para confirmar o avisar con anticipación.",
        },
        {
          q: "¿Puedo cambiar de plan o cancelar cuando quiera?",
          a: "Sí, sin contratos forzosos ni penalizaciones. Puedes subir de nivel, bajar o cancelar tu suscripción con un solo clic desde tu panel de configuración.",
        },
        {
          q: "¿Mis datos y los de mis clientes están seguros?",
          a: "Totalmente. Utilizamos infraestructura cifrada de grado bancario, copias de seguridad continuas y cumplimiento estricto de privacidad para tus clientes.",
        },
      ],
    },
    cta: {
      title: "¿Seguimos perdiendo citas o las ordenamos?",
      subtitle:
        "Tus clientes quieren agendar ahora mismo. Dales el link y llena tu calendario.",
      button: "Reclama tus 14 días gratis",
      note: "Sin tarjeta · Listo en 5 minutos · Cancela cuando quieras",
    },
    footer: {
      tagline:
        "Software de agendamiento para clínicas, barberías, spas y consultorios que valoran su tiempo.",
      columns: {
        product: {
          title: "Producto",
          links: [
            "Página de reservas",
            "Multi-sucursal",
            "Recordatorios WhatsApp",
            "Cobro de anticipos",
            "Reportes",
          ],
        },
        industries: {
          title: "Industrias",
          links: [
            "Clínicas dentales",
            "Barberías",
            "Spas & estética",
            "Nutriólogos",
            "Consultorios médicos",
          ],
        },
        company: {
          title: "Empresa",
          links: ["Acerca de", "Contacto", "Blog", "Prensa"],
        },
        legal: {
          title: "Legal",
          links: ["Privacidad", "Términos de servicio"],
        },
      },
      langLabel: "Idioma:",
      copyright: "© 2026 Agendur Inc. Todos los derechos reservados.",
    },
  },
  en: {
    priceTitle: "A plan that fits.",
    nav: {
      product: "Product",
      pricing: "Pricing",
      forBusiness: "For your business",
      contact: "Contact",
      login: "Log in",
      cta: "Claim your 14-day free trial",
      benefits: "Benefits",
    },
    hero: {
      h1: "Stop chasing appointments. Let them come to you.",
      subtitle:
        "Agendur organizes your business, your locations and your reminders — you just open the door.",
      ctaPrimary: "Claim your 14-day free trial",
      ctaNote: "No card needed.",
      secondaryLink: "See how it works",
      ticketLabel: "Service ticket",
      ticketService: "Master Haircut & Beard · Downtown Branch",
      ticketStaff: "Specialist: Mateo Silva",
      ticketDate: "Today, 16:30 hrs",
      ticketDeposit: "Deposit: $150 MXN (Paid)",
      ticketStatus: "Confirmed",
      stampText: "Queue",
    },
    howItWorks: {
      badge: "Simple flow",
      title: "How it works",
      subtitle:
        "Three clear steps to run your appointment desk with zero friction.",
      steps: [
        {
          num: "1",
          title: "Register your business",
          desc: "Clinic, barbershop, spa, nutritionist, any of them.",
          industries: [
            "Clinic",
            "Barbershop",
            "Spa",
            "Nutritionist",
            "Salon",
            "Office",
          ],
        },
        {
          num: "2",
          title: "Share your link",
          desc: "They book by themselves, 24/7.",
          note: "Direct link in Instagram, WhatsApp or front-desk QR code.",
        },
        {
          num: "3",
          title: "Agendur reminds them for you",
          desc: "Fewer no-shows, zero effort.",
          note: "Automated confirmation and reminder directly to their phone.",
        },
      ],
    },
    features: {
      badge: "Key advantages",
      title: "Built for the reality of your front desk",
      subtitle:
        "Practical tools crafted for real clients walking in, not for boardroom meetings.",
      big: {
        tag: "Your public portal",
        title: "Your business, your link",
        subtitle:
          "Personalized booking page ready in seconds. No apps or downloads required for your clients.",
        url: "datesync.me/reserva/business",
        previewService: "Assessment Session",
        previewDuration: "40 min · $50 USD",
        previewAction: "Book now",
      },
      cards: [
        {
          id: "multi-branch",
          title: "Multi-location, one single dashboard",
          desc: "Coordinate branches, assign staff and manage independent schedules without ever overlapping calendars.",
          badge: "Full control",
        },
        {
          id: "reminders",
          title: "WhatsApp/SMS that actually get read",
          desc: "Automated reminders with 1-tap confirmation. Unconfirmed slots get released in time for others.",
          badge: "-30% no-shows",
        },
        {
          id: "deposits",
          title: "Collect a deposit, keep the slot secured",
          desc: "Online deposits directly to your account. Real client commitment before blocking your working hours.",
          badge: "Online payments",
        },
      ],
    },
    benefits: {
      badge: "Benefits",
      title: "Everything you already have, working together.",
      subtitle:
        "Pieces that reinforce each other: the schedule, the catalog, the client portal and your team working off the same information.",
      cards: [
        {
          id: "agenda-inteligente",
          title: "A schedule that never overlaps",
          desc: "Availability per professional and per branch. When an appointment is confirmed the slot is recalculated and nobody ends up in the same time.",
          badge: "No overlaps",
        },
        {
          id: "catalogo-servicios",
          title: "A catalog with duration and price",
          desc: "Every service carries its own time, price and category. Clients choose on their own, without calls or messages to ask.",
          badge: "No calls",
        },
        {
          id: "portal-cliente",
          title: "Clients confirm on their own",
          desc: "Self-service portal to confirm, reschedule or cancel. That is their job, not your front desk's.",
          badge: "24/7",
        },
        {
          id: "equipo-permisos",
          title: "Everyone sees only their part",
          desc: "Roles and permissions per person. Specialists see their schedule, admins see everything, and nobody sees what they should not.",
          badge: "One view",
        },
        {
          id: "historial-cliente",
          title: "History that is never lost",
          desc: "A client record with previous appointments and notes. You stop starting every visit from scratch.",
          badge: "Context",
        },
      ],
    },
    socialProof: {
      metrics: [
        { value: "24/7", label: "online booking portal" },
        { value: "Multi-branch", label: "schedules and staff per location" },
        { value: "0 overlaps", label: "automatic slot locking" },
      ],
      clientLogos: [
        "San Lucas Clinic",
        "El Galgo Barbershop",
        "Aura Med Spa",
        "Active Nutrition",
        "Studio 9 Salon",
        "Del Valle Physical Therapy",
      ],
    },
    faq: {
      badge: "No fluff",
      title: "Frequently asked questions",
      subtitle: "Straight answers before you start your 14-day free trial.",
      items: [
        {
          q: "Do I need a credit card to try it?",
          a: "No. You can activate your account and start scheduling appointments immediately without entering any payment or card details.",
        },
        {
          q: "Can I manage multiple locations with one plan?",
          a: "Yes. The Pro plan includes up to 3 branches with independent staff and hours, and the Business plan allows you to link unlimited locations under one management account.",
        },
        {
          q: "How do reminders reach my clients?",
          a: "They arrive as official WhatsApp or SMS messages with exact appointment details, a location map link, and an easy button to confirm or reschedule.",
        },
        {
          q: "Can I change plans or cancel anytime?",
          a: "Yes, there are no locked contracts or hidden cancellation fees. Upgrade, downgrade, or cancel anytime with one click in your settings panel.",
        },
        {
          q: "Are my data and my clients' data safe?",
          a: "Absolutely. We use bank-grade encrypted infrastructure, continuous backups, and strict privacy controls for your customer records.",
        },
      ],
    },
    cta: {
      title: "Still losing appointments, or ready to get organized?",
      subtitle:
        "Your clients are ready to book right now. Give them your link and keep your calendar full.",
      button: "Claim your 14-day free trial",
      note: "No card needed · Ready in 5 minutes · Cancel anytime",
    },
    footer: {
      tagline:
        "Appointment software for clinics, barbershops, spas and consultancies that respect their time.",
      columns: {
        product: {
          title: "Product",
          links: [
            "Booking page",
            "Multi-location",
            "WhatsApp reminders",
            "Online deposits",
            "Analytics",
          ],
        },
        industries: {
          title: "Industries",
          links: [
            "Dental clinics",
            "Barbershops",
            "Spas & beauty",
            "Nutritionists",
            "Medical practices",
          ],
        },
        company: {
          title: "Company",
          links: ["About us", "Contact", "Blog", "Press"],
        },
        legal: {
          title: "Legal",
          links: ["Privacy", "Terms of service"],
        },
      },
      langLabel: "Language:",
      copyright: "© 2026 Agendur Inc. All rights reserved.",
    },
  },
};
