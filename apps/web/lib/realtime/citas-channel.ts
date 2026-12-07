import type { QueryClient } from "@tanstack/react-query";
import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/client";

export interface CitasChannelOptions {
  debounceMs?: number;
  onEvent?: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void;
}

export interface CitasRealtimeSubscription {
  channel: RealtimeChannel | null;
  unsubscribe: () => void;
}

export function initCitasRealtimeChannel(
  negocioId: string,
  queryClient: QueryClient,
  options?: CitasChannelOptions,
): CitasRealtimeSubscription {
  if (!negocioId?.trim()) {
    return { channel: null, unsubscribe: () => {} };
  }

  const supabase = createClient();
  const channel = supabase.channel(`negocio-citas-${negocioId}`);
  const debounceMs = options?.debounceMs ?? 0;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  channel
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "citas",
        filter: `negocio_id=eq.${negocioId}`,
      },
      (payload) => {
        if (debounceMs > 0) {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            debounceTimer = null;
            void queryClient.invalidateQueries({
              queryKey: ["negocio", "citas"],
              refetchType: "active",
            });
          }, debounceMs);
        } else {
          void queryClient.invalidateQueries({ queryKey: ["negocio", "citas"] });
        }
        options?.onEvent?.(payload);
      },
    )
    .subscribe((status) => {
      const isHidden =
        typeof document !== "undefined" && document.visibilityState === "hidden";
      const isOffline =
        typeof navigator !== "undefined" && navigator.onLine === false;
      if (
        (status === "CHANNEL_ERROR" || status === "TIMED_OUT") &&
        !isHidden &&
        !isOffline
      ) {
        Sentry.captureMessage(`Supabase Realtime Channel Error: ${status}`, {
          extra: { negocioId, status },
        });
      }
    });

  return {
    channel,
    unsubscribe: () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      supabase.removeChannel(channel);
    },
  };
}
