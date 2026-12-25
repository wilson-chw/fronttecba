import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

export type RequestPriority = "highest" | "high" | "normal" | "low";

declare module "axios" {
  export interface AxiosRequestConfig {
    sgePriority?: RequestPriority;
    sgeSkipCache?: boolean;
    sgeSkipDedupe?: boolean;
    sgeSkipRetry?: boolean;
  }
}

function envInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export const HTTP_CONFIG = {
  maxConcurrent: envInt(import.meta.env.VITE_API_MAX_CONCURRENT_REQUESTS, 3, 1, 12),
  catalogCacheTtlMs: envInt(import.meta.env.VITE_CATALOG_CACHE_TTL_MS, 120_000, 0, 3_600_000),
  maxRetries: envInt(import.meta.env.VITE_API_MAX_RETRIES, 2, 0, 5),
  retryBaseDelayMs: envInt(import.meta.env.VITE_API_RETRY_BASE_DELAY_MS, 500, 100, 10_000),
  retryMaxDelayMs: envInt(import.meta.env.VITE_API_RETRY_MAX_DELAY_MS, 8_000, 500, 60_000),
  retryAfterMaxMs: 60_000,
};

const PRIORITY_VALUE: Record<RequestPriority, number> = {
  highest: 0,
  high: 1,
  normal: 2,
  low: 3,
};

type CatalogCacheRule = {
  pattern: RegExp;
  modules: string[];
  ttlMs?: number;
};

// Solo catálogos y listados de apoyo se cachean. No se cachean datos transaccionales
// ni búsquedas dinámicas (p. ej. buscador de estudiantes).
const CATALOG_CACHE_RULES: CatalogCacheRule[] = [
  { pattern: /^\/carreras$/, modules: ["carreras", "carrera"] },
  { pattern: /^\/facultades$/, modules: ["facultades", "facultad"] },
  { pattern: /^\/periodos-academicos$/, modules: ["periodos_academicos", "periodos-academicos", "periodos"] },
  { pattern: /^\/periodos-academicos\/modalidades$/, modules: ["periodos_academicos", "modalidades", "modalidad"] },
  { pattern: /^\/periodos-clase(?:\/.*)?$/, modules: ["periodos_clase", "periodos-clase", "periodos"] },
  { pattern: /^\/mallas$/, modules: ["mallas", "malla"] },
  { pattern: /^\/docentes$/, modules: ["docentes", "docente"] },
  { pattern: /^\/oferta-asignaturas\/catalogos\/.*$/, modules: ["ofertas", "oferta_asignaturas", "catalogos"] },
  { pattern: /^\/matriculaciones\/catalogos\/(?!estudiantes$).*$/, modules: ["matriculaciones", "catalogos"] },
  { pattern: /^\/estudiantes\/catalogos\/.*$/, modules: ["estudiantes", "catalogos"] },
  { pattern: /^\/grupos$/, modules: ["grupos", "grupo", "catalogos"] },
  { pattern: /^\/turnos$/, modules: ["turnos", "turno", "catalogos"] },
  { pattern: /^\/niveles-academicos$/, modules: ["niveles", "nivel_academico", "catalogos"] },
  { pattern: /^\/asignaturas$/, modules: ["asignaturas", "asignatura"] },
  { pattern: /^\/pensum$/, modules: ["pensum", "mallas"] },
  { pattern: /^\/usuarios\/catalogos\/.*$/, modules: ["usuarios", "catalogos"] },
  { pattern: /^\/parametros-institucionales$/, modules: ["parametros", "parametros_institucionales", "parametros-institucionales"] },
];

type CacheEntry = {
  key: string;
  modules: string[];
  expiresAt: number;
  response: AxiosResponse;
};

const cacheStore = new Map<string, CacheEntry>();
let cacheEpoch = 0;

export function invalidateApiCache(): void {
  cacheStore.clear();
  cacheEpoch += 1;
}

export function invalidateApiCacheForModules(modules: string[]): void {
  const normalized = new Set(
    modules
      .map((module) => module.trim().toLowerCase())
      .filter(Boolean),
  );
  if (normalized.size === 0) return;
  let changed = false;
  for (const [key, entry] of cacheStore.entries()) {
    if (entry.modules.some((module) => normalized.has(module))) {
      cacheStore.delete(key);
      changed = true;
    }
  }
  if (changed) cacheEpoch += 1;
}

export function getApiCacheSize(): number {
  return cacheStore.size;
}

export function cancelQueuedRequestsFromOtherPaths(currentPath: string): void {
  scheduler.cancelQueued(
    (task) => task.cancelable && task.path !== null && task.path !== currentPath,
  );
}

function hashString(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(index)) | 0;
  }
  return (hash >>> 0).toString(36);
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function requestPath(config: InternalAxiosRequestConfig): string {
  let url = config.url ?? "";
  if (/^https?:\/\//i.test(url)) {
    try {
      url = new URL(url).pathname;
    } catch {
      // Si la URL no se puede interpretar se usa tal cual.
    }
  }
  return url.startsWith("/") ? url : `/${url}`;
}

function getAuthorizationHeader(config: InternalAxiosRequestConfig): string | null {
  const headers = config.headers as unknown as {
    get?: (name: string) => unknown;
    Authorization?: unknown;
    authorization?: unknown;
  };
  if (headers && typeof headers.get === "function") {
    const value = headers.get("Authorization") ?? headers.get("authorization");
    if (typeof value === "string" && value) return value;
  }
  const direct = headers?.Authorization ?? headers?.authorization;
  return typeof direct === "string" && direct ? direct : null;
}

function buildRequestKey(config: InternalAxiosRequestConfig): string {
  const method = (config.method ?? "get").toUpperCase();
  const authScope = hashString(getAuthorizationHeader(config) ?? "anon");
  const params = stableStringify(config.params ?? null);
  const responseType = config.responseType ?? "json";
  return `${method}|${config.baseURL ?? ""}|${requestPath(config)}|${params}|${responseType}|${authScope}`;
}

function resolveCacheRule(config: InternalAxiosRequestConfig): CatalogCacheRule | null {
  if (config.responseType && config.responseType !== "json") return null;
  const path = requestPath(config);
  return CATALOG_CACHE_RULES.find((rule) => rule.pattern.test(path)) ?? null;
}

function cloneData<T>(data: T): T {
  if (data === null || typeof data !== "object") return data;
  if (
    data instanceof Blob ||
    data instanceof ArrayBuffer ||
    data instanceof FormData ||
    data instanceof URLSearchParams
  ) {
    return data;
  }
  try {
    if (typeof structuredClone === "function") return structuredClone(data);
    return JSON.parse(JSON.stringify(data)) as T;
  } catch {
    return data;
  }
}

function createCanceledError(config: InternalAxiosRequestConfig): AxiosError {
  // En runtime CanceledError(message, config, request); los tipos de axios heredan
  // la firma de AxiosError, por eso se tipa el constructor explicitamente.
  const CanceledErrorCtor = axios.CanceledError as unknown as new (
    message?: string,
    config?: InternalAxiosRequestConfig,
    request?: unknown,
  ) => AxiosError;
  return new CanceledErrorCtor("Solicitud cancelada.", config);
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return Boolean(signal?.aborted);
}

function resolvePriority(config: InternalAxiosRequestConfig): number {
  const custom = config.sgePriority;
  if (custom && custom in PRIORITY_VALUE) return PRIORITY_VALUE[custom];
  const method = (config.method ?? "get").toUpperCase();
  const path = requestPath(config);
  if (path === "/auth/login") return PRIORITY_VALUE.highest;
  if (method !== "GET" && method !== "HEAD") return PRIORITY_VALUE.high;
  if (config.responseType && config.responseType !== "json") return PRIORITY_VALUE.low;
  if ((config.timeout ?? 0) > 60_000) return PRIORITY_VALUE.low;
  if (path.startsWith("/realtime/")) return PRIORITY_VALUE.low;
  return PRIORITY_VALUE.normal;
}

type QueueEntry = {
  priority: number;
  sequence: number;
  path: string | null;
  cancelable: boolean;
  started: boolean;
  cancelled: boolean;
  start: () => void;
  cancel: () => void;
};

class RequestScheduler {
  private readonly queue: QueueEntry[] = [];
  private active = 0;
  private sequence = 0;

  constructor(private readonly maxConcurrent: number) {}

  enqueue(entry: QueueEntry): void {
    entry.sequence = this.sequence;
    this.sequence += 1;
    const insertAt = this.queue.findIndex(
      (candidate) =>
        entry.priority < candidate.priority ||
        (entry.priority === candidate.priority && entry.sequence < candidate.sequence),
    );
    if (insertAt === -1) this.queue.push(entry);
    else this.queue.splice(insertAt, 0, entry);
    this.drain();
  }

  private drain(): void {
    while (this.active < this.maxConcurrent && this.queue.length > 0) {
      const entry = this.queue.shift();
      if (!entry) return;
      if (entry.cancelled) continue;
      entry.started = true;
      this.active += 1;
      entry.start();
    }
  }

  release(): void {
    this.active = Math.max(0, this.active - 1);
    this.drain();
  }

  cancelQueued(predicate: (entry: QueueEntry) => boolean): void {
    let changed = false;
    for (const entry of this.queue) {
      if (!entry.started && !entry.cancelled && predicate(entry)) {
        entry.cancelled = true;
        changed = true;
        entry.cancel();
      }
    }
    if (changed) {
      for (let index = this.queue.length - 1; index >= 0; index -= 1) {
        if (this.queue[index].cancelled && !this.queue[index].started) {
          this.queue.splice(index, 1);
        }
      }
      this.drain();
    }
  }

  getStats(): { active: number; queued: number } {
    return { active: this.active, queued: this.queue.length };
  }
}

const scheduler = new RequestScheduler(HTTP_CONFIG.maxConcurrent);

type AttemptOutcome =
  | { ok: true; response: AxiosResponse }
  | { ok: false; error: unknown };

function getHeaderValue(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const target = name.toLowerCase();
  const candidate = headers as {
    get?: (key: string) => unknown;
    [key: string]: unknown;
  };
  if (typeof candidate.get === "function") {
    const value = candidate.get(name) ?? candidate.get(target);
    if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : null;
    return typeof value === "string" ? value : null;
  }
  for (const key of Object.keys(candidate)) {
    if (key.toLowerCase() === target) {
      const value = candidate[key];
      if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : null;
      return typeof value === "string" ? value : null;
    }
  }
  return null;
}

function parseRetryAfterMs(error: unknown): number | null {
  if (!(error instanceof AxiosError) || !error.response) return null;
  const raw = getHeaderValue(error.response.headers, "retry-after");
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(seconds)) return null;
    return Math.min(Math.max(0, seconds * 1000), HTTP_CONFIG.retryAfterMaxMs);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isFinite(dateMs)) return null;
  return Math.min(Math.max(0, dateMs - Date.now()), HTTP_CONFIG.retryAfterMaxMs);
}

function isRetryableError(error: unknown, config: InternalAxiosRequestConfig): boolean {
  const method = (config.method ?? "get").toUpperCase();
  if (method !== "GET" && method !== "HEAD") return false;
  if (axios.isCancel(error)) return false;
  if (!(error instanceof AxiosError)) {
    return error instanceof TypeError;
  }
  if (error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT) {
    return false;
  }
  const status = error.response?.status;
  if (status === undefined) return error.code === AxiosError.ERR_NETWORK || error.code === undefined;
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function computeRetryDelayMs(error: unknown, attempt: number): number {
  const retryAfter = parseRetryAfterMs(error);
  if (retryAfter !== null) {
    return Math.min(HTTP_CONFIG.retryAfterMaxMs, retryAfter + Math.floor(Math.random() * 250));
  }
  const base = Math.min(
    HTTP_CONFIG.retryBaseDelayMs * 2 ** attempt,
    HTTP_CONFIG.retryMaxDelayMs,
  );
  const jittered = base / 2 + Math.random() * (base / 2);
  return Math.round(jittered);
}

function sleepWithSignal(
  ms: number,
  signal: AbortSignal,
  config: InternalAxiosRequestConfig,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(createCanceledError(config));
      return;
    }
    const onAbort = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(createCanceledError(config));
    };
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

let baseAdapter: AxiosAdapter;

function getBaseAdapter(): AxiosAdapter {
  if (!baseAdapter) {
    baseAdapter = axios.getAdapter(axios.defaults.adapter);
  }
  return baseAdapter;
}

function scheduleAttempt(
  config: InternalAxiosRequestConfig,
  signal: AbortSignal,
  originPath: string | null,
): Promise<AttemptOutcome> {
  return new Promise((resolve) => {
    let settled = false;
    let queuedEntry: QueueEntry | null = null;

    const finish = (outcome: AttemptOutcome) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", handleAbort);
      resolve(outcome);
    };

    const handleAbort = () => {
      if (queuedEntry && !queuedEntry.started) {
        queuedEntry.cancelled = true;
      }
      finish({ ok: false, error: createCanceledError(config) });
    };

    const method = (config.method ?? "get").toUpperCase();
    const queueEntry: QueueEntry = {
      priority: resolvePriority(config),
      sequence: 0,
      path: originPath,
      cancelable: method === "GET" || method === "HEAD",
      started: false,
      cancelled: false,
      start: async () => {
        if (settled || signal.aborted) {
          scheduler.release();
          finish({ ok: false, error: createCanceledError(config) });
          return;
        }
        try {
          const attemptConfig: InternalAxiosRequestConfig = {
            ...config,
            signal,
          };
          const response = await getBaseAdapter()(attemptConfig);
          finish({ ok: true, response });
        } catch (error) {
          finish({ ok: false, error });
        } finally {
          scheduler.release();
        }
      },
      cancel: () => {
        queueEntry.cancelled = true;
        finish({ ok: false, error: createCanceledError(config) });
      },
    };
    queuedEntry = queueEntry;

    signal.addEventListener("abort", handleAbort, { once: true });
    scheduler.enqueue(queueEntry);
  });
}

async function executeManaged(
  config: InternalAxiosRequestConfig,
  signal: AbortSignal,
  originPath: string | null,
  retryEnabled: boolean,
): Promise<AxiosResponse> {
  const maxRetries = retryEnabled ? HTTP_CONFIG.maxRetries : 0;
  let attempt = 0;

  for (;;) {
    if (signal.aborted) throw createCanceledError(config);
    const outcome = await scheduleAttempt(config, signal, originPath);
    if (outcome.ok) return outcome.response;

    const error = outcome.error;
    if (signal.aborted || axios.isCancel(error)) throw error;
    if (attempt >= maxRetries || !isRetryableError(error, config)) throw error;

    const delay = computeRetryDelayMs(error, attempt);
    attempt += 1;
    await sleepWithSignal(delay, signal, config);
  }
}

type SharedRequest = {
  key: string;
  controller: AbortController;
  waiters: number;
  settled: boolean;
  promise: Promise<AxiosResponse>;
};

const inflightGets = new Map<string, SharedRequest>();

function cancelSharedRequest(shared: SharedRequest): void {
  if (shared.settled) return;
  shared.settled = true;
  inflightGets.delete(shared.key);
  shared.controller.abort();
}

function cacheEntryForResponse(
  config: InternalAxiosRequestConfig,
  rule: CatalogCacheRule,
  response: AxiosResponse,
): CacheEntry {
  const ttl = rule.ttlMs ?? HTTP_CONFIG.catalogCacheTtlMs;
  return {
    key: buildRequestKey(config),
    modules: rule.modules,
    expiresAt: Date.now() + ttl,
    response: {
      ...response,
      data: cloneData(response.data),
    },
  };
}

function startSharedRequest(
  dedupeKey: string,
  config: InternalAxiosRequestConfig,
  originPath: string | null,
  retryEnabled: boolean,
  cacheRule: CatalogCacheRule | null,
): SharedRequest {
  const controller = new AbortController();
  const epochAtStart = cacheEpoch;
  const shared: SharedRequest = {
    key: dedupeKey,
    controller,
    waiters: 0,
    settled: false,
    promise: Promise.resolve() as unknown as Promise<AxiosResponse>,
  };

  const promise = executeManaged(config, controller.signal, originPath, retryEnabled);
  shared.promise = promise;

  promise.then(
    (response) => {
      if (!shared.settled) {
        shared.settled = true;
        inflightGets.delete(dedupeKey);
      }
      if (
        cacheRule &&
        !config.sgeSkipCache &&
        HTTP_CONFIG.catalogCacheTtlMs > 0 &&
        cacheEpoch === epochAtStart &&
        response.status >= 200 &&
        response.status < 300
      ) {
        cacheStore.set(dedupeKey, cacheEntryForResponse(config, cacheRule, response));
      }
    },
    () => {
      if (!shared.settled) {
        shared.settled = true;
        inflightGets.delete(dedupeKey);
      }
    },
  );
  promise.catch(() => {
    // El rechazo se propaga a cada waiter; este catch evita rechazos sin manejar.
  });

  inflightGets.set(dedupeKey, shared);
  return shared;
}

function waitForShared(
  shared: SharedRequest,
  callerConfig: InternalAxiosRequestConfig,
): Promise<AxiosResponse> {
  const callerSignal = callerConfig.signal as AbortSignal | undefined;
  if (isAborted(callerSignal)) return Promise.reject(createCanceledError(callerConfig));

  shared.waiters += 1;
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      callerSignal?.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      shared.waiters -= 1;
      if (shared.waiters <= 0 && !shared.settled) {
        cancelSharedRequest(shared);
      }
      reject(createCanceledError(callerConfig));
    };
    callerSignal?.addEventListener("abort", onAbort, { once: true });
    shared.promise.then(
      (response) => {
        if (settled) return;
        settled = true;
        cleanup();
        shared.waiters -= 1;
        resolve({
          ...response,
          data: cloneData(response.data),
        });
      },
      (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        shared.waiters -= 1;
        reject(error);
      },
    );
  });
}

function wireCallerAbort(
  callerSignal: AbortSignal | undefined,
  controller: AbortController,
): () => void {
  if (!callerSignal) return () => undefined;
  const onAbort = () => controller.abort();
  if (callerSignal.aborted) {
    controller.abort();
    return () => undefined;
  }
  callerSignal.addEventListener("abort", onAbort, { once: true });
  return () => callerSignal.removeEventListener("abort", onAbort);
}

export const managedAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? "get").toUpperCase();
  const callerSignal = config.signal as AbortSignal | undefined;
  if (isAborted(callerSignal)) throw createCanceledError(config);

  const originPath = typeof window !== "undefined" ? window.location.pathname : null;

  if (method === "GET") {
    const cacheRule = resolveCacheRule(config);
    if (cacheRule && !config.sgeSkipCache && HTTP_CONFIG.catalogCacheTtlMs > 0) {
      const cacheKey = buildRequestKey(config);
      const cached = cacheStore.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          ...cached.response,
          config,
          data: cloneData(cached.response.data),
        };
      }
      if (cached) cacheStore.delete(cacheKey);
    }

    if (!config.sgeSkipDedupe) {
      const dedupeKey = buildRequestKey(config);
      const existing = inflightGets.get(dedupeKey);
      const shared =
        existing && !existing.settled
          ? existing
          : startSharedRequest(dedupeKey, config, originPath, !config.sgeSkipRetry, cacheRule);
      return waitForShared(shared, config);
    }
  }

  const controller = new AbortController();
  const cleanup = wireCallerAbort(callerSignal, controller);
  try {
    const response = await executeManaged(
      config,
      controller.signal,
      originPath,
      !config.sgeSkipRetry,
    );
    if (method !== "GET" && method !== "HEAD") {
      invalidateApiCache();
    }
    return response;
  } finally {
    cleanup();
  }
};

export function getRequestSchedulerStats(): { active: number; queued: number } {
  return scheduler.getStats();
}
