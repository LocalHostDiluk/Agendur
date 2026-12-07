"use client";

import { IconCloud } from "@/components/ui/icon-cloud";
import { useAuthBrand } from "./AuthBrandContext";

function svgBadge(bg: string, fg: string, path: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${bg}"/><path d="${path}" fill="none" stroke="${fg}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const localCloudImages = [
  svgBadge("#6E49A6", "#F3EEDF", "M13 15h14v12H13z M17 12v3 M23 12v3 M13 19h14"),
  svgBadge("#D44324", "#F3EEDF", "M20 12a8 8 0 1 0 0 16a8 8 0 1 0 0-16 M20 16v4l3 2"),
  svgBadge("#46B88A", "#17121B", "M14 20l4 4l8-8"),
  svgBadge("#2E2345", "#F3EEDF", "M12 16h16v10H12z M12 19h16"),
  svgBadge("#F3EEDF", "#17121B", "M14 25v-6a6 6 0 0 1 12 0v6 M12 25h16 M18 28h4"),
  svgBadge("#6E49A6", "#F3EEDF", "M13 15l7 5l7-5 M13 15h14v10H13z"),
  svgBadge("#D44324", "#F3EEDF", "M13 16h14v9H18l-5 3z"),
  svgBadge("#46B88A", "#17121B", "M20 13a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M13 28c1.5-3 4-4 7-4s5.5 1 7 4"),
  svgBadge("#2E2345", "#F3EEDF", "M20 12l6 3v5c0 4-2.5 7-6 8c-3.5-1-6-4-6-8v-5z"),
  svgBadge("#F3EEDF", "#17121B", "M14 26v-5 M20 26v-10 M26 26v-7"),
  svgBadge("#6E49A6", "#F3EEDF", "M17 20a4 4 0 0 1 4-4h3 M23 20a4 4 0 0 1-4 4h-3 M16 20h8"),
  svgBadge("#D44324", "#F3EEDF", "M20 13l2 5h5l-4 3l1.5 5l-4.5-3l-4.5 3l1.5-5l-4-3h5z"),
  svgBadge("#46B88A", "#17121B", "M14 14h12v12H14z M17 18h6 M17 22h4"),
  svgBadge("#2E2345", "#F3EEDF", "M20 13v14 M13 20h14"),
];

export function AuthBentoGrid() {
  const { copy } = useAuthBrand();

  const headline = copy.headline || "Todo tu negocio en un solo lugar";
  const subheadline =
    copy.subheadline ||
    "Únete a la plataforma líder para gestionar citas, clientes y servicios de forma automática y sin complicaciones.";

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-8 lg:p-12">
      <div className="flex flex-col items-center justify-center space-y-8 max-w-[500px]">
        <div className="text-center space-y-3 min-h-[110px] flex flex-col justify-center">
          <div key={headline} className="auth-headline-enter space-y-2">
            <h2 className="text-3xl font-bricolage font-bold text-white tracking-tight">
              {headline}
            </h2>
            <p className="text-sm text-text-secondary">
              {subheadline}
            </p>
          </div>
        </div>

        <div className="relative flex h-full w-full max-w-[32rem] items-center justify-center overflow-hidden rounded-lg">
          <IconCloud images={localCloudImages} />
        </div>
      </div>
    </div>
  );
}
