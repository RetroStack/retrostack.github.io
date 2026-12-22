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

const CACHE_VERSION = "IP9DEcOcEk8fx07F8CGV9";
const BUILD_ASSETS = ["/_next/static/IP9DEcOcEk8fx07F8CGV9/_buildManifest.js","/_next/static/IP9DEcOcEk8fx07F8CGV9/_clientMiddlewareManifest.js","/_next/static/IP9DEcOcEk8fx07F8CGV9/_ssgManifest.js","/_next/static/chunks/0-4srap-ffvu1.js","/_next/static/chunks/0-rel9j1ri41g.js","/_next/static/chunks/02ynq1dptvm6l.js","/_next/static/chunks/03d8qp9ag5xne.js","/_next/static/chunks/04pjlg-dswcxm.js","/_next/static/chunks/05u25l-jiketr.js","/_next/static/chunks/067y-n610zi7u.js","/_next/static/chunks/06gfie_r4k3mz.js","/_next/static/chunks/06h49jtba-035.js","/_next/static/chunks/086whtkg5mz3m.js","/_next/static/chunks/09who_ic07gqx.js","/_next/static/chunks/0_mheiufvm88h.js","/_next/static/chunks/0bc86sqhuujzw.js","/_next/static/chunks/0bsl8hvxt7vhd.js","/_next/static/chunks/0bwkzi9xa83v-.js","/_next/static/chunks/0c6bqz195rvml.js","/_next/static/chunks/0cz1d0mv5g_q7.js","/_next/static/chunks/0erchyn99mx45.js","/_next/static/chunks/0f0cq0b9svwn-.js","/_next/static/chunks/0guydk0rkj_xo.js","/_next/static/chunks/0gxrk2msvt55c.js","/_next/static/chunks/0hgbk2cx0i_6z.js","/_next/static/chunks/0ip575pyo3ae1.js","/_next/static/chunks/0l60lkjq4pmh1.js","/_next/static/chunks/0m2lvedy3bhoz.js","/_next/static/chunks/0o-uqlx8wj50i.js","/_next/static/chunks/0of9ynlpirs29.js","/_next/static/chunks/0pg-9a7fcndwy.js","/_next/static/chunks/0rz7yireuzsd0.js","/_next/static/chunks/0tzhukoi763l4.js","/_next/static/chunks/0uej2-mbgok-v.js","/_next/static/chunks/0y5fwm2pxc5b3.js","/_next/static/chunks/0y5h_eq4q-k8b.js","/_next/static/chunks/0z2p4l-wtucu1.js","/_next/static/chunks/13_cgv_562wtq.js","/_next/static/chunks/13rhug_-ct95x.js","/_next/static/chunks/148r3vyhhcjy7.js","/_next/static/chunks/15nl58697p442.js","/_next/static/chunks/15ub_7obhv0m4.js","/_next/static/chunks/15yt8alf4cmnl.js","/_next/static/chunks/165z8o5bib6-u.js","/_next/static/chunks/166-1mliv5i-f.js","/_next/static/chunks/17rkyd1l_61s2.js","/_next/static/chunks/183j466yvyqhb.js","/_next/static/chunks/19ultcwzmiehu.js","/_next/static/chunks/1aa05x0pfkp8f.js","/_next/static/chunks/1bm2sgyy2iigd.js","/_next/static/chunks/1bwqjpodp1r8k.js","/_next/static/chunks/1bxxq2oqfug5v.js","/_next/static/chunks/1cfxxu02ch470.js","/_next/static/chunks/1ctd0eq1mtf1l.js","/_next/static/chunks/1cysahushjqi9.js","/_next/static/chunks/1foh3t3l43kym.js","/_next/static/chunks/1gl8e050qt2rp.js","/_next/static/chunks/1i-2jukec2hu5.js","/_next/static/chunks/1ieejsrpd7crj.js","/_next/static/chunks/1iekoi77ae_r-.js","/_next/static/chunks/1l47vro3kl7s9.js","/_next/static/chunks/1pl0c-cukvapu.js","/_next/static/chunks/1qexd5mnbwlkr.js","/_next/static/chunks/1qk-8b4pfmnt8.js","/_next/static/chunks/1s2fm1tbltwy0.js","/_next/static/chunks/1sk_x_lrck3hq.js","/_next/static/chunks/1sq8az3jtk2is.js","/_next/static/chunks/1svkhbyqsb1vm.js","/_next/static/chunks/1tudz8_ir6s-8.js","/_next/static/chunks/1tyfoad76c5ia.js","/_next/static/chunks/1vjeajs8dwv8_.js","/_next/static/chunks/1vwxhtnwji5bb.js","/_next/static/chunks/1x65dy6k4e5_v.js","/_next/static/chunks/1xxwwpnd4rf9g.js","/_next/static/chunks/1y4hzt0mdcxwt.js","/_next/static/chunks/1yud1uh6bifki.js","/_next/static/chunks/1za7b0faizhi2.js","/_next/static/chunks/21kopuzbr7v36.js","/_next/static/chunks/21q8ja2cky51z.js","/_next/static/chunks/223u7nk9ltgbs.js","/_next/static/chunks/22d5jcmf_pdcg.js","/_next/static/chunks/231ggi0dpw9-_.js","/_next/static/chunks/23_nq42i2kxpo.js","/_next/static/chunks/23eglxowsxc86.js","/_next/static/chunks/23gzmzua7uvuz.js","/_next/static/chunks/245ter8r3j9k0.js","/_next/static/chunks/26g4tn5b226u5.js","/_next/static/chunks/26txwezud8-kr.js","/_next/static/chunks/276sfd-8aouv2.js","/_next/static/chunks/27dcdkrcy8gdv.js","/_next/static/chunks/27e97jobdj1s9.js","/_next/static/chunks/28rovf75tho7e.js","/_next/static/chunks/28ygic3sk6uxj.js","/_next/static/chunks/2b61v_uh9jfd3.js","/_next/static/chunks/2bvdic_7vyj66.js","/_next/static/chunks/2cwav0e7qrctr.js","/_next/static/chunks/2dhkbt6rg7ke7.js","/_next/static/chunks/2dl89f5bjp20w.css","/_next/static/chunks/2esrg5pd-kqwx.js","/_next/static/chunks/2f6bsbznauavv.js","/_next/static/chunks/2fskmbnfkurlk.js","/_next/static/chunks/2gv7vjodccc-n.js","/_next/static/chunks/2hcyt5x_fndps.js","/_next/static/chunks/2hmw2c_50_-o9.js","/_next/static/chunks/2ho3lljr_guz_.js","/_next/static/chunks/2hxnvofv2g68z.js","/_next/static/chunks/2iode5fj9-q7t.js","/_next/static/chunks/2iv0_gl5-b9oi.js","/_next/static/chunks/2jyz305jdpwet.js","/_next/static/chunks/2m-p4nd23dq4y.js","/_next/static/chunks/2m5a65cn7-g0k.js","/_next/static/chunks/2m9tvnjmb5q7r.js","/_next/static/chunks/2oywcclr12kx7.js","/_next/static/chunks/2pmmn4uinfwk5.js","/_next/static/chunks/2qqw0l54-nolq.js","/_next/static/chunks/2t1ptcojfckwu.js","/_next/static/chunks/2tq4esl1gmxo9.js","/_next/static/chunks/2v_-f6r7go3yr.js","/_next/static/chunks/2wbrl5v3gr29n.js","/_next/static/chunks/2x35viub9a1jl.js","/_next/static/chunks/2z3sh82dl8glu.js.map","/_next/static/chunks/2zu5hbaommylg.js","/_next/static/chunks/3-0_9ijihtkhl.js","/_next/static/chunks/3-l7urr9e6cfl.js","/_next/static/chunks/30rwf1o5gbqbm.css","/_next/static/chunks/31nkow7_2wng_.js","/_next/static/chunks/321-2od7wc7uw.js","/_next/static/chunks/35tg-jm41cw6d.js","/_next/static/chunks/366gpu0_ny0_e.js","/_next/static/chunks/36gwk48gnafj4.js","/_next/static/chunks/37r94dyvf5xq4.js","/_next/static/chunks/37vzi6w1six9c.js","/_next/static/chunks/39844q06otwy_.css","/_next/static/chunks/39gbzjwjgt_t_.js","/_next/static/chunks/3_ekjtal20iiw.js","/_next/static/chunks/3_fja1--p9lga.js","/_next/static/chunks/3bk-n6mik76w_.js","/_next/static/chunks/3dwe6okd1zvw3.js","/_next/static/chunks/3eure2q1e98_f.js","/_next/static/chunks/3gtgd0c3lsf-0.js","/_next/static/chunks/3gwi7z6andh3s.js","/_next/static/chunks/3j7tx6zd4zkjs.js","/_next/static/chunks/3j8-6qmi4sz1n.js","/_next/static/chunks/3k2nvu3p3_n0z.js","/_next/static/chunks/3kjwdj3oh6dyv.js","/_next/static/chunks/3n845h1jqh1n4.js","/_next/static/chunks/3nrmsn2-u1g_c.js","/_next/static/chunks/3ntqbzkj3vxq_.js","/_next/static/chunks/3o-4d22u7i781.js","/_next/static/chunks/3oltffi140b-0.js","/_next/static/chunks/3oymbp0r1zcj3.js","/_next/static/chunks/3ozfvq0z9a5uk.js","/_next/static/chunks/3q7w9nx-fbju7.js","/_next/static/chunks/3sg9ubqd4b-xz.js","/_next/static/chunks/3sgp3kn5vxvwo.js","/_next/static/chunks/3srwfbn6-b2wc.css","/_next/static/chunks/3t0dq109v-voy.js","/_next/static/chunks/3tzrplvjjgzkc.js","/_next/static/chunks/3w19xgt_38dqe.js","/_next/static/chunks/3w938pq9-9-6q.js","/_next/static/chunks/3wqbl-rnf7kwa.js","/_next/static/chunks/3yy7hpnxaqeue.js","/_next/static/chunks/40evlcnnueo5c.js","/_next/static/chunks/40l1gtmk6kp1g.js","/_next/static/chunks/41cu8zm2qq1wb.js","/_next/static/chunks/43_8q-v27dttt.js","/_next/static/chunks/43jowhvqi1-3n.js","/_next/static/chunks/44ytbte59yj3b.js","/_next/static/chunks/turbopack-0n--8uysk4u1x.js","/_next/static/chunks/turbopack-0ne4zadxwyzp4.js","/_next/static/chunks/turbopack-149b74z3f2t6h.js","/_next/static/chunks/turbopack-1gvcnwt3an-iw.js","/_next/static/chunks/turbopack-1p6y5lc6luswq.js","/_next/static/chunks/turbopack-26r23usz3cojh.js","/_next/static/chunks/turbopack-worker-2ru9m5gbh1na6.js","/_next/static/media/0acc7fdf55eb3220-s.p.3oprs0vbfre0x.woff2","/_next/static/media/0c8c4ded07fff55c-s.p.2tcyrya9o07vu.woff2","/_next/static/media/3f10656f33c57dec-s.1x_wmg1bpi7y6.woff2","/_next/static/media/42b07301cbfb88de-s.01esg-5vzborl.woff2","/_next/static/media/56eb15be423b6220-s.321_9ike18iql.woff2","/_next/static/media/674d141a92451548-s.2n-wf6s8aqfs0.woff2","/_next/static/media/96074e70a40501da-s.1dfv6z-5f19bh.woff2","/_next/static/media/apple-icon.354oza668v5lw.png","/_next/static/media/audio.worker.3zrd0xp9rmhwu.ts","/_next/static/media/cdf703449fd42bc8-s.3gh0it7uhdum8.woff2","/_next/static/media/de161955856a921d-s.p.0fxeqrss3ag9h.woff2","/_next/static/media/emulator.worker.39lodsuumswhi.ts","/_next/static/media/favicon.0yrd5jnzpi7zr.ico","/_next/static/media/fontImportWorker.1kawhyb7bt0pa.ts","/_next/static/media/icon0.2vahrfjvinws1.svg","/_next/static/media/icon1.37_eqfpngftv2.png","/_next/static/media/importWorker.02jh0cyor8o0b.ts","/_next/static/media/llm.worker.1v28i3ul5mfg-.ts"];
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
      const fallback = await caches.match("/", { cacheName: PAGES_CACHE });
      if (fallback) {
        return fallback;
      }
    }

    return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
  }
}
