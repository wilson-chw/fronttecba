export type RealtimeMode = "polling" | "sse" | "disabled";

function envInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseRealtimeMode(value: string | undefined): RealtimeMode {
  const normalized = (value ?? "polling").trim().toLowerCase();
  if (normalized === "sse") return "sse";
  if (normalized === "disabled") return "disabled";
  return "polling";
}

export const REALTIME_MODE: RealtimeMode = parseRealtimeMode(import.meta.env.VITE_REALTIME_MODE);

export const POLLING_INTERVAL_MS = envInt(
  import.meta.env.VITE_POLLING_INTERVAL_MS,
  30_000,
  5_000,
  300_000,
);

export const POLLING_REQUEST_TIMEOUT_MS = envInt(
  import.meta.env.VITE_POLLING_REQUEST_TIMEOUT_MS,
  15_000,
  3_000,
  60_000,
);

export const SSE_BACKOFF_BASE_MS = 3_000;
export const SSE_BACKOFF_MAX_MS = 60_000;
export const POLLING_BACKOFF_BASE_MS = 3_000;
export const POLLING_BACKOFF_MAX_MS = 300_000;
