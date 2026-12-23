/**
 * @jest-environment node
 *
 * The logger where there is no window, document or location: a worker bundle
 * imports it, and so does the build.
 */
import { createLogger, isDebugEnabled } from "../log";

describe("the logger with no window", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    delete (globalThis as { location?: unknown }).location;
  });

  it("loads and logs where there is no window, document or location", () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
    expect((globalThis as { location?: unknown }).location).toBeUndefined();
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const debug = jest.spyOn(console, "debug").mockImplementation(() => {});
    const log = createLogger("render-worker");

    log.error("Render failed");
    log.debug("chunk rendered");

    expect(error).toHaveBeenCalledWith("[render-worker] Render failed");
    expect(isDebugEnabled("render-worker")).toBe(false);
    expect(debug).not.toHaveBeenCalled();
  });

  it("follows a worker's own address, which is all a worker has", () => {
    (globalThis as { location?: unknown }).location = { search: "?debug=render-worker" };
    const debug = jest.spyOn(console, "debug").mockImplementation(() => {});

    createLogger("render-worker").debug("chunk rendered");

    expect(debug).toHaveBeenCalledWith("[render-worker] chunk rendered");
  });
});
