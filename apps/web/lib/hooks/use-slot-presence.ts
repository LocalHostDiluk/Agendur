"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  initSlotPresenceChannel,
  type SlotPresenceSubscription,
} from "@/lib/realtime/presence-channel";

export interface UseSlotPresenceOptions {
  enabled: boolean;
  sucursalId?: string;
  fecha?: string;
  selectedSlot?: string;
}

/**
 * Conecta presencia efímera de Supabase Realtime en Paso Hora para
 * señalizar horarios que otro visitante está seleccionando en ese instante.
 */
export function useSlotPresence({
  enabled,
  sucursalId,
  fecha,
  selectedSlot,
}: UseSlotPresenceOptions) {
  const clientId = useId();
  const subRef = useRef<SlotPresenceSubscription | null>(null);
  const activeKey =
    enabled && sucursalId && fecha && process.env.NODE_ENV !== "test"
      ? `${sucursalId}::${fecha}`
      : "";
  const [presenceState, setPresenceState] = useState<{ key: string; slots: string[] }>({
    key: "",
    slots: [],
  });

  useEffect(() => {
    if (!activeKey || !sucursalId || !fecha) return;

    const subscription = initSlotPresenceChannel({
      sucursalId,
      fecha,
      clientId,
      onSync: (locked) => {
        setPresenceState({
          key: activeKey,
          slots: Array.from(new Set(locked.map((item) => item.slot))),
        });
      },
    });
    subRef.current = subscription;

    return () => {
      subRef.current = null;
      subscription.unsubscribe();
    };
  }, [activeKey, sucursalId, fecha, clientId]);

  useEffect(() => {
    const sub = subRef.current;
    if (!sub) return;
    if (enabled && selectedSlot) {
      sub.lockSlot(selectedSlot).catch(() => {});
    } else {
      sub.releaseSlot().catch(() => {});
    }
  }, [enabled, selectedSlot]);

  const occupiedSlots = useMemo(
    () => new Set(activeKey && presenceState.key === activeKey ? presenceState.slots : []),
    [activeKey, presenceState],
  );

  return { occupiedSlots };
}
