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

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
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

/**
 * What an entry is stored and found under: the path with its query, as the
 * browser's Cache Storage has it. This stub used to drop the query, which made
 * every `?id=` of a page one entry and hid that the worker treated them as
 * different pages.
 */
function keyOf(request: StubRequest | string): string {
  const url = new URL(typeof request === "string" ? request : request.url, ORIGIN);
  return url.pathname + url.search;
}

/** An entry for the request: its own, or with `ignoreSearch` the first of its path whatever the query. */
function findIn(store: Map<string, Response> | undefined, request: StubRequest | string, ignoreSearch = false): Response | undefined {
  const own = store?.get(keyOf(request));
  if (own || !ignoreSearch || !store) return own;
  const path = keyOf(request).split("?")[0];
  for (const [key, response] of store) if (key.split("?")[0] === path) return response;
  return undefined;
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
        async match(request: StubRequest | string, options?: { ignoreSearch?: boolean }) {
          return findIn(store, request, options?.ignoreSearch);
        },
        async keys() {
          return [...store.keys()].map((pathname) => ({ url: ORIGIN + pathname }));
        },
        async delete(request: StubRequest | string) {
          return store.delete(keyOf(request));
        },
      };
    },
    async match(request: StubRequest | string, options?: { cacheName?: string; ignoreSearch?: boolean }) {
      const names = options?.cacheName ? [options.cacheName] : [...stores.keys()];
      for (const name of names) {
        const hit = findIn(stores.get(name), request, options?.ignoreSearch);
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
    seed(name: string, paths: string[] = []) {
      const store = openStore(name);
      for (const path of paths) store.set(path, new Response(`body of ${path}`));
    },
  };
  return caches;
}

let fetchMock: jest.Mock<Promise<Response>, [StubRequest]>;
let caches: ReturnType<typeof createCaches>;
let handlers: Record<string, Handler>;
let context: Record<string, unknown>;

/** The worker as `scripts/stamp-sw.mjs` leaves it for a build with this id and these static files. */
function stampedAs(build: string, assets: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), "stamp-sw-"));
  try {
    mkdirSync(join(dir, ".next"));
    writeFileSync(join(dir, ".next", "BUILD_ID"), build);
    mkdirSync(join(dir, "out"));
    writeFileSync(join(dir, "out", "sw.js"), readFileSync(join(process.cwd(), "public", "sw.js")));
    for (const asset of assets) {
      mkdirSync(join(dir, "out", dirname(asset)), { recursive: true });
      writeFileSync(join(dir, "out", asset), "");
    }
    execFileSync(process.execPath, [join(process.cwd(), "scripts", "stamp-sw.mjs")], { cwd: dir, stdio: "pipe" });
    return readFileSync(join(dir, "out", "sw.js"), "utf8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Load the worker. A source given is a stamped one; `keep` carries the
 * browser's Cache Storage over from the worker it replaces.
 */
function loadWorker(stamped?: string, keep?: ReturnType<typeof createCaches>) {
  const source = stamped ?? readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  handlers = {};
  fetchMock = jest.fn(async (request: StubRequest) => new Response(`body of ${keyOf(request)}`, { status: 200 }));
  caches = keep ?? createCaches();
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

  describe("the static cache across deploys", () => {
    // Hashed chunks are kept across deploys so a new build fetches only what
    // changed. Nothing ever took one out again: each deploy left about 15 MB
    // behind for good, in storage the browser is asked not to evict.
    const A = ["/_next/static/chunks/a1.js", "/_next/static/chunks/shared.js", "/_next/static/buildA/_buildManifest.js"];
    const B = ["/_next/static/chunks/b1.js", "/_next/static/chunks/shared.js", "/_next/static/buildB/_buildManifest.js"];
    const C = ["/_next/static/chunks/c1.js", "/_next/static/chunks/shared.js", "/_next/static/buildC/_buildManifest.js"];
    const held = () => caches.entries("retrostack-static").sort();

    /** Deploy a build over whatever the browser holds, and cache every file it serves. */
    async function deploy(build: string, assets: string[]) {
      loadWorker(stampedAs(build, assets), caches);
      await install();
      await activate();
      for (const asset of assets) await dispatchFetch(makeRequest(asset));
    }

    it("is stamped with the build's own files, and with nothing else from the export", () => {
      const source = stampedAs("buildA", [...A, "/index.html", "/images/logo.png"]);

      const list = source.match(/^const BUILD_ASSETS = (\[.*\]);$/m);
      expect(JSON.parse(list![1])).toEqual([...A].sort());
      expect(cacheVersion(source)).toBe("buildA");
    });

    it("drops the chunks of a build two deploys back, and keeps the last build's for tabs still open on it", async () => {
      caches = createCaches();
      await deploy("buildA", A);
      await deploy("buildB", B);
      // A tab opened on build A may still ask for its chunks.
      expect(held()).toEqual([...new Set([...A, ...B])].sort());

      await deploy("buildC", C);

      expect(held()).toEqual([...new Set([...B, ...C])].sort());
    });

    it("clears what earlier workers left behind, one deploy after it first learns what a build holds", async () => {
      caches = createCaches();
      // Years of chunks from workers that kept no list.
      caches.seed("retrostack-static", ["/_next/static/chunks/ancient1.js", "/_next/static/chunks/ancient2.js"]);

      await deploy("buildA", A);
      // The build before this one kept no list: its chunks cannot be told from older ones, and a tab may be open on it.
      expect(held()).toEqual(["/_next/static/chunks/ancient1.js", "/_next/static/chunks/ancient2.js", ...A].sort());

      await deploy("buildB", B);
      expect(held()).toEqual([...new Set([...A, ...B])].sort());
    });

    it("removes nothing when the same build's worker activates again", async () => {
      caches = createCaches();
      await deploy("buildA", A);
      await deploy("buildB", B);

      loadWorker(stampedAs("buildB", B), caches);
      await activate();

      expect(held()).toEqual([...new Set([...A, ...B])].sort());
    });

    it("removes nothing in development, where the worker is not stamped and knows no build", async () => {
      loadWorker();
      caches.seed("retrostack-static", ["/_next/static/chunks/dev.js"]);

      await activate();

      expect(held()).toEqual(["/_next/static/chunks/dev.js"]);
    });

    it("starts over from this build when the record of the last one cannot be read", async () => {
      caches = createCaches();
      await deploy("buildA", A);
      const meta = await caches.open("retrostack-meta");
      const [record] = await meta.keys();
      await meta.put(record.url, new Response("not json"));

      await deploy("buildB", B);
      expect(held()).toEqual([...new Set([...A, ...B])].sort());

      await deploy("buildC", C);
      expect(held()).toEqual([...new Set([...B, ...C])].sort());
    });

    it("keeps its record through later deploys, in a cache of its own", async () => {
      caches = createCaches();
      await deploy("buildA", A);
      await deploy("buildB", B);

      expect(await caches.keys()).toEqual(expect.arrayContaining(["retrostack-meta", "retrostack-static", "retrostack-pages-buildB"]));
      expect(await caches.keys()).not.toContain("retrostack-pages-buildA");
    });
  });

  /*
   * An editor's page is one static file whatever document it opens: the id
   * is in the query and read in the browser. The worker stores a page under
   * the address it was asked for, and looked it up by that address alone, so
   * offline it had the page for `?id=A` and none for `?id=B`: opening another
   * document landed on the homepage.
   */
  describe("an offline navigation to another document on a page it has", () => {
    const EDIT = "/tools/chiptune-studio/edit/";
    const navigate = (path: string) => dispatchFetch(makeRequest(path, { mode: "navigate", accept: "text/html" }));

    /** Online visits to these addresses, then the network gone. */
    async function visitedThenOffline(...paths: string[]) {
      loadWorker();
      await install();
      for (const path of paths) await navigate(path);
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    }

    it("answers with that page, not with the homepage", async () => {
      await visitedThenOffline(`${EDIT}?id=A`);

      const { response } = await navigate(`${EDIT}?id=B`);

      expect(response?.status).toBe(200);
      expect(await response!.text()).toBe(`body of ${EDIT}?id=A`);
    });

    it("answers with the page for that very address where it has it", async () => {
      await visitedThenOffline(`${EDIT}?id=A`, `${EDIT}?id=B`);

      expect(await (await navigate(`${EDIT}?id=B`)).response!.text()).toBe(`body of ${EDIT}?id=B`);
    });

    it("answers the page asked for with no query from one stored with a query", async () => {
      await visitedThenOffline(`${EDIT}?id=A`);

      expect(await (await navigate(EDIT)).response!.text()).toBe(`body of ${EDIT}?id=A`);
    });

    it("still falls back to the homepage for a page it has never seen", async () => {
      await visitedThenOffline(`${EDIT}?id=A`);

      expect(await (await navigate("/tools/binary-rom-editor/edit/?id=B")).response!.text()).toBe("body of /");
    });

    // Only a page is the same whatever its query. A data file asked for with another query is another file.
    it("does not answer a request for data with what it stored under another query", async () => {
      loadWorker();
      await install();
      await dispatchFetch(makeRequest("/data/corpus/index.json?v=1"));
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

      const { response } = await dispatchFetch(makeRequest("/data/corpus/index.json?v=2"));

      expect(response?.status).toBe(503);
    });
  });

  describe("which cache answers a request", () => {
    it("serves a hashed chunk from the static cache only, not from a copy another cache holds", async () => {
      loadWorker();
      caches.seed("someone-elses-cache", ["/_next/static/chunks/app.js"]);

      const { response } = await dispatchFetch(makeRequest("/_next/static/chunks/app.js"));

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(await response!.text()).toBe("body of /_next/static/chunks/app.js");
      expect(caches.entries("retrostack-static")).toEqual(["/_next/static/chunks/app.js"]);
    });

    it("answers a failed page request from this build's pages only, not from another build's copy", async () => {
      const { source } = loadWorker();
      caches.seed("retrostack-pages-oldbuild", ["/tools/"]);
      fetchMock.mockRejectedValue(new Error("offline"));

      const { response } = await dispatchFetch(makeRequest("/tools/", { accept: "text/html" }));

      expect(response!.status).toBe(503);
      expect(cacheVersion(source)).toBeTruthy();
    });
  });
});
