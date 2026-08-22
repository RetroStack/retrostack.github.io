/**
 * RetroStack Service Worker
 *
 * Provides offline functionality for the RetroStack PWA.
 *
 * Caching strategies:
 * - Content-hashed assets (/_next/static/), media and fonts: Cache-first
 * - Router data payloads (*.txt): Network-first - unhashed URLs whose contents
 *   reference the hashed chunks of one specific build
 * - HTML pages: Network-first with cache fallback
 * - Everything else same-origin: Network-first, since it is unhashed
 *
 * CACHE_VERSION is rewritten at build time from the build ID; the literal
 * below is only the development fallback.
 */

const CACHE_VERSION = "v4";
const STATIC_CACHE = `retrostack-static-${CACHE_VERSION}`;
const PAGES_CACHE = `retrostack-pages-${CACHE_VERSION}`;

/**
 * Static assets to precache on install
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
    caches.open(STATIC_CACHE).then((cache) => {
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
            // Remove old versioned caches
            return (
              (name.startsWith("retrostack-static-") && name !== STATIC_CACHE) ||
              (name.startsWith("retrostack-pages-") && name !== PAGES_CACHE)
            );
          })
          .map((name) => caches.delete(name))
      );
    })
  );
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

  // Content-hashed and immutable assets: Cache-first strategy
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // Router data payloads: Network-first. These have stable, unhashed URLs but
  // embed the hashed chunk paths of the build that produced them, and each
  // deploy deletes the previous build's chunks. Serving a stale one leaves the
  // client router pointing at files that now 404.
  if (isRouteDataPayload(url)) {
    event.respondWith(networkFirst(request, PAGES_CACHE));
    return;
  }

  // HTML pages: Network-first strategy with cache fallback
  if (request.mode === "navigate" || request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(networkFirst(request, PAGES_CACHE));
    return;
  }

  // Anything else same-origin is unhashed by definition (it did not match the
  // immutable check above), so it cannot be safely served cache-first across a
  // deploy. Network-first still caches the response for offline use.
  event.respondWith(networkFirst(request, STATIC_CACHE));
});

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Check if a URL is a static asset that should be cached
 */
function isStaticAsset(url) {
  const pathname = url.pathname;

  // Next.js static assets
  if (pathname.startsWith("/_next/static/")) {
    return true;
  }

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
  return url.pathname.endsWith(".txt");
}

/**
 * Cache-first strategy: Try cache, then network
 */
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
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
async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Network failed, try cache
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }

    // No cache for this page - fall back to the cached homepage.
    //
    // Look in the pages cache explicitly first. "/" is also precached into the
    // static cache at install time and is never refreshed there, and an
    // unscoped caches.match() searches caches in creation order, so the frozen
    // install-time copy would otherwise win over the fresh one that
    // networkFirst has been keeping up to date.
    const fallback =
      (await caches.match("/", { cacheName: PAGES_CACHE })) ??
      (await caches.match("/", { cacheName: STATIC_CACHE }));
    if (fallback) {
      return fallback;
    }

    // Nothing available
    return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
  }
}
