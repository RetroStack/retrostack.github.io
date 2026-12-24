/*
 * A page left open across a deploy asks for a chunk the deploy has deleted.
 * The error that comes of it is not a fault in the page, and "Try Again"
 * cannot mend it: the file is gone. Only a reload fetches the new build.
 */
import { isStaleBuildError } from "../staleBuild";

const named = (name: string, message: string) => Object.assign(new Error(message), { name });

describe("isStaleBuildError", () => {
  it("knows webpack's failure to load a chunk, by its name", () => {
    expect(isStaleBuildError(named("ChunkLoadError", "Loading chunk 4821 failed."))).toBe(true);
  });

  it("knows the bundler's own wording", () => {
    expect(isStaleBuildError(new Error("Failed to load chunk /_next/static/chunks/8c1d.js from module 51"))).toBe(true);
  });

  it("knows each browser's wording for an import() whose file is gone", () => {
    expect(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: https://example.org/_next/static/chunks/a.js"))).toBe(true);
    expect(isStaleBuildError(new TypeError("error loading dynamically imported module"))).toBe(true);
    expect(isStaleBuildError(new TypeError("Importing a module script failed."))).toBe(true);
  });

  it("does not take an ordinary failure for one", () => {
    expect(isStaleBuildError(new Error("Cannot read properties of undefined (reading 'length')"))).toBe(false);
    expect(isStaleBuildError(new Error("IndexedDB is not available"))).toBe(false);
    expect(isStaleBuildError("ChunkLoadError")).toBe(false);
    expect(isStaleBuildError(null)).toBe(false);
  });
});
