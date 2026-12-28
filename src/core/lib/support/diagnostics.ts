/**
 * Diagnostics
 *
 * What a bug report needs of the browser and the build, gathered in one
 * place: which build, which page, which browser, what the browser can do and
 * how the site's storage stands in it. A page that fails in production shows
 * only that it failed; nothing on the site said which build it was, whether
 * its storage may be cleared, or that the assistant is missing because the
 * browser has no WebGPU.
 *
 * `collectDiagnostics` reads a browser that is handed to it, so a test hands
 * it one. Two facts are not the browser's own and are handed in by the
 * caller: how Files stores its files, and whether the browser has WebMCP,
 * which only the agent's bridge may look for.
 *
 * The page is its origin and path. The query and the fragment are never
 * read: a share link carries a whole document there, and a report is public.
 *
 * @module core/lib/support/diagnostics
 */
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";
import { BUILD_ID } from "@/core/lib/support/issueUrl";
import { formatFileSize } from "@/core/lib/utils/formatting";

/** As much of a browser's `window` as is read. Every part may be missing. */
export interface DiagnosticsScope {
  location?: { origin: string; pathname: string };
  navigator?: {
    userAgent?: string;
    /** WebGPU's entry point. */
    gpu?: unknown;
    serviceWorker?: { controller: unknown };
    storage?: {
      estimate?: () => Promise<{ usage?: number; quota?: number }>;
      persisted?: () => Promise<boolean>;
    };
  };
  innerWidth?: number;
  innerHeight?: number;
  devicePixelRatio?: number;
  isSecureContext?: boolean;
}

/** How Files holds its files on this page: in the browser's store, in memory until the tab closes, or not opened yet. */
export type FilesState = "stored" | "session-only" | "not-open";

export interface Diagnostics {
  build: string;
  /** Origin and path. Empty where there is no address. */
  page: string;
  browser: string;
  viewport: { width: number; height: number; pixelRatio: number } | null;
  secureContext: boolean | null;
  serviceWorker: "controlling" | "not-controlling" | "unsupported";
  /** Bytes used and allowed for the whole origin, and whether the browser has promised not to clear it. Null where it does not say. */
  storage: { usage: number | null; quota: number | null; persisted: boolean | null } | null;
  database: { name: string; version: number };
  files: FilesState;
  webgpu: boolean;
  webmcp: boolean;
  error?: { name: string; message: string; stack?: string };
}

export interface CollectOptions {
  /** The browser to read. Default: this one. */
  scope?: DiagnosticsScope;
  files: FilesState;
  webmcp: boolean;
  /** What was thrown, where the report is of a failure. */
  error?: unknown;
}

async function readStorage(storage: NonNullable<DiagnosticsScope["navigator"]>["storage"]): Promise<Diagnostics["storage"]> {
  if (!storage?.estimate) return null;
  try {
    const { usage, quota } = await storage.estimate();
    const persisted = storage.persisted ? await storage.persisted() : null;
    return { usage: usage ?? null, quota: quota ?? null, persisted };
  } catch {
    // A browser may refuse the figures (a private window, a blocked origin): the report goes on without them.
    return null;
  }
}

function describeError(error: unknown): Diagnostics["error"] {
  if (error instanceof Error) return { name: error.name, message: error.message, ...(error.stack ? { stack: error.stack } : {}) };
  return { name: "Error", message: String(error) };
}

export async function collectDiagnostics({ scope = globalThis as DiagnosticsScope, files, webmcp, error }: CollectOptions): Promise<Diagnostics> {
  const { location, navigator } = scope;
  const sized = typeof scope.innerWidth === "number" && typeof scope.innerHeight === "number";
  return {
    build: BUILD_ID,
    page: location ? `${location.origin}${location.pathname}` : "",
    browser: navigator?.userAgent ?? "",
    viewport: sized ? { width: scope.innerWidth!, height: scope.innerHeight!, pixelRatio: scope.devicePixelRatio ?? 1 } : null,
    secureContext: typeof scope.isSecureContext === "boolean" ? scope.isSecureContext : null,
    serviceWorker: navigator?.serviceWorker ? (navigator.serviceWorker.controller ? "controlling" : "not-controlling") : "unsupported",
    storage: await readStorage(navigator?.storage),
    database: { name: SHARED_DB_CONFIG.name, version: SHARED_DB_CONFIG.version },
    files,
    webgpu: Boolean(navigator?.gpu),
    webmcp,
    ...(error === undefined || error === null ? {} : { error: describeError(error) }),
  };
}

const yesNo = (value: boolean | null) => (value === null ? "not known" : value ? "yes" : "no");

const SERVICE_WORKER: Record<Diagnostics["serviceWorker"], string> = {
  controlling: "controls this page",
  "not-controlling": "does not control this page",
  unsupported: "not supported",
};

const FILES: Record<FilesState, string> = {
  stored: "stored in this browser",
  "session-only": "kept for this session only",
  "not-open": "not open on this page",
};

function storageLine(storage: Diagnostics["storage"]): string {
  if (!storage) return "not reported by this browser";
  const size = (bytes: number | null) => (bytes === null ? "an unknown amount" : formatFileSize(bytes));
  const kept = storage.persisted === null ? "" : storage.persisted ? ", protected from eviction" : ", not protected from eviction";
  return `${size(storage.usage)} of ${size(storage.quota)} used${kept}`;
}

/** The diagnostics as the text that is copied into a report: a fact to a line, the error and its stack last. */
export function formatDiagnostics(found: Diagnostics): string {
  const lines = [
    "RetroStack diagnostics",
    `Build: ${found.build}`,
    `Page: ${found.page || "not known"}`,
    `Browser: ${found.browser || "not known"}`,
    `Viewport: ${found.viewport ? `${found.viewport.width} x ${found.viewport.height} at ${found.viewport.pixelRatio}x` : "not known"}`,
    `Secure context: ${yesNo(found.secureContext)}`,
    `Service worker: ${SERVICE_WORKER[found.serviceWorker]}`,
    `Storage: ${storageLine(found.storage)}`,
    `Database: ${found.database.name}, version ${found.database.version}`,
    `Files: ${FILES[found.files]}`,
    `WebGPU: ${yesNo(found.webgpu)}`,
    `WebMCP: ${yesNo(found.webmcp)}`,
  ];
  if (found.error) {
    lines.push(`Error: ${found.error.name}: ${found.error.message}`);
    if (found.error.stack) lines.push(found.error.stack);
  }
  return lines.join("\n");
}
