/**
 * @jest-environment node
 *
 * Behavioural tests for public/sw.js.
 *
 * The worker is a plain script (not a module), so it is evaluated in a vm
 * context with the globals a service worker sees: self, caches, fetch,
 * location, Response. Each test registers handlers through that context and
 * drives them with synthetic install/activate/fetch events.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";

type Handler = (event: unknown) => unknown;

interface StubRequest {
  url: string;
  method: string;
  mode: string;
  headers: { get: (name: string) => string | null };
}

const ORIGIN = "https://retrostack.example";

function makeRequest(path: string, options: { mode?: string; accept?: string } = {}): StubRequest {
  return {
    url: ORIGIN + path,
    method: "GET",
    mode: options.mode ?? "cors",
    headers: { get: (name) => (name.toLowerCase() === "accept" ? (options.accept ?? "*/*") : null) },
  };
}

function keyOf(request: StubRequest | string): string {
  return typeof request === "string" ? new URL(request, ORIGIN).pathname : new URL(request.url).pathname;
}

/** An in-memory Cache Storage that records what the worker stores where. */
function createCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const openStore = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name)!;
  };
  const caches = {
    putFailure: null as Error | null,
    async open(name: string) {
      const store = openStore(name);
      return {
        put(request: StubRequest | string, response: Response): Promise<void> {
          if (caches.putFailure) {
            // Pre-handled so an unawaited rejection cannot take down the test
            // runner; whether the worker tracks the write is asserted through
            // event.waitUntil instead.
            const failure = Promise.reject(caches.putFailure);
            failure.catch(() => undefined);
            return failure;
          }
          store.set(keyOf(request), response);
          return Promise.resolve();
        },
        async addAll(urls: string[]) {
          for (const url of urls) {
            const response = await fetchMock(makeRequest(url));
            store.set(keyOf(url), response);
          }
        },
        async match(request: StubRequest | string) {
          return store.get(keyOf(request));
        },
      };
    },
    async match(request: StubRequest | string, options?: { cacheName?: string }) {
      const names = options?.cacheName ? [options.cacheName] : [...stores.keys()];
      for (const name of names) {
        const hit = stores.get(name)?.get(keyOf(request));
        if (hit) return hit;
      }
      return undefined;
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name: string) {
      return stores.delete(name);
    },
    /** Test helper: what a named cache holds, by pathname. */
    entries(name: string): string[] {
      return [...(stores.get(name)?.keys() ?? [])];
    },
    seed(name: string) {
      openStore(name);
    },
  };
  return caches;
}

let fetchMock: jest.Mock<Promise<Response>, [StubRequest]>;
let caches: ReturnType<typeof createCaches>;
let handlers: Record<string, Handler>;
let context: Record<string, unknown>;

function loadWorker() {
  const source = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  handlers = {};
  fetchMock = jest.fn(async (request: StubRequest) => new Response(`body of ${keyOf(request)}`, { status: 200 }));
  caches = createCaches();
  const self = {
    addEventListener: (type: string, handler: Handler) => {
      handlers[type] = handler;
    },
    skipWaiting: jest.fn(),
    clients: { claim: jest.fn() },
  };
  context = {
    self,
    caches,
    fetch: (request: StubRequest) => fetchMock(request),
    location: { origin: ORIGIN },
    Response,
    URL,
    console,
    Promise,
  };
  runInNewContext(source, context, { filename: "public/sw.js" });
  return { source };
}

async function install(): Promise<void> {
  const waits: Promise<unknown>[] = [];
  handlers.install({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
  await Promise.all(waits);
}

async function activate(): Promise<void> {
  const waits: Promise<unknown>[] = [];
  handlers.activate({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
  await Promise.all(waits);
}

async function dispatchFetch(request: StubRequest): Promise<{ response: Response | null; waits: Promise<unknown>[] }> {
  let responded: Promise<Response> | null = null;
  const waits: Promise<unknown>[] = [];
  handlers.fetch({
    request,
    respondWith: (promise: Promise<Response>) => {
      responded = promise;
    },
    waitUntil: (promise: Promise<unknown>) => waits.push(promise),
  });
  const response = responded ? await responded : null;
  await Promise.all(waits);
  return { response, waits };
}

function cacheVersion(source: string): string {
  const match = source.match(/^const CACHE_VERSION = "([^"]*)";$/m);
  if (!match) throw new Error("CACHE_VERSION line not found - scripts/stamp-sw.mjs relies on it");
  return match[1];
}

describe("public/sw.js", () => {
  beforeEach(() => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps the CACHE_VERSION declaration in the shape the build stamps", () => {
    const { source } = loadWorker();
    expect(cacheVersion(source)).toBeTruthy();
  });

  it("answers a failed non-navigation request with 503, never with the cached homepage", async () => {
    loadWorker();
    await install();
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const { response } = await dispatchFetch(makeRequest("/examples/cyber-8x8-128.bin"));

    expect(response?.status).toBe(503);
    expect(await response!.text()).not.toMatch(/body of \//);
  });

  it("falls back to the cached homepage for a failed navigation", async () => {
    loadWorker();
    await install();
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const { response } = await dispatchFetch(makeRequest("/tools/character-rom-editor/", { mode: "navigate", accept: "text/html" }));

    expect(response?.status).toBe(200);
    expect(await response!.text()).toBe("body of /");
  });

  it.each(["/tools/index.txt", "/tools/__next._tree.txt"])(
    "serves the router data payload %s network-first, so a new build's chunk paths win over the cached copy",
    async (path) => {
      loadWorker();
      await install();
      await dispatchFetch(makeRequest(path));
      fetchMock.mockResolvedValueOnce(new Response("fresh build", { status: 200 }));

      const { response } = await dispatchFetch(makeRequest(path));

      expect(await response!.text()).toBe("fresh build");
      expect(await (await caches.match(path))!.text()).toBe("fresh build");
    },
  );

  it("stores content-hashed assets in a cache that is not keyed by build", async () => {
    const { source } = loadWorker();
    await dispatchFetch(makeRequest("/_next/static/chunks/app-abc123.js"));

    const staticCaches = (await caches.keys()).filter((name) => caches.entries(name).includes("/_next/static/chunks/app-abc123.js"));
    expect(staticCaches).toHaveLength(1);
    expect(staticCaches[0]).not.toContain(cacheVersion(source));
  });

  it("leaves the Monaco bundle to the browser cache instead of any service-worker cache", async () => {
    loadWorker();
    const { response } = await dispatchFetch(makeRequest("/monaco/vs/loader.js"));

    expect(response).toBeNull();
    const holders = (await caches.keys()).filter((name) => caches.entries(name).includes("/monaco/vs/loader.js"));
    expect(holders).toHaveLength(0);
  });

  it("stores unhashed images in the build-keyed cache, so a deploy refreshes them", async () => {
    const { source } = loadWorker();
    await dispatchFetch(makeRequest("/images/tips/drawing/click-toggle.png"));

    const holders = (await caches.keys()).filter((name) => caches.entries(name).includes("/images/tips/drawing/click-toggle.png"));
    expect(holders).toHaveLength(1);
    expect(holders[0]).toContain(cacheVersion(source));
  });

  it("removes other builds' page caches and legacy versioned static caches, keeping the shared static cache", async () => {
    const { source } = loadWorker();
    caches.seed("retrostack-pages-oldbuild");
    caches.seed("retrostack-static-v4");
    caches.seed("retrostack-static");
    caches.seed(`retrostack-pages-${cacheVersion(source)}`);

    await activate();

    expect((await caches.keys()).sort()).toEqual([`retrostack-pages-${cacheVersion(source)}`, "retrostack-static"].sort());
  });

  it("leaves caches it did not create alone, such as the assistant's downloaded model", async () => {
    const { source } = loadWorker();
    for (const name of ["webllm/config", "webllm/wasm", "webllm/model"]) caches.seed(name);
    caches.seed("retrostack-pages-oldbuild");

    await activate();

    expect((await caches.keys()).sort()).toEqual(["webllm/config", "webllm/model", "webllm/wasm"].sort());
    expect(cacheVersion(source)).toBeTruthy();
  });

  it("leaves requests to other origins, such as model downloads, to the network", async () => {
    loadWorker();
    const request = { ...makeRequest("/"), url: "https://huggingface.co/mlc-ai/Qwen3-1.7B-q4f32_1-MLC/resolve/main/params_shard_0.bin" };

    const { response } = await dispatchFetch(request);

    expect(response).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("hands cache writes to waitUntil and survives a failing write", async () => {
    loadWorker();
    caches.putFailure = new Error("QuotaExceededError");

    const { response, waits } = await dispatchFetch(makeRequest("/_next/static/chunks/app-abc123.js"));

    expect(response?.status).toBe(200);
    expect(waits.length).toBeGreaterThan(0);
    // The write's failure is the worker's to absorb: a rejected waitUntil
    // promise would end the fetch event with an error in a real browser.
    await expect(Promise.all(waits)).resolves.toBeDefined();
  });
});
