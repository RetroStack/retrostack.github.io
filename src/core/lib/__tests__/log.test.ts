/**
 * The shared logger: every line says where it came from, errors and warnings
 * always print, and debug lines print only when the address asks for them.
 */
import { createLogger, isDebugEnabled } from "../log";

function visit(search: string) {
  window.history.replaceState(null, "", `/tools/chiptune-studio/edit${search}`);
}

describe("createLogger", () => {
  let error: jest.SpyInstance;
  let warn: jest.SpyInstance;
  let debug: jest.SpyInstance;

  beforeEach(() => {
    error = jest.spyOn(console, "error").mockImplementation(() => {});
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    debug = jest.spyOn(console, "debug").mockImplementation(() => {});
    visit("");
  });

  afterEach(() => {
    jest.restoreAllMocks();
    visit("");
  });

  it("opens an error with its scope and passes on what was caught, untouched", () => {
    const cause = new Error("quota exceeded");

    createLogger("vfs").error("Could not commit the journal", cause, { entries: 3 });

    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("[vfs] Could not commit the journal", cause, { entries: 3 });
    // The same object, so the console still has its stack.
    expect(error.mock.calls[0][1]).toBe(cause);
  });

  it("opens a warning with its scope", () => {
    createLogger("binary-editor").warn("Skipped a character ROM", "rom-7");

    expect(warn).toHaveBeenCalledWith("[binary-editor] Skipped a character ROM", "rom-7");
    expect(error).not.toHaveBeenCalled();
  });

  it("prints errors and warnings whatever the address says", () => {
    visit("?debug=something-else");
    const log = createLogger("vfs");

    log.error("failed");
    log.warn("recovered");

    expect(error).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("keeps debug lines to itself unless the address asks for them", () => {
    createLogger("audio").debug("chunk rendered", 12);

    expect(debug).not.toHaveBeenCalled();
  });

  it("prints debug lines for the scope the address names", () => {
    visit("?debug=audio");

    createLogger("audio").debug("chunk rendered", 12);
    createLogger("vfs").debug("journal replayed");

    expect(debug).toHaveBeenCalledTimes(1);
    expect(debug).toHaveBeenCalledWith("[audio] chunk rendered", 12);
  });

  it("prints every scope's debug lines for ?debug=all", () => {
    visit("?debug=all");

    createLogger("audio").debug("chunk rendered");
    createLogger("vfs").debug("journal replayed");

    expect(debug).toHaveBeenCalledTimes(2);
  });

  it("reads the address when a line is written, not when the logger was made", () => {
    // A logger is made once, at module load; the address changes with every navigation.
    const log = createLogger("audio");

    log.debug("before");
    visit("?debug=audio");
    log.debug("after");

    expect(debug).toHaveBeenCalledTimes(1);
    expect(debug).toHaveBeenCalledWith("[audio] after");
  });
});

describe("isDebugEnabled", () => {
  afterEach(() => visit(""));

  it("is off with no debug parameter", () => {
    visit("?id=abc");

    expect(isDebugEnabled("audio")).toBe(false);
  });

  it("is on for the named scope and for all, and off for another scope", () => {
    visit("?id=abc&debug=audio");
    expect(isDebugEnabled("audio")).toBe(true);
    expect(isDebugEnabled("vfs")).toBe(false);

    visit("?debug=all");
    expect(isDebugEnabled("vfs")).toBe(true);
  });

  it("does not take a scope that merely starts the same", () => {
    visit("?debug=audio-engine");

    expect(isDebugEnabled("audio")).toBe(false);
  });
});
