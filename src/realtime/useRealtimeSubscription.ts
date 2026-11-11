import { useEffect, useRef } from "react";

import { useRealtime } from "./RealtimeProvider";
import type { RealtimeEvent } from "./types";

type UseRealtimeSubscriptionOptions = {
  modules: string[];
  enabled?: boolean;
  onEvent: (event: RealtimeEvent) => void;
};

export function useRealtimeSubscription({ modules, enabled = true, onEvent }: UseRealtimeSubscriptionOptions) {
  const { subscribe } = useRealtime();
  const handlerRef = useRef(onEvent);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!enabled) return;
    return subscribe({ modules, onEvent: (event) => handlerRef.current(event) });
  }, [enabled, modules.join(",")]);
}