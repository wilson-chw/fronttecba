/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_REALTIME_URL?: string;
  readonly VITE_REALTIME_MODE?: string;
  readonly VITE_POLLING_INTERVAL_MS?: string;
  readonly VITE_POLLING_REQUEST_TIMEOUT_MS?: string;
  readonly VITE_API_MAX_CONCURRENT_REQUESTS?: string;
  readonly VITE_CATALOG_CACHE_TTL_MS?: string;
  readonly VITE_API_MAX_RETRIES?: string;
  readonly VITE_API_RETRY_BASE_DELAY_MS?: string;
  readonly VITE_API_RETRY_MAX_DELAY_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
