"use client";

import { useCallback, useSyncExternalStore } from "react";
import { SIDEBAR_COLLAPSE_KEY } from "@/lib/utils/shell-navigation";

let listeners: Array<() => void> = [];

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export const sidebarStore = {
  subscribe(listener: () => void) {
    listeners = [...listeners, listener];
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SIDEBAR_COLLAPSE_KEY) {
        listener();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      listeners = listeners.filter((l) => l !== listener);
      window.removeEventListener("storage", handleStorage);
    };
  },
  getSnapshot(fallback = false): boolean {
    if (typeof window === "undefined") return fallback;
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
      if (saved === "true") return true;
      if (saved === "false") return false;
      return fallback;
    } catch {
      return fallback;
    }
  },
  getServerSnapshot(fallback = false): boolean {
    return fallback;
  },
  toggle(fallback = false) {
    try {
      const next = !sidebarStore.getSnapshot(fallback);
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next));
      if (typeof document !== "undefined") {
        document.cookie = `${SIDEBAR_COLLAPSE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      }
      emitChange();
    } catch {
      // Ignorar en entornos restringidos
    }
  },
};

export function useSidebarCollapsed(initialCollapsed = false) {
  const getClientSnapshot = useCallback(
    () => sidebarStore.getSnapshot(initialCollapsed),
    [initialCollapsed],
  );
  const getServerSnapshot = useCallback(
    () => initialCollapsed,
    [initialCollapsed],
  );

  const isCollapsed = useSyncExternalStore(
    sidebarStore.subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  const toggleCollapse = useCallback(() => {
    sidebarStore.toggle(initialCollapsed);
  }, [initialCollapsed]);

  return { isCollapsed, toggleCollapse };
}
