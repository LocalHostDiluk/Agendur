"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { CitasRealtimeSubscription } from "@/lib/realtime/citas-channel";

interface SchedulerLike {
  postTask?: (
    callback: () => void,
    options?: {
      priority?: "background" | "user-visible" | "user-blocking";
      delay?: number;
      signal?: AbortSignal;
    },
  ) => Promise<unknown>;
}

export function useCitasRealtime(negocioId?: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const id = negocioId?.trim();
    if (!id || typeof window === "undefined" || typeof document === "undefined") return;

    let disposed = false;
    let sub: CitasRealtimeSubscription | null = null;
    let cancelScheduled: (() => void) | null = null;

    const connect = () => {
      if (disposed || sub || document.visibilityState === "hidden") return;
      void import("@/lib/realtime/citas-channel")
        .then(({ initCitasRealtimeChannel }) => {
          if (disposed || sub || document.visibilityState === "hidden") return;
          sub = initCitasRealtimeChannel(id, queryClient, { debounceMs: 400 });
        })
        .catch(() => {});
    };

    const disconnect = () => {
      cancelScheduled?.();
      cancelScheduled = null;
      sub?.unsubscribe();
      sub = null;
    };

    const scheduleConnect = () => {
      cancelScheduled?.();
      const win = window as Window & { scheduler?: SchedulerLike };
      if (typeof win.scheduler?.postTask === "function") {
        const controller = new AbortController();
        win.scheduler
          .postTask(connect, { priority: "background", delay: 5000, signal: controller.signal })
          .catch(() => {});
        cancelScheduled = () => controller.abort();
        return;
      }
      let idleId: number | undefined;
      const timerId = window.setTimeout(() => {
        if (typeof window.requestIdleCallback === "function") {
          idleId = window.requestIdleCallback(connect, { timeout: 1000 });
        } else {
          connect();
        }
      }, 5000);
      cancelScheduled = () => {
        window.clearTimeout(timerId);
        if (idleId !== undefined) window.cancelIdleCallback(idleId);
      };
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        disconnect();
        return;
      }
      if (document.visibilityState === "visible") {
        scheduleConnect();
        void queryClient.invalidateQueries({ queryKey: ["negocio", "citas"], refetchType: "active" });
      }
    };

    if (document.visibilityState !== "hidden") scheduleConnect();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      disconnect();
    };
  }, [negocioId, queryClient]);
}
