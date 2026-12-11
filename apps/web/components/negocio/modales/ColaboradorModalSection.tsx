import type { ReactNode } from "react";

interface ColaboradorModalSectionProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  children: ReactNode;
}

/** Grupo de campos con <fieldset>/<legend> para que el lector de pantalla anuncie la sección. */
export function ColaboradorModalSection({ title, description, icon, children }: ColaboradorModalSectionProps) {
  return (
    <fieldset className="space-y-3 min-w-0 rounded-xl border border-border p-4">
      <legend className="px-1.5 -ml-1.5 text-sm font-bricolage font-bold text-text-primary flex items-center gap-1.5">
        {icon}
        {title}
      </legend>
      {description && <p className="text-xs text-text-secondary -mt-1">{description}</p>}
      {children}
    </fieldset>
  );
}
