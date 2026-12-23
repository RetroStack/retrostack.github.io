/**
 * RetroStack Service Worker
 *
 * Provides offline functionality for the RetroStack PWA.
 *
 * Three caches:
 * - STATIC_CACHE ("retrostack-static"): content-hashed /_next/static/ assets
 *   only. Their URLs change whenever their content does, so entries never go
 *   stale and the cache deliberately survives deploys - a new build re-downloads
 *   only the chunks that actually changed. On activate it is pruned to this
 *   build's files and the files of the build it replaced.
 * - META_CACHE ("retrostack-meta"): one record, of which files those two
 *   builds hold. It is what the pruning goes by.
 * - PAGES_CACHE ("retrostack-pages-<build>"): everything else served from this
 *   origin - HTML, the router data payloads (*.txt), images, fonts, the
 *   manifest and any other unhashed URL. These can change under the same URL,
 *   so the cache is keyed by build and the previous build's copy is dropped on
 *   activate.
 *
 * Strategies:
 * - /_next/static/: cache-first (immutable)
 * - Unhashed assets (images, fonts, manifest, css/js outside /_next/static/):
 *   cache-first within a build
 * - Router data payloads (*.txt): network-first - they reference the hashed
 *   chunks of one specific build
 * - HTML pages: network-first with the cached homepage as the offline fallback
 *   for navigations only
 * - Everything else same-origin: network-first
 *
 * CACHE_VERSION and BUILD_ASSETS are rewritten at build time by
 * scripts/stamp-sw.mjs, from the build ID and the export's /_next/static/
 * folder; the literals below are only the development fallback.
 */

const CACHE_VERSION = "v4";
const BUILD_ASSETS = [];
const STATIC_CACHE = "retrostack-static";
const META_CACHE = "retrostack-meta";
const PAGES_CACHE = `retrostack-pages-${CACHE_VERSION}`;
/** Where META_CACHE keeps its record. Not a URL anything is served at. */
const BUILDS_RECORD = "/__retrostack/builds.json";

/**
 * Assets to precache on install. None of these are content-hashed, so they
 * live in the build-keyed pages cache and are refreshed by every deploy.
 */
const PRECACHE_ASSETS = [
  "/",
  "/web-app-manifest-192x192.png",
  "/web-app-manifest-512x512.png",
  "/images/logo.png",
  // Tips & Tricks images - Drawing
  "/images/tips/drawing/click-toggle.png",
  "/images/tips/drawing/color-presets.png",
  "/images/tips/drawing/editor-overview.png",
  "/images/tips/drawing/zoom-controls.png",
  // Tips & Tricks images - Navigation
  "/images/tips/navigation/ascii-map.png",
  "/images/tips/navigation/character-overview.png",
  "/images/tips/navigation/go-to-dialog.png",
  "/images/tips/navigation/sidebar-click.png",
  // Tips & Tricks images - Transform
  "/images/tips/transform/center.png",
  "/images/tips/transform/clear.png",
  "/images/tips/transform/fill.png",
  "/images/tips/transform/flip.png",
  "/images/tips/transform/invert.png",
  "/images/tips/transform/rotate.png",
  "/images/tips/transform/shift-pixels.png",
  "/images/tips/transform/toolbar.png",
  // Tips & Tricks images - Selection
  "/images/tips/selection/ctrl-select.png",
  "/images/tips/selection/select-all.png",
  "/images/tips/selection/selection-bar.png",
  "/images/tips/selection/shift-range.png",
  "/images/tips/selection/sidebar-selection.png",
  // Tips & Tricks images - Overlay
  "/images/tips/overlay/overlay-selector.png",
  // Tips & Tricks images - Saving
  "/images/tips/saving/autosave.png",
  "/images/tips/saving/notes.png",
  // Tips & Tricks images - Export
  "/images/tips/export/export-formats.png",
  "/images/tips/export/text-preview.png",
];

// =============================================================================
// Install Event
// =============================================================================

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGES_CACHE).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
  // Skip waiting to activate immediately (silent update strategy)
  self.skipWaiting();
});

// =============================================================================
// Activate Event
// =============================================================================

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => {
            // Drop the previous build's pages cache, and any cache from the
            // era when the static cache was versioned too ("retrostack-static-
            // <version>"). The unversioned static cache is kept on purpose.
            return (
              (name.startsWith("retrostack-pages-") && name !== PAGES_CACHE) ||
              name.startsWith("retrostack-static-")
            );
          })
          .map((name) => caches.delete(name))
      );
    })
  );
  // Tidying must never keep a new worker from activating.
  event.waitUntil(pruneStaticCache().catch(() => undefined));
  // Take control of all clients immediately
  self.clients.claim();
});

// =============================================================================
// Fetch Event
// =============================================================================

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // Skip non-GET requests
  if (request.method !== "GET") {
    return;
  }

  // The Monaco bundle under /monaco/ is ~16 MB of unhashed files staged by
  // scripts/copy-monaco.mjs. Filing it in the build-keyed cache would pull the
  // whole bundle into a quota-limited cache again on every deploy, so it is
  // left to the browser's HTTP cache instead. Offline Monaco is a known gap.
  if (isMonacoAsset(url)) {
    return;
  }

  // Content-hashed, immutable: cache-first in the cache that outlives deploys
  if (isImmutableAsset(url)) {
    event.respondWith(cacheFirst(event, request, STATIC_CACHE));
    return;
  }

  // Router data payloads: network-first. These have stable, unhashed URLs but
  // embed the hashed chunk paths of the build that produced them, and each
  // deploy deletes the previous build's chunks. Serving a stale one leaves the
  // client router pointing at files that now 404.
  if (isRouteDataPayload(url)) {
    event.respondWith(networkFirst(event, request, PAGES_CACHE));
    return;
  }

  // HTML pages: network-first with the cached homepage as the offline fallback
  if (request.mode === "navigate" || request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(networkFirst(event, request, PAGES_CACHE));
    return;
  }

  // Unhashed assets (images, fonts, manifest): cache-first within a build.
  // The build-keyed cache is what makes that safe across deploys.
  if (isBuildAsset(url)) {
    event.respondWith(cacheFirst(event, request, PAGES_CACHE));
    return;
  }

  // Anything else same-origin is unhashed by definition, so it cannot be
  // served cache-first. Network-first still caches the response for offline
  // use, in the build-keyed cache.
  event.respondWith(networkFirst(event, request, PAGES_CACHE));
});

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Content-hashed Next.js output: the URL changes whenever the content does.
 */
function isImmutableAsset(url) {
  return url.pathname.startsWith("/_next/static/");
}

/**
 * The self-hosted Monaco editor bundle: unhashed, large, and versioned only by
 * the stamp scripts/copy-monaco.mjs writes next to it.
 */
function isMonacoAsset(url) {
  return url.pathname.startsWith("/monaco/");
}

/**
 * Unhashed static files that are safe to serve cache-first within one build.
 */
function isBuildAsset(url) {
  const pathname = url.pathname;

  // Common static file extensions
  if (pathname.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff2?|ttf|eot|webp)$/)) {
    return true;
  }

  // Web app manifest
  if (pathname === "/manifest.json") {
    return true;
  }

  return false;
}

/**
 * Check if a URL is a Next.js router data payload.
 *
 * The static export emits one of these per route with a stable, unhashed URL,
 * and the client router fetches them on navigation and prefetch. They must
 * never be served cache-first: each one hard-codes the hashed chunk URLs of
 * the build that produced it.
 */
function isRouteDataPayload(url) {
  // Next 16's static export still writes these as .txt - both the per-route
  // `index.txt` and the `__next.*.txt` segment files - and the client router
  // requests `.txt`; the `.rsc` files under .next/server are build-side names
  // that never reach the export.
  return url.pathname.endsWith(".txt");
}

/**
 * The builds META_CACHE has on record, or null when there is none it can read.
 */
async function readBuilds(meta) {
  try {
    const record = await (await meta.match(BUILDS_RECORD))?.json();
    const sound = (build) => build === null || (typeof build?.version === "string" && Array.isArray(build.assets));
    return record?.current && sound(record.current) && sound(record.previous ?? null) ? record : null;
  } catch {
    return null;
  }
}

/**
 * Delete the hashed chunks of builds that are gone.
 *
 * The static cache outlives deploys on purpose, and nothing ever took an
 * entry out of it: each deploy left its chunks behind for good, about 15 MB
 * of them, in storage the browser is asked not to evict - the same storage
 * the user's files are written to.
 *
 * Kept are this build's files and those of the build it replaced, because a
 * tab opened on that one may still be asking for them. Which files a build
 * holds is known only from its own stamped list, so a worker that finds no
 * record of the build before it removes nothing yet: that build's chunks
 * cannot be told from older ones. It leaves its own list for the next.
 */
async function pruneStaticCache() {
  // Not stamped: development, where no list of the build exists.
  if (BUILD_ASSETS.length === 0) return;

  const meta = await caches.open(META_CACHE);
  const recorded = await readBuilds(meta);
  // The same build activating again has replaced nothing.
  const previous = (recorded?.current.version === CACHE_VERSION ? recorded.previous : recorded?.current) ?? null;
  await meta.put(
    BUILDS_RECORD,
    new Response(JSON.stringify({ current: { version: CACHE_VERSION, assets: BUILD_ASSETS }, previous }), {
      headers: { "Content-Type": "application/json" },
    })
  );
  if (!previous) return;

  const kept = new Set([...BUILD_ASSETS, ...previous.assets]);
  const cache = await caches.open(STATIC_CACHE);
  const stale = (await cache.keys()).filter((request) => !kept.has(new URL(request.url).pathname));
  await Promise.all(stale.map((request) => cache.delete(request)));
}

/**
 * Store a response without holding up the reply. The write is handed to
 * event.waitUntil so the worker is not shut down mid-write, and a failed write
 * (storage quota, an opaque response) is absorbed: it must neither fail the
 * response that was already returned nor surface as an unhandled rejection.
 */
function storeInCache(event, cacheName, request, response) {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.put(request, response))
      .catch(() => undefined)
  );
}

/**
 * Cache-first strategy: Try cache, then network.
 *
 * Both strategies look in the cache they write to and in no other. A lookup
 * across every cache on the origin would also answer from another build's
 * pages before activate has dropped them, and from any cache something else
 * on the site keeps.
 */
async function cacheFirst(event, request, cacheName) {
  const cached = await caches.match(request, { cacheName });
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      storeInCache(event, cacheName, request, response.clone());
    }
    return response;
  } catch {
    // Network failed and no cache - return error
    return new Response("Network error", { status: 503, statusText: "Service Unavailable" });
  }
}

/**
 * Network-first strategy: Try network, then cache
 */
async function networkFirst(event, request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      storeInCache(event, cacheName, request, response.clone());
    }
    return response;
  } catch {
    // Network failed, try cache
    const cached = await caches.match(request, { cacheName });
    if (cached) {
      return cached;
    }

    // Only a navigation may fall back to the cached homepage. Any other request
    // - a ROM example, a router payload, a JSON file - must get an error, not an
    // HTML document standing in for the bytes the caller asked for.
    if (request.mode === "navigate") {
      // The same page under another query first. A page is one static file
      // whatever its query: an editor reads `?id=` in the browser. Stored for
      // one document, it is the page for every other, which used to land on
      // the homepage offline.
      const samePage = await caches.match(request, { cacheName, ignoreSearch: true });
      if (samePage) {
        return samePage;
      }

      const fallback = await caches.match("/", { cacheName: PAGES_CACHE });
      if (fallback) {
        return fallback;
      }
    }

    return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
  }
}
