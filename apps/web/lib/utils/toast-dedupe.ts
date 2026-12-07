import type { SileoOptions } from "sileo";

type SileoInstance = (typeof import("sileo"))["sileo"];
type ToastKind = "error" | "warning" | "info" | "success";

let cachedSileo: SileoInstance | null = null;
let sileoPromise: Promise<SileoInstance | null> | null = null;
let clearEpoch = 0;

function hasFullDomHead(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  return Boolean(document.head) || typeof document.getElementsByTagName === "function";
}

export function loadSileo(): Promise<SileoInstance | null> {
  if (typeof window !== "undefined") {
    (window as Window & { __agendurToasterRequested?: boolean }).__agendurToasterRequested = true;
    if (
      typeof window.dispatchEvent === "function" &&
      typeof CustomEvent === "function"
    ) {
      window.dispatchEvent(new CustomEvent("agendur:mount-toaster"));
    }
  }
  if (!hasFullDomHead()) return Promise.resolve(null);
  if (cachedSileo) return Promise.resolve(cachedSileo);
  if (!sileoPromise) {
    sileoPromise = import("sileo")
      .then((m) => {
        cachedSileo = m.sileo;
        return m.sileo;
      })
      .catch(() => {
        sileoPromise = null;
        return null;
      });
  }
  return sileoPromise;
}

export function getLoadedSileo(): SileoInstance | null {
  return cachedSileo;
}

export function clearLoadedSileo(): void {
  clearEpoch += 1;
  cachedSileo?.clear();
}

/** Helper conciso para instanciar notificaciones con carga diferida y botón de cierre funcional */
export function dispatchSileoToast(
  kind: ToastKind,
  title: string,
  description?: string,
  options?: Partial<SileoOptions>,
  alwaysShowDismiss = false,
): string {
  const epoch = clearEpoch;
  void loadSileo().then((sileo) => {
    if (!sileo || epoch !== clearEpoch) return;
    let toastId = "";
    const button =
      options?.button ??
      (alwaysShowDismiss || description
        ? {
            title: "Cerrar",
            onClick: () => {
              if (toastId) sileo.dismiss(toastId);
              else sileo.clear();
            },
          }
        : undefined);

    toastId = sileo[kind]({
      title,
      description,
      ...(button ? { button } : {}),
      ...options,
    });
  });
  return "";
}
