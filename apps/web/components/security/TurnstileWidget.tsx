"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          callback?: (token: string) => void;
          "error-callback"?: (error: unknown) => void;
          "expired-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "invisible";
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  onError?: (error: unknown) => void;
  onExpire?: () => void;
  className?: string;
  size?: "normal" | "compact" | "invisible";
  theme?: "light" | "dark" | "auto";
  resetKey?: number;
}

const TURNSTILE_DEV_SITE_KEY = "1x00000000000000000000AA";
const TURNSTILE_SCRIPT_ID = "cloudflare-turnstile-script";
const TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export default function TurnstileWidget({
  onVerify,
  onError,
  onExpire,
  className = "",
  size = "normal",
  theme = "auto",
  resetKey = 0,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const callbacksRef = useRef({ onVerify, onError, onExpire });
  const [loaded, setLoaded] = useState(false);

  const configuredSiteKey = process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY?.trim();
  const siteKey =
    configuredSiteKey || (process.env.NODE_ENV !== "production" ? TURNSTILE_DEV_SITE_KEY : "");

  useEffect(() => {
    callbacksRef.current = { onVerify, onError, onExpire };
  });

  useEffect(() => {
    if (!siteKey) {
      callbacksRef.current.onError?.("Configuración anti-spam no disponible");
      return;
    }
    let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    const checkAndRender = () => {
      if (!window.turnstile || !containerRef.current || widgetIdRef.current) return;
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          size,
          callback: (token: string) => callbacksRef.current.onVerify(token),
          "error-callback": (err: unknown) => callbacksRef.current.onError?.(err),
          "expired-callback": () => callbacksRef.current.onExpire?.(),
        });
        setLoaded(true);
      } catch {
        // Ignorar si el contenedor ya tenía un widget
      }
    };
    const handleLoad = () => {
      script?.setAttribute("data-loaded", "true");
      checkAndRender();
    };
    const handleError = () => {
      callbacksRef.current.onError?.("Error al cargar el widget anti-spam.");
    };
    if (window.turnstile || script.getAttribute("data-loaded") === "true") {
      checkAndRender();
    } else {
      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);
    }
    return () => {
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        } catch {
          // Cleanup silencioso
        }
      }
    };
  }, [siteKey, size, theme]);

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current && window.turnstile) {
      try { window.turnstile.reset(widgetIdRef.current); } catch { /* noop */ }
    }
  }, [resetKey]);

  if (!siteKey) {
    return (
      <div role="alert" className={`rounded-md border border-danger/30 bg-danger-soft px-3 py-2.5 text-center text-xs text-danger ${className}`}>
        Configuración anti-spam no disponible.
      </div>
    );
  }

  const isInvisible = size === "invisible";

  return (
    <div className={isInvisible ? className : `flex justify-center my-3 min-h-[65px] ${className}`}>
      <div ref={containerRef} />
      {!loaded && !isInvisible && (
        <div className="text-xs text-text-muted py-4 flex items-center gap-2">
          <div className="w-3.5 h-3.5 border-2 border-text-muted border-t-transparent rounded-full animate-spin" />
          <span>Cargando verificación de seguridad...</span>
        </div>
      )}
    </div>
  );
}
