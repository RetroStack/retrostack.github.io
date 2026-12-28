/**
 * What a report needs of the browser and the build, gathered from a browser
 * that is handed in, and written as the text that is copied.
 */
import { collectDiagnostics, diagnosticNotes, diagnosticRows, formatDiagnostics, type DiagnosticsScope } from "../diagnostics";
import { BUILD_ID } from "@/core/lib/support/issueUrl";
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";

/** A browser with everything the site asks of one. */
function browser(over: Partial<DiagnosticsScope> = {}): DiagnosticsScope {
  return {
    location: { origin: "https://retrostack.example", pathname: "/tools/logic/" },
    navigator: {
      userAgent: "TestBrowser/1.0",
      gpu: {},
      serviceWorker: { controller: {} },
      storage: {
        estimate: async () => ({ usage: 5 * 1024 * 1024, quota: 2 * 1024 * 1024 * 1024 }),
        persisted: async () => true,
      },
    },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 2,
    isSecureContext: true,
    ...over,
  };
}

describe("collectDiagnostics", () => {
  it("says which build, page and browser, and what the browser can do", async () => {
    const found = await collectDiagnostics({ scope: browser(), files: "stored", webmcp: true });

    expect(found).toEqual({
      build: BUILD_ID,
      page: "https://retrostack.example/tools/logic/",
      browser: "TestBrowser/1.0",
      viewport: { width: 1280, height: 720, pixelRatio: 2 },
      secureContext: true,
      serviceWorker: "controlling",
      storage: { usage: 5 * 1024 * 1024, quota: 2 * 1024 * 1024 * 1024, persisted: true },
      database: { name: SHARED_DB_CONFIG.name, version: SHARED_DB_CONFIG.version },
      files: "stored",
      webgpu: true,
      webmcp: true,
    });
  });

  // A share link carries a whole document after the "?" or the "#", and a report is public.
  it("leaves the page's query and fragment out: they are never read", async () => {
    const scope = browser({ location: { origin: "https://retrostack.example", pathname: "/tools/chiptune/shared/", search: "?song=SECRET", hash: "#SECRET" } as DiagnosticsScope["location"] });

    const text = formatDiagnostics(await collectDiagnostics({ scope, files: "stored", webmcp: false }));

    expect(text).toContain("Page: https://retrostack.example/tools/chiptune/shared/");
    expect(text).not.toContain("SECRET");
  });

  it("says what a browser does not tell, and fails on none of it", async () => {
    const found = await collectDiagnostics({ scope: {}, files: "not-open", webmcp: false });

    expect(found).toMatchObject({
      page: "",
      browser: "",
      viewport: null,
      secureContext: null,
      serviceWorker: "unsupported",
      storage: null,
      files: "not-open",
      webgpu: false,
      webmcp: false,
    });
  });

  it("tells a page no service worker controls from a browser that has none", async () => {
    const scope = browser({ navigator: { userAgent: "TestBrowser/1.0", serviceWorker: { controller: null } } });

    expect((await collectDiagnostics({ scope, files: "stored", webmcp: false })).serviceWorker).toBe("not-controlling");
  });

  it("goes on without the storage figures when the browser refuses them", async () => {
    const scope = browser({
      navigator: {
        userAgent: "TestBrowser/1.0",
        storage: {
          estimate: async () => {
            throw new DOMException("denied", "SecurityError");
          },
        },
      },
    });

    expect((await collectDiagnostics({ scope, files: "stored", webmcp: false })).storage).toBeNull();
  });

  it("reports a quota the browser gives with no word on persistence", async () => {
    const scope = browser({ navigator: { userAgent: "TestBrowser/1.0", storage: { estimate: async () => ({ usage: 10, quota: 100 }) } } });

    expect((await collectDiagnostics({ scope, files: "stored", webmcp: false })).storage).toEqual({ usage: 10, quota: 100, persisted: null });
  });

  it("carries the error: its name, its words and its stack", async () => {
    const error = new TypeError("x is not a function");
    error.stack = "TypeError: x is not a function\n    at render (chunk-1.js:1:1)";

    expect((await collectDiagnostics({ scope: browser(), files: "stored", webmcp: false, error })).error).toEqual({
      name: "TypeError",
      message: "x is not a function",
      stack: "TypeError: x is not a function\n    at render (chunk-1.js:1:1)",
    });
  });

  it("carries what was thrown where it is no Error, and nothing where nothing was", async () => {
    const said = await collectDiagnostics({ scope: browser(), files: "stored", webmcp: false, error: "The database is damaged." });
    const none = await collectDiagnostics({ scope: browser(), files: "stored", webmcp: false });

    expect(said.error).toEqual({ name: "Error", message: "The database is damaged." });
    expect("error" in none).toBe(false);
  });
});

describe("formatDiagnostics", () => {
  it("writes one line a fact, in words a report can be read by", async () => {
    const text = formatDiagnostics(await collectDiagnostics({ scope: browser(), files: "stored", webmcp: true }));

    expect(text.split("\n")).toEqual([
      "RetroStack diagnostics",
      `Build: ${BUILD_ID}`,
      "Page: https://retrostack.example/tools/logic/",
      "Browser: TestBrowser/1.0",
      "Viewport: 1280 x 720 at 2x",
      "Secure context: yes",
      "Service worker: controls this page",
      "Storage: 5 MB of 2 GB used, protected from eviction",
      `Database: ${SHARED_DB_CONFIG.name}, version ${SHARED_DB_CONFIG.version}`,
      "Files: stored in this browser",
      "WebGPU: yes",
      "WebMCP: yes",
    ]);
  });

  it("says what is not known as not known, and that files last only for the session", async () => {
    const text = formatDiagnostics(await collectDiagnostics({ scope: {}, files: "session-only", webmcp: false }));

    expect(text).toContain("Page: not known");
    expect(text).toContain("Browser: not known");
    expect(text).toContain("Viewport: not known");
    expect(text).toContain("Secure context: not known");
    expect(text).toContain("Service worker: not supported");
    expect(text).toContain("Storage: not reported by this browser");
    expect(text).toContain("Files: kept for this session only");
    expect(text).toContain("WebGPU: no");
    expect(text).toContain("WebMCP: no");
  });

  it("says a store the browser may clear, and files that are not open yet", async () => {
    const scope = browser({ navigator: { userAgent: "TestBrowser/1.0", storage: { estimate: async () => ({ usage: 0, quota: 1024 }), persisted: async () => false } } });
    const text = formatDiagnostics(await collectDiagnostics({ scope, files: "not-open", webmcp: false }));

    expect(text).toContain("Storage: 0 bytes of 1 KB used, not protected from eviction");
    expect(text).toContain("Files: not open on this page");
    expect(text).toContain("Service worker: not supported");
  });

  it("ends with the error, its stack under it", async () => {
    const error = new RangeError("too deep");
    error.stack = "RangeError: too deep\n    at a (chunk-2.js:3:4)";
    const lines = formatDiagnostics(await collectDiagnostics({ scope: browser(), files: "stored", webmcp: false, error })).split("\n");

    expect(lines.slice(-3)).toEqual(["Error: RangeError: too deep", "RangeError: too deep", "    at a (chunk-2.js:3:4)"]);
  });
});

describe("diagnosticRows", () => {
  it("are the facts the copied text writes, a name and its words each, in its order", async () => {
    const found = await collectDiagnostics({ scope: browser(), files: "stored", webmcp: true });

    expect(diagnosticRows(found).map(({ label, value }) => `${label}: ${value}`)).toEqual(formatDiagnostics(found).split("\n").slice(1));
    expect(diagnosticRows(found)[0]).toEqual({ label: "Build", value: BUILD_ID });
  });
});

/*
 * What a missing thing costs. Without WebGPU the assistant is not offered,
 * and nothing on the site said why it was not there.
 */
describe("diagnosticNotes", () => {
  it("has nothing to say of a browser that has everything", async () => {
    expect(diagnosticNotes(await collectDiagnostics({ scope: browser(), files: "stored", webmcp: true }))).toEqual([]);
  });

  it("says why the assistant is not offered where there is no WebGPU", async () => {
    const scope = browser({ navigator: { ...browser().navigator, gpu: undefined } });

    expect(diagnosticNotes(await collectDiagnostics({ scope, files: "stored", webmcp: true }))).toEqual([
      "The on-device assistant needs WebGPU, which this browser does not have, so it is not offered here.",
    ]);
  });

  it("says what each other missing thing costs, one sentence each", async () => {
    const scope = browser({
      isSecureContext: false,
      navigator: { userAgent: "TestBrowser/1.0", gpu: {}, storage: { estimate: async () => ({ usage: 1, quota: 2 }), persisted: async () => false } },
    });

    expect(diagnosticNotes(await collectDiagnostics({ scope, files: "session-only", webmcp: false }))).toEqual([
      "This browser has no WebMCP, so an agent of its own cannot use the site's tools.",
      "The browser gave the site no database, so files are kept only until this tab is closed.",
      "The browser has not promised to keep this site's storage, and may clear it when the device runs short of room.",
      "This browser has no service workers, so the site cannot work offline here.",
      "The page is not served securely, so the clipboard and offline use are not available.",
    ]);
  });

  it("says nothing of what the browser does not tell", async () => {
    const notes = diagnosticNotes(await collectDiagnostics({ scope: { navigator: { gpu: {}, serviceWorker: { controller: null } } }, files: "not-open", webmcp: true }));

    // No storage figures, no word on a secure context, a page no worker controls yet: none of them is a known lack.
    expect(notes).toEqual([]);
  });
});
