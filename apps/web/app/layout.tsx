import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { SileoToasterLazy } from "@/components/theme/SileoToasterLazy";
import { bricolageFont, interFont, spaceMonoFont } from "@/lib/fonts";
import "./globals.css";

const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("agendur-theme")==="dark"?"dark":"light";document.documentElement.classList.toggle("dark",t==="dark");document.documentElement.style.colorScheme=t;}catch(e){}`;

export const metadata: Metadata = {
  title:
    "Agendur - Software de Citas y Reservaciones para PyMEs y Múltiples Sucursales",
  description:
    "Organiza agendas, sucursales, profesionales y reservas en línea 24/7 para tu negocio desde un solo panel.",
};

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${bricolageFont.variable} ${interFont.variable} ${spaceMonoFont.variable} h-full antialiased scroll-smooth`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-text-primary font-sans transition-colors duration-200">
        <ThemeProvider>
          {children}
          <SileoToasterLazy />
        </ThemeProvider>
      </body>
    </html>
  );
}
