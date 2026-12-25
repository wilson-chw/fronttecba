import axios from "axios";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { api, authStorage, getRealtimeUrl } from "../api/client";
import { invalidateApiCacheForModules } from "../api/requestManager";
import {
  POLLING_BACKOFF_BASE_MS,
  POLLING_BACKOFF_MAX_MS,
  POLLING_INTERVAL_MS,
  POLLING_REQUEST_TIMEOUT_MS,
  REALTIME_MODE,
  SSE_BACKOFF_BASE_MS,
  SSE_BACKOFF_MAX_MS,
} from "./config";
import type { RealtimeConnectionState, RealtimeEvent, RealtimeSubscription } from "./types";

type RealtimeContextValue = {
  connectionState: RealtimeConnectionState;
  subscribe: (subscription: RealtimeSubscription) => () => void;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

type PollResponse = {
  mode?: string;
  events?: RealtimeEvent[];
  last_event_id?: number;
  has_more?: boolean;
};

type TransportContext = {
  getModules: () => string[];
  getCursor: () => number | null;
  setCursor: (value: number) => void;
  handleEvents: (events: RealtimeEvent[]) => void;
  setState: (state: RealtimeConnectionState) => void;
  onUnauthorized: () => void;
};

type TransportHandle = {
  stop: () => void;
};

const SYNC_DEBOUNCE_MS = 120;
const MAX_SEEN_EVENT_IDS = 500;

function parseRetryAfterValue(raw: string | null | undefined, maxMs: number): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(seconds)) return null;
    return Math.min(Math.max(0, seconds * 1000), maxMs);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isFinite(dateMs)) return null;
  return Math.min(Math.max(0, dateMs - Date.now()), maxMs);
}

function readAxiosHeader(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const candidate = headers as {
    get?: (key: string) => unknown;
    [key: string]: unknown;
  };
  if (typeof candidate.get === "function") {
    const value = candidate.get(name) ?? candidate.get(name.toLowerCase());
    if (typeof value === "string") return value;
    if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  }
  const key = Object.keys(candidate).find((item) => item.toLowerCase() === name.toLowerCase());
  if (!key) return null;
  const value = candidate[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return null;
}

function getAxiosRetryAfterMs(error: unknown, maxMs: number): number | null {
  if (!axios.isAxiosError(error)) return null;
  const raw = readAxiosHeader(error.response?.headers, "retry-after");
  return parseRetryAfterValue(raw, maxMs);
}

function getAxiosStatus(error: unknown): number | undefined {
  if (axios.isAxiosError(error)) return error.response?.status;
  return undefined;
}

function jitteredBackoff(attempt: number, baseMs: number, maxMs: number): number {
  const exponential = Math.min(baseMs * 2 ** Math.max(0, attempt - 1), maxMs);
  const factor = 0.75 + Math.random() * 0.5;
  return Math.round(Math.min(maxMs, exponential * factor));
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { name?: string; code?: string };
  return candidate.name === "AbortError" || candidate.code === "ABORT_ERR";
}

function startPollingTransport(ctx: TransportContext): TransportHandle {
  let stopped = false;
  let timer: number | null = null;
  let controller: AbortController | null = null;
  let failures = 0;
  let inFlight = false;
  let lastPollAt = 0;
  let disabledByServer = false;

  const clearTimer = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const schedule = (delayMs: number) => {
    if (stopped || disabledByServer) return;
    clearTimer();
    timer = window.setTimeout(() => {
      timer = null;
      void poll();
    }, Math.max(0, delayMs));
  };

  const poll = async () => {
    if (stopped || inFlight) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const token = authStorage.getToken();
    if (!token) {
      ctx.setState("idle");
      return;
    }
    const modules = ctx.getModules();
    if (modules.length === 0) {
      ctx.setState("idle");
      return;
    }

    inFlight = true;
    lastPollAt = Date.now();
    controller = new AbortController();
    const params: Record<string, unknown> = { modules: modules.join(",") };
    const cursor = ctx.getCursor();
    if (cursor !== null) params.since_id = cursor;

    try {
      const response = await api.get<PollResponse>("/realtime/events", {
        params,
        signal: controller.signal,
        timeout: POLLING_REQUEST_TIMEOUT_MS,
        sgePriority: "low",
        sgeSkipCache: true,
        sgeSkipDedupe: true,
        sgeSkipRetry: true,
      });
      if (stopped) return;
      failures = 0;
      const data = response.data ?? {};
      if (data.mode === "disabled") {
        disabledByServer = true;
        clearTimer();
        ctx.setState("disabled");
        return;
      }
      if (typeof data.last_event_id === "number") {
        ctx.setCursor(data.last_event_id);
      }
      const events = Array.isArray(data.events) ? data.events : [];
      if (events.length > 0) ctx.handleEvents(events);
      ctx.setState("connected");
      schedule(data.has_more ? 150 : POLLING_INTERVAL_MS);
    } catch (error) {
      if (stopped || axios.isCancel(error)) return;
      const status = getAxiosStatus(error);
      if (status === 401) {
        stopped = true;
        ctx.setState("disconnected");
        return;
      }
      failures += 1;
      const retryAfter = getAxiosRetryAfterMs(error, POLLING_BACKOFF_MAX_MS);
      ctx.setState(failures >= 4 ? "disconnected" : "reconnecting");
      const delay =
        retryAfter !== null
          ? Math.min(POLLING_BACKOFF_MAX_MS, retryAfter + Math.floor(Math.random() * 250))
          : jitteredBackoff(failures, POLLING_BACKOFF_BASE_MS, POLLING_BACKOFF_MAX_MS);
      schedule(delay);
    } finally {
      inFlight = false;
      controller = null;
    }
  };

  const handleVisibilityChange = () => {
    if (stopped) return;
    if (document.hidden) {
      clearTimer();
      return;
    }
    if (inFlight) return;
    const elapsed = Date.now() - lastPollAt;
    schedule(elapsed >= 2_000 ? 0 : 2_000 - elapsed);
  };

  const handleOnline = () => {
    if (stopped || inFlight) return;
    clearTimer();
    schedule(0);
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
  window.addEventListener("online", handleOnline);
  schedule(0);

  return {
    stop: () => {
      stopped = true;
      clearTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
      controller?.abort();
      controller = null;
    },
  };
}

function startSseTransport(ctx: TransportContext): TransportHandle {
  let stopped = false;
  let controller: AbortController | null = null;
  let reconnectTimer: number | null = null;
  let failures = 0;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const scheduleReconnect = (delayMs: number) => {
    if (stopped) return;
    clearReconnect();
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, Math.max(0, delayMs));
  };

  const connect = async () => {
    if (stopped) return;
    const token = authStorage.getToken();
    if (!token) {
      ctx.setState("idle");
      return;
    }
    const modules = ctx.getModules();
    if (modules.length === 0) {
      ctx.setState("idle");
      return;
    }

    controller = new AbortController();
    ctx.setState(failures > 0 ? "reconnecting" : "connecting");

    const url = new URL(getRealtimeUrl(), window.location.origin);
    url.searchParams.set("modules", modules.join(","));
    const cursor = ctx.getCursor();
    if (cursor !== null) url.searchParams.set("since_id", String(cursor));

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "text/event-stream",
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
        cache: "no-store",
      });
      if (stopped) return;

      if (response.status === 401 || response.status === 403) {
        stopped = true;
        ctx.setState("disconnected");
        ctx.onUnauthorized();
        return;
      }

      if (!response.ok || !response.body) {
        const retryAfter = parseRetryAfterValue(
          response.headers.get("retry-after"),
          SSE_BACKOFF_MAX_MS,
        );
        failures += 1;
        ctx.setState(failures >= 4 ? "disconnected" : "reconnecting");
        const delay =
          retryAfter !== null
            ? Math.min(SSE_BACKOFF_MAX_MS, retryAfter + Math.floor(Math.random() * 250))
            : jitteredBackoff(failures, SSE_BACKOFF_BASE_MS, SSE_BACKOFF_MAX_MS);
        scheduleReconnect(delay);
        return;
      }

      failures = 0;
      ctx.setState("connected");
      reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const consumeFrames = () => {
        for (;;) {
          const separator = /\r?\n\r?\n/.exec(buffer);
          if (!separator || separator.index === undefined) break;
          const rawFrame = buffer.slice(0, separator.index);
          buffer = buffer.slice(separator.index + separator[0].length);
          if (!rawFrame.trim()) continue;

          let eventName = "message";
          let dataStr = "";
          let eventId: string | null = null;

          for (const line of rawFrame.split(/\r?\n/)) {
            if (!line || line.startsWith(":")) continue;
            const colonIndex = line.indexOf(":");
            const field = colonIndex === -1 ? line : line.slice(0, colonIndex);
            let value = colonIndex === -1 ? "" : line.slice(colonIndex + 1);
            if (value.startsWith(" ")) value = value.slice(1);
            if (field === "event") eventName = value;
            else if (field === "data") dataStr = dataStr ? `${dataStr}\n${value}` : value;
            else if (field === "id") eventId = value;
          }

          if (!dataStr) continue;

          if (eventName === "realtime") {
            try {
              const parsed = JSON.parse(dataStr) as RealtimeEvent;
              if (eventId && /^\d+$/.test(eventId)) {
                parsed.id = Number(eventId);
                ctx.setCursor(Number(eventId));
              } else if (typeof parsed.id === "number") {
                ctx.setCursor(parsed.id);
              }
              ctx.handleEvents([parsed]);
            } catch {
              // Un evento malformado no debe cortar el stream.
            }
          } else if (eventName === "connected") {
            try {
              const info = JSON.parse(dataStr) as { cursor?: unknown };
              if (typeof info.cursor === "number") ctx.setCursor(info.cursor);
            } catch {
              // Informacion de conexion opcional.
            }
            ctx.setState("connected");
          }
        }
      };

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        consumeFrames();
      }
      buffer += decoder.decode();
      consumeFrames();

      if (stopped) return;
      // Cierre ordenado del servidor (p. ej. duracion maxima): reconexion suave.
      ctx.setState("reconnecting");
      scheduleReconnect(1_000 + Math.floor(Math.random() * 500));
    } catch (error) {
      if (stopped || isAbortError(error) || axios.isCancel(error)) return;
      failures += 1;
      ctx.setState(failures >= 4 ? "disconnected" : "reconnecting");
      scheduleReconnect(jitteredBackoff(failures, SSE_BACKOFF_BASE_MS, SSE_BACKOFF_MAX_MS));
    } finally {
      if (reader) {
        try {
          await reader.cancel();
        } catch {
          // El lector ya puede estar cerrado.
        }
        reader = null;
      }
    }
  };

  const handleOnline = () => {
    if (stopped) return;
    if (reconnectTimer !== null) {
      clearReconnect();
      scheduleReconnect(0);
    }
  };

  window.addEventListener("online", handleOnline);
  void connect();

  return {
    stop: () => {
      stopped = true;
      clearReconnect();
      window.removeEventListener("online", handleOnline);
      controller?.abort();
      controller = null;
      if (reader) {
        void reader.cancel().catch(() => undefined);
        reader = null;
      }
    },
  };
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [connectionState, setConnectionState] = useState<RealtimeConnectionState>(() =>
    REALTIME_MODE === "disabled" ? "disabled" : "idle",
  );
  const subscriptionsRef = useRef(new Map<number, RealtimeSubscription>());
  const sequenceRef = useRef(1);
  const transportRef = useRef<TransportHandle | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const redirectingRef = useRef(false);
  const cursorRef = useRef<number | null>(null);
  const cursorTokenRef = useRef<string | null>(authStorage.getToken());
  const modulesSignatureRef = useRef("");
  const seenIdsRef = useRef<Set<string>>(new Set());
  const seenOrderRef = useRef<string[]>([]);

  const getActiveModules = useCallback((): string[] => {
    const modules = new Set<string>();
    for (const subscription of subscriptionsRef.current.values()) {
      for (const module of subscription.modules) {
        const normalized = module.trim().toLowerCase();
        if (normalized) modules.add(normalized);
      }
    }
    return [...modules].sort();
  }, []);

  const handleEvents = useCallback((events: RealtimeEvent[]) => {
    for (const event of events) {
      if (event.id !== undefined && event.id !== null) {
        const idKey = String(event.id);
        if (seenIdsRef.current.has(idKey)) continue;
        seenIdsRef.current.add(idKey);
        seenOrderRef.current.push(idKey);
        if (seenOrderRef.current.length > MAX_SEEN_EVENT_IDS) {
          const oldest = seenOrderRef.current.shift();
          if (oldest) seenIdsRef.current.delete(oldest);
        }
      }

      const eventModules = [event.module, ...(event.related_modules ?? [])]
        .map((module) => String(module ?? "").trim().toLowerCase())
        .filter(Boolean);
      invalidateApiCacheForModules(eventModules);
      const eventModuleSet = new Set(eventModules);

      for (const subscription of subscriptionsRef.current.values()) {
        const matches = subscription.modules.some((module) =>
          eventModuleSet.has(module.trim().toLowerCase()),
        );
        if (!matches) continue;
        try {
          subscription.onEvent(event);
        } catch (error) {
          console.error("Error procesando evento en tiempo real:", error);
        }
      }
    }
  }, []);

  const stopTransport = useCallback(() => {
    transportRef.current?.stop();
    transportRef.current = null;
  }, []);

  const handleUnauthorized = useCallback(() => {
    authStorage.clear();
    if (!redirectingRef.current && window.location.pathname !== "/login") {
      redirectingRef.current = true;
      window.location.href = "/login";
    }
  }, []);

  const syncTransport = useCallback(() => {
    if (!mountedRef.current) return;
    const modules = getActiveModules();
    const signature = modules.join(",");

    if (REALTIME_MODE === "disabled") {
      stopTransport();
      modulesSignatureRef.current = signature;
      setConnectionState("disabled");
      return;
    }

    const token = authStorage.getToken();
    if (!token || subscriptionsRef.current.size === 0 || modules.length === 0) {
      stopTransport();
      modulesSignatureRef.current = signature;
      setConnectionState("idle");
      return;
    }

    if (cursorTokenRef.current !== token) {
      cursorRef.current = null;
      cursorTokenRef.current = token;
      seenIdsRef.current.clear();
      seenOrderRef.current = [];
      redirectingRef.current = false;
    }

    if (transportRef.current && modulesSignatureRef.current === signature) return;

    stopTransport();
    modulesSignatureRef.current = signature;

    const ctx: TransportContext = {
      getModules: getActiveModules,
      getCursor: () => cursorRef.current,
      setCursor: (value: number) => {
        cursorRef.current = value;
      },
      handleEvents,
      setState: (state) => {
        if (mountedRef.current) setConnectionState(state);
      },
      onUnauthorized: handleUnauthorized,
    };

    transportRef.current =
      REALTIME_MODE === "sse" ? startSseTransport(ctx) : startPollingTransport(ctx);
  }, [getActiveModules, handleEvents, handleUnauthorized, stopTransport]);

  const scheduleSync = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      syncTransport();
    }, SYNC_DEBOUNCE_MS);
  }, [syncTransport]);

  useEffect(() => {
    mountedRef.current = true;
    if (REALTIME_MODE === "disabled") setConnectionState("disabled");

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "sge_tecba_token" || event.key === null) {
        cursorRef.current = null;
        cursorTokenRef.current = null;
        scheduleSync();
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("storage", handleStorage);
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      stopTransport();
    };
  }, [scheduleSync, stopTransport]);

  const subscribe = useCallback(
    (subscription: RealtimeSubscription) => {
      const id = sequenceRef.current;
      sequenceRef.current += 1;
      subscriptionsRef.current.set(id, subscription);
      scheduleSync();
      return () => {
        subscriptionsRef.current.delete(id);
        scheduleSync();
      };
    },
    [scheduleSync],
  );

  const contextValue = useMemo(
    () => ({ connectionState, subscribe }),
    [connectionState, subscribe],
  );

  return <RealtimeContext.Provider value={contextValue}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used inside RealtimeProvider");
  return ctx;
}
