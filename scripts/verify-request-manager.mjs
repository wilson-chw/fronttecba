// Verificacion ejecutable del gestor centralizado de peticiones HTTP.
// Uso: node scripts/verify-request-manager.mjs
// Compila una copia temporal de src/api/requestManager.ts con esbuild y la
// ejercita contra un servidor HTTP local (no toca produccion ni la base de datos).

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import axios from "axios";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const testEnv = {
  VITE_API_MAX_CONCURRENT_REQUESTS: "3",
  VITE_CATALOG_CACHE_TTL_MS: "120000",
  VITE_API_MAX_RETRIES: "2",
  VITE_API_RETRY_BASE_DELAY_MS: "100",
  VITE_API_RETRY_MAX_DELAY_MS: "600",
};

const workDir = await mkdtemp(path.join(tmpdir(), "sge-req-manager-"));
const sourcePath = path.join(projectRoot, "src", "api", "requestManager.ts");
const bundledJs = path.join(workDir, "requestManager.test.cjs");
const patchedTs = path.join(workDir, "requestManager.test.ts");

// Polyfills minimos para ejecutar el modulo de navegador en Node.
globalThis.__SGE_TEST_ENV = testEnv;
globalThis.window = {
  setTimeout: (...args) => setTimeout(...args),
  clearTimeout: (...args) => clearTimeout(...args),
  location: { pathname: "/" },
};

const source = await readFile(sourcePath, "utf8");
await writeFile(patchedTs, source.replaceAll("import.meta.env", "globalThis.__SGE_TEST_ENV"), "utf8");
await build({
  entryPoints: [patchedTs],
  outfile: bundledJs,
  bundle: true,
  format: "cjs",
  platform: "node",
  nodePaths: [path.join(projectRoot, "node_modules")],
  logLevel: "silent",
});

const requireFromScript = createRequire(import.meta.url);
const requestManager = requireFromScript(bundledJs);

const { managedAdapter, invalidateApiCache } = requestManager;

const state = {
  slowActive: 0,
  slowMaxActive: 0,
  slowStarted: 0,
  slowStartOrder: [],
  carrerasCounts: new Map(),
  carreraCounter: 0,
  flakyAttempts: 0,
  retryAfterAttempts: 0,
  post503Attempts: 0,
  mutableVersion: 0,
};

function resetState() {
  state.slowActive = 0;
  state.slowMaxActive = 0;
  state.slowStarted = 0;
  state.slowStartOrder = [];
  state.flakyAttempts = 0;
  state.retryAfterAttempts = 0;
  state.post503Attempts = 0;
  invalidateApiCache();
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const respond = (status, payload, headers = {}) => {
    const body = JSON.stringify(payload);
    res.writeHead(status, { "Content-Type": "application/json", ...headers });
    res.end(body);
  };

  if (url.pathname === "/slow") {
    state.slowStarted += 1;
    state.slowActive += 1;
    state.slowMaxActive = Math.max(state.slowMaxActive, state.slowActive);
    state.slowStartOrder.push(`${req.method} ${url.searchParams.get("i") ?? url.searchParams.get("tag") ?? ""}`);
    try {
      await delay(120);
      respond(200, { ok: true, i: url.searchParams.get("i") });
    } finally {
      state.slowActive -= 1;
    }
    return;
  }

  if (url.pathname === "/carreras") {
    const auth = req.headers.authorization ?? "anon";
    const tag = url.searchParams.get("tag") ?? "";
    const key = `${auth}|${tag}`;
    state.carrerasCounts.set(key, (state.carrerasCounts.get(key) ?? 0) + 1);
    state.carreraCounter += 1;
    await delay(30);
    respond(200, { count: state.carrerasCounts.get(key), global: state.carreraCounter });
    return;
  }

  if (url.pathname === "/flaky") {
    state.flakyAttempts += 1;
    if (state.flakyAttempts <= 2) respond(503, { detail: "ocupado" });
    else respond(200, { attempts: state.flakyAttempts });
    return;
  }

  if (url.pathname === "/retry-after") {
    state.retryAfterAttempts += 1;
    if (state.retryAfterAttempts === 1) respond(429, { detail: "espera" }, { "Retry-After": "1" });
    else respond(200, { attempts: state.retryAfterAttempts });
    return;
  }

  if (url.pathname === "/flaky-post" && req.method === "POST") {
    state.post503Attempts += 1;
    respond(503, { detail: "no reintentar" });
    return;
  }

  if (url.pathname === "/mutable" && req.method === "POST") {
    state.mutableVersion += 1;
    respond(200, { version: state.mutableVersion });
    return;
  }

  respond(404, { detail: "no encontrado" });
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const baseURL = `http://127.0.0.1:${port}`;

const client = axios.create({ baseURL, timeout: 5000, adapter: managedAdapter });

const results = [];
function pass(name, detail) {
  results.push(`OK  ${name}${detail ? ` — ${detail}` : ""}`);
}

try {
  // 1. Limite de concurrencia (3) con solicitudes distintas.
  resetState();
  const concurrentResponses = await Promise.all(
    Array.from({ length: 9 }, (_, index) => client.get("/slow", { params: { i: index } })),
  );
  assert.equal(concurrentResponses.length, 9);
  assert.ok(state.slowMaxActive <= 3, `maxActive=${state.slowMaxActive}`);
  assert.equal(state.slowActive, 0);
  pass("Concurrencia maxima", `9 GET distintos, maximo simultaneo=${state.slowMaxActive}`);

  // 2. Deduplicacion de GET equivalentes en vuelo.
  resetState();
  const dedupeResponses = await Promise.all(
    Array.from({ length: 5 }, () =>
      client.get("/carreras", { params: { tag: "dedupe" }, headers: { Authorization: "Bearer A" } }),
    ),
  );
  const dedupeRequests = state.carrerasCounts.get("Bearer A|dedupe") ?? 0;
  assert.equal(dedupeRequests, 1);
  assert.ok(dedupeResponses.every((response) => response.data.count === 1));
  pass("Deduplicacion GET", `5 peticiones identicas -> ${dedupeRequests} solicitud HTTP`);

  // 3. Cache de catalogos: reutilizacion y separacion por usuario/token.
  resetState();
  await client.get("/carreras", { params: { tag: "cache" }, headers: { Authorization: "Bearer A" } });
  await client.get("/carreras", { params: { tag: "cache" }, headers: { Authorization: "Bearer A" } });
  await client.get("/carreras", { params: { tag: "cache" }, headers: { Authorization: "Bearer B" } });
  const cacheCountA = state.carrerasCounts.get("Bearer A|cache") ?? 0;
  const cacheCountB = state.carrerasCounts.get("Bearer B|cache") ?? 0;
  assert.equal(cacheCountA, 1);
  assert.equal(cacheCountB, 1);
  pass("Cache de catalogos", "2 GET con token A -> 1 HTTP; token B no reutiliza cache de A");

  // 4. Invalidacion de cache tras mutacion.
  await client.post("/mutable", {});
  await client.get("/carreras", { params: { tag: "cache" }, headers: { Authorization: "Bearer A" } });
  const cacheCountAfterMutation = state.carrerasCounts.get("Bearer A|cache") ?? 0;
  assert.equal(cacheCountAfterMutation, 2);
  pass("Invalidacion tras mutacion", "POST exitoso limpia cache; siguiente GET va al servidor");

  // 5. Reintentos GET ante 503 con backoff y limite.
  resetState();
  const startedFlaky = Date.now();
  const flakyResponse = await client.get("/flaky");
  const flakyElapsed = Date.now() - startedFlaky;
  assert.equal(flakyResponse.data.attempts, 3);
  assert.equal(state.flakyAttempts, 3);
  assert.ok(flakyElapsed >= 150, `elapsed=${flakyElapsed}`);
  pass("Reintentos GET 503", `1 GET con 2 fallos -> 3 intentos, ${flakyElapsed} ms con backoff`);

  // 6. Respeto a Retry-After.
  resetState();
  const startedRetryAfter = Date.now();
  const retryAfterResponse = await client.get("/retry-after");
  const retryAfterElapsed = Date.now() - startedRetryAfter;
  assert.equal(retryAfterResponse.data.attempts, 2);
  assert.ok(retryAfterElapsed >= 900, `elapsed=${retryAfterElapsed}`);
  pass("Retry-After", `429 con Retry-After: 1 -> reintento tras ${retryAfterElapsed} ms`);

  // 7. No se reintentan POST.
  resetState();
  await assert.rejects(
    client.post("/flaky-post", { data: { demo: true } }),
    (error) => error?.response?.status === 503,
  );
  assert.equal(state.post503Attempts, 1);
  pass("POST sin reintentos", `POST con 503 -> ${state.post503Attempts} intento`);

  // 8. Prioridad: POST (alta) se adelanta a GET encolado de baja prioridad.
  resetState();
  const initialSlow = Array.from({ length: 3 }, (_, index) =>
    client.get("/slow", { params: { i: `init-${index}` }, sgePriority: "low" }),
  );
  await delay(20);
  const queuedLow = client.get("/slow", { params: { i: "queued-low" }, sgePriority: "low" });
  const highPost = client.post("/slow", {}, { params: { tag: "high-post" } });
  await Promise.all([...initialSlow, queuedLow, highPost]);
  const postIndex = state.slowStartOrder.indexOf("POST high-post");
  const lowIndex = state.slowStartOrder.indexOf("GET queued-low");
  assert.ok(postIndex >= 0 && lowIndex >= 0 && postIndex < lowIndex, `order=${state.slowStartOrder.join(", ")}`);
  pass("Prioridad de peticiones", `POST alta prioridad inicio antes que GET encolado (${state.slowStartOrder.join(" > ")})`);

  // 9. Cancelacion con AbortController libera espacios de concurrencia.
  resetState();
  const controllerOne = new AbortController();
  const controllerTwo = new AbortController();
  const abortedRequests = [
    client.get("/slow", { params: { i: "abort-1" }, signal: controllerOne.signal }),
    client.get("/slow", { params: { i: "abort-2" }, signal: controllerTwo.signal }),
  ];
  const regularRequests = Array.from({ length: 4 }, (_, index) =>
    client.get("/slow", { params: { i: `regular-${index}` } }),
  );
  controllerOne.abort();
  controllerTwo.abort();
  const settled = await Promise.allSettled([...abortedRequests, ...regularRequests]);
  const rejected = settled.filter((item) => item.status === "rejected").length;
  const fulfilled = settled.filter((item) => item.status === "fulfilled").length;
  assert.equal(fulfilled, 4);
  assert.ok(rejected >= 1, `rejected=${rejected}`);
  const freshResponse = await client.get("/slow", { params: { i: "fresh" } });
  assert.equal(freshResponse.status, 200);
  assert.ok(state.slowMaxActive <= 3, `maxActive=${state.slowMaxActive}`);
  pass("Cancelacion y liberacion de slots", `${fulfilled} completadas, ${rejected} canceladas, maxActive=${state.slowMaxActive}`);

  console.log(results.join("\n"));
  console.log(`\nRESUMEN: ${results.length} verificaciones aprobadas.`);
} finally {
  await new Promise((resolve) => server.close(resolve));
  await rm(workDir, { recursive: true, force: true });
}
