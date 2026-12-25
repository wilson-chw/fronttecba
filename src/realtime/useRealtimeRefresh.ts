import { useEffect, useRef } from "react";

import { useRealtimeSubscription } from "./useRealtimeSubscription";

type UseRealtimeRefreshOptions = {
  modules: string[];
  onRefresh: () => void;
  enabled?: boolean;
  delayMs?: number;
};

export function useRealtimeRefresh({
  modules,
  onRefresh,
  enabled = true,
  delayMs = 300,
}: UseRealtimeRefreshOptions) {
  const timerRef = useRef<number | null>(null);
  const refreshRef = useRef(onRefresh);

  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled && timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [enabled]);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  useRealtimeSubscription({
    modules,
    enabled,
    onEvent: () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        refreshRef.current();
      }, delayMs);
    },
  });
}
