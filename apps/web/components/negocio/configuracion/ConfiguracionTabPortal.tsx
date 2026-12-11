import { Check, Copy, ExternalLink, Globe, Palette } from "lucide-react";
import { Badge } from "@/components/ui";
import { PORTAL_ACCENT_OPTIONS, resolvePortalAccent } from "@/lib/utils/portal-accents";

export interface ConfiguracionTabPortalProps {
  slug?: string;
  copied: boolean;
  onCopyLink: () => void;
  portalColorAcento?: string;
  onChangePortalAccent?: (accentKey: string) => void;
}

export function ConfiguracionTabPortal({
  slug,
  copied,
  onCopyLink,
  portalColorAcento = "grape",
  onChangePortalAccent,
}: ConfiguracionTabPortalProps) {
  const activeAccent = resolvePortalAccent(portalColorAcento);

  return (
    <div className="bg-surface-alt border border-border rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-grape" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Portal Público de Clientes
          </span>
        </div>
        <Badge variant="success" size="sm" dot>
          En Línea
        </Badge>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-surface border border-border rounded-xl">
        <div className="flex items-center gap-1.5 overflow-hidden">
          <span className="text-xs text-text-secondary font-mono select-none">
            agendur.com/reserva/
          </span>
          <span className="text-xs font-mono font-bold text-grape truncate">
            {slug || "mi-negocio"}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCopyLink}
            className="px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium bg-surface-alt hover:bg-border/60 text-text-primary border border-border transition-colors flex items-center gap-1.5 min-h-[36px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copied ? "Copiado" : "Copiar enlace"}</span>
          </button>
          <a
            href={`/reserva/${slug || ""}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium bg-grape-soft hover:bg-grape-soft/80 text-grape transition-colors flex items-center gap-1.5 min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape"
          >
            <span>Abrir portal</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {onChangePortalAccent && (
        <div className="pt-1 space-y-2.5 border-t border-border/70">
          <div className="flex items-center justify-between gap-2">
            <span id="portal-accent-label" className="text-xs font-medium text-text-primary flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-grape" aria-hidden="true" />
              Color de acento del portal
            </span>
            <span className="text-xs font-mono text-text-secondary">
              {activeAccent.label}
            </span>
          </div>
          <div role="radiogroup" aria-labelledby="portal-accent-label" className="flex flex-wrap gap-2">
            {PORTAL_ACCENT_OPTIONS.map((option) => {
              const isSelected = activeAccent.key === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={option.label}
                  title={option.label}
                  onClick={() => onChangePortalAccent(option.key)}
                  className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape ${
                    isSelected ? "border-text-primary scale-105 shadow-sm" : "border-border hover:scale-105"
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white"
                    style={{ backgroundColor: option.hex }}
                  >
                    {isSelected && <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-xs text-text-secondary">
        Este es el enlace directo a tu catálogo de citas para compartir
        por WhatsApp, Instagram y redes sociales. El identificador permanente
        garantiza que tus clientes siempre encuentren tu negocio.
      </p>
    </div>
  );
}
