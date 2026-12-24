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

/*
 * Some conditions hold for the whole session: a database with no store for
 * snapshots, a browser with no database at all. Every call that met one
 * reported it again, and the line that mattered scrolled away under copies.
 */
describe("a line that is written once", () => {
  let error: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    error = jest.spyOn(console, "error").mockImplementation(() => {});
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it("prints an error the first time its key is met, and not again", () => {
    const log = createLogger("storage");
    const cause = new Error("no such store");

    log.errorOnce("store-missing", "the snapshots store is missing", cause);
    log.errorOnce("store-missing", "the snapshots store is missing", cause);
    log.errorOnce("store-missing", "the snapshots store is missing", cause);

    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("[storage] the snapshots store is missing", cause);
  });

  it("prints a warning the first time its key is met, and not again", () => {
    const log = createLogger("storage");

    log.warnOnce("no-database", "this browser has no database");
    log.warnOnce("no-database", "this browser has no database");

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("[storage] this browser has no database");
  });

  it("counts each key by itself, and a warning's key apart from an error's", () => {
    const log = createLogger("storage");

    log.errorOnce("a", "first");
    log.errorOnce("b", "second");
    log.warnOnce("a", "a warning under an error's key");

    expect(error.mock.calls.map(([line]) => line)).toEqual(["[storage] first", "[storage] second"]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("goes on printing ordinary lines however often they come", () => {
    const log = createLogger("storage");

    log.errorOnce("a", "once");
    log.error("every time");
    log.error("every time");

    expect(error).toHaveBeenCalledTimes(3);
  });
});
