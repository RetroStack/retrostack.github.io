/**
 * The site's Content Security Policy, which the root layout emits.
 *
 * It lives here rather than in `src/app/layout.tsx` so a test can pin it: a
 * layout file may only export what Next.js expects of a layout.
 *
 * @module core/lib/contentSecurityPolicy
 */

/**
 * Content Security Policy for the static export.
 *
 * GitHub Pages cannot send response headers, so the policy ships as a meta
 * tag (which is why there is no frame-ancestors: meta CSP ignores it).
 * Emitted only for production builds - `next dev` needs eval for HMR.
 *
 * What the directives accommodate, measured against the built export:
 * - script-src 'unsafe-inline': Next inlines its flight data and the root layout
 *   inlines the PWA install-prompt hook. No 'unsafe-eval': neither the app,
 *   the self-hosted Monaco AMD build, nor the emulator worker evaluates
 *   strings. After the build, `scripts/stamp-csp.mjs` puts each exported page
 *   under a second copy of this policy that also names the hash of every
 *   inline script the page has. A browser that reads hashes ignores
 *   'unsafe-inline' beside one, so only those scripts run; an older one falls
 *   back on it. A directive added here reaches that copy by itself.
 * - style-src 'unsafe-inline': next/font and Monaco inject style elements.
 * - worker-src blob:: Monaco bootstraps its language workers from blob URLs;
 *   'self' covers the emulator worker and the service worker.
 * - img-src data: blob:: canvas previews and schematic image decorations.
 * - font-src data:: Monaco's codicon font ships as a data URI in its CSS.
 * - connect-src 'self': keeps exfiltration and remote loads off the table;
 *   everything the page fetches is same-origin.
 *
 * The on-device assistant is the one thing that downloads from elsewhere: its
 * model from Hugging Face and its WebGPU library from GitHub. The policy still
 * says 'self', and must. Every WebLLM request runs in the assistant's worker,
 * a same-origin module script, and a worker takes its policy from its own
 * response headers, which GitHub Pages does not send. Widening connect-src
 * here would open the page itself and give the worker nothing. If an engine
 * is ever found applying this policy to the worker, the fallback is to add
 * exactly the model hosts plus 'wasm-unsafe-eval', and nothing else.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");
