import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { authStorage, getRealtimeUrl } from "../api/client";
import type { RealtimeConnectionState, RealtimeEvent, RealtimeSubscription } from "./types";

type RealtimeContextValue = {
  connectionState: RealtimeConnectionState;
  subscribe: (subscription: RealtimeSubscription) => () => void;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [connectionState, setConnectionState] = useState<RealtimeConnectionState>("idle");
  const subscriptionsRef = useRef(new Map<number, RealtimeSubscription>());
  const sequenceRef = useRef(1);
  const sourceRef = useRef<EventSource | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const getActiveModules = () => {
    const modules = new Set<string>();
    for (const subscription of subscriptionsRef.current.values()) {
      for (const module of subscription.modules) {
        if (module.trim()) modules.add(module.trim().toLowerCase());
      }
    }
    return [...modules].sort();
  };

  useEffect(() => () => {
    mountedRef.current = false;
    if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
    sourceRef.current?.close();
  }, []);

  const scheduleReconnect = () => {
    if (reconnectTimerRef.current || !mountedRef.current) return;
    setConnectionState("reconnecting");
    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null;
      connect();
    }, 2000);
  };

  const publishToSubscribers = (event: RealtimeEvent) => {
    for (const subscription of subscriptionsRef.current.values()) {
      const modules = new Set([event.module, ...(event.related_modules ?? [])].map((item) => item.toLowerCase()));
      if (subscription.modules.some((module) => modules.has(module.toLowerCase()))) {
        subscription.onEvent(event);
      }
    }
  };

  const connect = () => {
    sourceRef.current?.close();

    const token = authStorage.getToken();
    if (!token || subscriptionsRef.current.size === 0) {
      setConnectionState("idle");
      return;
    }

    const activeModules = getActiveModules();
    setConnectionState((state) => (state === "connected" ? state : "connecting"));
    const params = new URLSearchParams({
      token,
      modules: activeModules.join(","),
    });
    const source = new EventSource(`${getRealtimeUrl()}?${params.toString()}`);
    sourceRef.current = source;

    source.addEventListener("connected", () => {
      setConnectionState("connected");
    });

    source.addEventListener("realtime", (rawEvent) => {
      const parsed = JSON.parse((rawEvent as MessageEvent<string>).data) as RealtimeEvent;
      publishToSubscribers(parsed);
    });

    source.onerror = () => {
      source.close();
      scheduleReconnect();
    };
  };

  const subscribe = useCallback((subscription: RealtimeSubscription) => {
    const id = sequenceRef.current++;
    subscriptionsRef.current.set(id, subscription);
    connect();
    return () => {
      subscriptionsRef.current.delete(id);
      if (subscriptionsRef.current.size === 0) {
        sourceRef.current?.close();
        setConnectionState("idle");
        return;
      }
      connect();
    };
  }, []);

  return (
    <RealtimeContext.Provider value={{ connectionState, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used inside RealtimeProvider");
  return ctx;
}