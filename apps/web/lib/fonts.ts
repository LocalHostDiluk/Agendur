import localFont from "next/font/local";

export const bricolageFont = localFont({
  src: "../app/fonts/bricolage-grotesque-latin.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-bricolage-local",
});

export const interFont = localFont({
  src: "../app/fonts/inter-latin.woff2",
  weight: "400 700",
  style: "normal",
  display: "swap",
  variable: "--font-inter-local",
});

export const spaceMonoFont = localFont({
  src: [
    {
      path: "../app/fonts/space-mono-400-latin.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../app/fonts/space-mono-700-latin.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-space-mono-local",
});
